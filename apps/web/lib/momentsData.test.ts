import { beforeEach, describe, expect, it, vi } from "vitest";

type Answer = { data?: unknown; error: unknown };
const answers: Record<string, Answer> = {};
const sent: { table: string; verb: string; body?: unknown }[] = [];
vi.mock("./supabaseClient", () => ({
  getBrowserSupabase: () => ({
    from: (table: string) => {
      const step = (verb: string, body?: unknown) => {
        if (verb !== "select") sent.push({ table, verb, body });
        const answer = Promise.resolve(answers[`${verb} ${table}`] ?? { data: [], error: null });
        const chain = Object.assign(answer, { eq: () => chain, order: () => chain, select: () => chain, in: (_c: string, ids: string[]) => ((sent[sent.length - 1].body = ids), chain) });
        return chain;
      };
      return {
        select: () => step("select"),
        update: (body: unknown) => step("update", body),
        upsert: (body: unknown) => step("upsert", body),
        delete: () => step("delete"),
      };
    },
  }),
}));

import {
  clearStep, deleteMoments, fetchMoments, fetchStepLinks, fetchVendorContacts, fetchVendorNames, markReviewed, hasOrganiserDetails, momentPatch, momentRow, newMoment, saveMoment, saveStepLinks, sortMoments,
} from "./momentsData";

beforeEach(() => {
  sent.length = 0;
  for (const key of Object.keys(answers)) delete answers[key];
});

const setup = { ...newMoment("m1", "organisers", "2027-06-11"), title: { en: "Setup" }, starts_at: "08:00", duration_minutes: 90 };

describe("a moment as stored", () => {
  it("says who sees it, and drops blanks", () => {
    expect(momentRow("w1", { ...setup, responsible: " Sam ", team_note: "  " }, "en")).toEqual({
      id: "m1", wedding_id: "w1", visibility: "organisers", day: "2027-06-11", starts_at: "08:00", day_part: null, title: { en: "Setup" },
      place: null, note: null, icon: null, duration_minutes: 90, team_note: null, responsible: "Sam", supplier_id: null, is_step: null,
    });
  });
  it("has no duration without an exact hour", () => {
    expect(momentRow("w1", { ...setup, day_part: "morning" }, "en")).toMatchObject({ starts_at: null, duration_minutes: null });
    expect(momentRow("w1", { ...setup, starts_at: "" }, "en")).toMatchObject({ starts_at: null, duration_minutes: null });
  });
  it("changes only the columns that differ", () => {
    expect(momentPatch(setup, { ...setup, title: { en: "Setup " } }, "en")).toEqual({});
    expect(momentPatch(setup, { ...setup, visibility: "guests", supplier_id: "s1" }, "en")).toEqual({ visibility: "guests", supplier_id: "s1" });
  });
  it("knows when it holds something for the organisers", () => {
    expect(hasOrganiserDetails(newMoment("x", "guests"))).toBe(false);
    expect(hasOrganiserDetails(setup)).toBe(true);
    expect(hasOrganiserDetails({ ...newMoment("x", "guests"), team_note: "Call" })).toBe(true);
  });
});

describe("saving a moment", () => {
  it("writes a new one whole", async () => {
    await saveMoment("w1", null, setup, "en");
    expect(sent).toEqual([{ table: "guest_page_moments", verb: "upsert", body: momentRow("w1", setup, "en") }]);
  });
  it("writes only the change of a known one, and nothing when nothing changed", async () => {
    answers["update guest_page_moments"] = { data: [{ id: "m1" }], error: null };
    await saveMoment("w1", setup, setup, "en");
    expect(sent).toEqual([]);
    await saveMoment("w1", setup, { ...setup, responsible: "Sam" }, "en");
    expect(sent).toEqual([{ table: "guest_page_moments", verb: "update", body: { responsible: "Sam" } }]);
  });
  it("puts back one deleted meanwhile, still for the organisers only", async () => {
    await saveMoment("w1", setup, { ...setup, responsible: "Sam" }, "en");
    expect(sent[1]).toMatchObject({ verb: "upsert", body: { id: "m1", visibility: "organisers", responsible: "Sam" } });
  });
  it("throws when the database refuses", async () => {
    answers["update guest_page_moments"] = answers["upsert guest_page_moments"] = answers["delete guest_page_moments"] = { error: new Error("no") };
    await expect(saveMoment("w1", setup, { ...setup, responsible: "Sam" }, "en")).rejects.toThrow("no");
    await expect(saveMoment("w1", null, setup, "en")).rejects.toThrow("no");
    await expect(deleteMoments(["m1"])).rejects.toThrow("no");
  });
  it("deletes by id, and asks nothing for none", async () => {
    await deleteMoments([]);
    expect(sent).toEqual([]);
    await deleteMoments(["m1"]);
    expect(sent).toEqual([{ table: "guest_page_moments", verb: "delete", body: ["m1"] }]);
  });
});

describe("reading the timeline", () => {
  it("reads a full row, and one from before the organisers' columns as the guests'", async () => {
    answers["select guest_page_moments"] = {
      error: null,
      data: [
        { id: "b", day: "2027-06-12", starts_at: "16:30:00", title: { en: "Ceremony" }, place: null, note: null },
        { id: "a", day: "2027-06-12", starts_at: "08:00:00", day_part: null, title: { en: "Setup" }, place: null, note: null, icon: null, visibility: "organisers", duration_minutes: 60, team_note: "Van", responsible: "Sam", supplier_id: "s1" },
      ],
    };
    const [a, b] = await fetchMoments("w1", "en");
    expect(a).toMatchObject({ id: "a", visibility: "organisers", starts_at: "08:00", duration_minutes: 60, team_note: "Van", responsible: "Sam", supplier_id: "s1" });
    expect(b).toMatchObject({ id: "b", visibility: "guests", starts_at: "16:30", duration_minutes: null, team_note: "", supplier_id: null });
  });
  it("orders a part of the day among the hours", () => {
    const evening = { ...newMoment("e", "guests", "2027-06-12"), day_part: "evening" as const };
    expect(sortMoments([{ ...setup, day: "2027-06-13" }, evening, { ...setup, id: "m2", day: "2027-06-12" }]).map((m) => m.id)).toEqual(["m2", "e", "m1"]);
  });
  it("throws when it cannot be read", async () => {
    answers["select guest_page_moments"] = answers["select budget_suppliers"] = { error: new Error("down") };
    await expect(fetchMoments("w1", "en")).rejects.toThrow("down");
    await expect(fetchVendorNames("w1")).rejects.toThrow("down");
  });
  it("names the budget's vendors", async () => {
    answers["select budget_suppliers"] = { data: [{ id: "s1", name: "Fern" }], error: null };
    await expect(fetchVendorNames("w1")).resolves.toEqual([{ id: "s1", name: "Fern" }]);
  });
  it("reads who to call there", async () => {
    const contacts = [{ id: "c1", supplier_id: "s1", name: "Robin", role: null, phone: "0600000000", email: null }];
    answers["select budget_supplier_contacts"] = { data: contacts, error: null };
    await expect(fetchVendorContacts("w1")).resolves.toEqual(contacts);
    answers["select budget_supplier_contacts"] = { error: new Error("down") };
    await expect(fetchVendorContacts("w1")).rejects.toThrow("down");
  });
});

describe("the steps an action serves", () => {
  it("are read for the wedding", async () => {
    const links = [{ moment_id: "a", step_id: "s1", to_review: true }];
    answers["select moment_steps"] = { data: links, error: null };
    await expect(fetchStepLinks("w1")).resolves.toEqual(links);
  });
  it("are saved by the difference, so a link that stays keeps its flag", async () => {
    await saveStepLinks("w1", "a", ["s1", "s2"], ["s2", "s3"]);
    expect(sent).toEqual([
      { table: "moment_steps", verb: "delete", body: ["s1"] },
      { table: "moment_steps", verb: "upsert", body: [{ moment_id: "a", step_id: "s3", wedding_id: "w1" }] },
    ]);
    sent.length = 0;
    await saveStepLinks("w1", "a", ["s2"], ["s2"]);
    expect(sent).toEqual([]);
  });
  it("can be cleared, and said to still fit", async () => {
    await clearStep("s1");
    await markReviewed("a");
    expect(sent).toMatchObject([{ verb: "delete" }, { verb: "update", body: { to_review: false } }]);
  });
  it("throw when the database refuses", async () => {
    for (const verb of ["select", "delete", "upsert", "update"]) answers[`${verb} moment_steps`] = { error: new Error("no") };
    await expect(fetchStepLinks("w1")).rejects.toThrow("no");
    await expect(saveStepLinks("w1", "a", ["s1"], [])).rejects.toThrow("no");
    await expect(saveStepLinks("w1", "a", [], ["s1"])).rejects.toThrow("no");
    await expect(clearStep("s1")).rejects.toThrow("no");
    await expect(markReviewed("a")).rejects.toThrow("no");
  });
});
