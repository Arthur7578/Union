import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { rows?: Record<string, unknown>; gone?: string[]; deleted?: string[]; updates?: { table: string; patch: unknown; id: string }[]; table?: string; upsert?: unknown; upload?: { path: string; type?: string } } = {};
vi.mock("./supabaseClient", () => ({
  getBrowserSupabase: () => ({
    from: (table: string) => ({
      // Lists come back empty; the page's row is the one the test gives.
      select: () => {
        const query = {
          eq: () => query,
          order: () => query,
          maybeSingle: async () => ({ data: calls.rows?.[table] ?? null, error: null }),
          then: (done: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(done),
        };
        return query;
      },
      upsert: async (row: unknown) => {
        calls.table = table;
        calls.upsert = row;
        return { error: null };
      },
      update: (patch: unknown) => ({
        // Awaited as is, or asked which rows it changed.
        eq: (_column: string, id: string) => {
          (calls.updates ??= []).push({ table, patch, id });
          return Object.assign(Promise.resolve({ error: null }), {
            select: async () => ({ data: calls.gone?.includes(id) ? [] : [{ id }], error: null }),
          });
        },
      }),
      delete: () => ({
        in: async (_column: string, ids: string[]) => {
          calls.deleted = ids;
          return { error: null };
        },
      }),
    }),
    storage: {
      from: () => ({
        upload: async (path: string, _file: unknown, o: { contentType?: string }) => {
          calls.upload = { path, type: o.contentType };
          return { error: null };
        },
      }),
    },
  }),
}));

import { cleanItems, editableStay, fetchEditableGuestPage, saveLookWords, saveStaysTexts, photoProblem, PHOTO_MAX_BYTES, saveMoments, savePageFields, uploadGuestPhoto } from "./guestPageData";
import { newMoment } from "./momentsData";

beforeEach(() => {
  delete calls.rows;
  delete calls.gone;
  delete calls.deleted;
  delete calls.updates;
  delete calls.table;
  delete calls.upsert;
  delete calls.upload;
});

describe("cleanItems", () => {
  it("keeps titled items, drops untitled ones and blank texts, caps at three", () => {
    expect(
      cleanItems(
        [
          { title: { fr: " Oliviers " }, text: { fr: "" } },
          { title: {}, text: { fr: "no title" } },
          { title: { fr: "Piscine" }, text: { fr: "Au bord" } },
          { title: { fr: "Orangerie" }, text: {} },
          { title: { fr: "Quatrième" }, text: {} },
        ],
        "fr",
      ),
    ).toEqual([
      { title: { fr: "Oliviers" } },
      { title: { fr: "Piscine" }, text: { fr: "Au bord" } },
      { title: { fr: "Orangerie" } },
    ]);
  });
});

describe("saveStaysTexts", () => {
  it("writes the opening line, then each place's words and nothing else of it", async () => {
    const stay = editableStay({ id: "s1", name: "Au domaine", guest_text: { fr: "Sur place" }, guest_price: 77 }, "fr");
    // A price is hidden until the couple says otherwise.
    expect(stay).toEqual({ id: "s1", name: "Au domaine", guest_name: {}, guest_text: { fr: "Sur place" }, price: "77", priceSeen: "hidden" });
    await saveStaysTexts("w1", { fr: "Quatre lieux" }, [{ ...stay, guest_name: { en: " At the estate " }, price: "80,5", priceSeen: "average" }], "fr");
    expect(calls.table).toBe("guest_pages");
    expect(calls.upsert).toMatchObject({ wedding_id: "w1", stays_intro: { fr: "Quatre lieux" } });
    expect(calls.updates).toEqual([
      { table: "room_blocks", id: "s1", patch: { guest_name: { en: "At the estate" }, guest_text: { fr: "Sur place" }, guest_price: 80.5, guest_price_visibility: "average" } },
    ]);
  });

  it("saves nothing when a price is not an amount", async () => {
    const stay = editableStay({ id: "s1", name: "Au domaine" }, "fr");
    await expect(saveStaysTexts("w1", {}, [{ ...stay, price: "cher" }], "fr")).rejects.toThrow();
    expect(calls.upsert).toBeUndefined();
    expect(calls.updates).toBeUndefined();
  });
});

describe("photoProblem", () => {
  it("accepts the bucket's types up to its size, refuses the rest", () => {
    expect(photoProblem({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(photoProblem({ type: "image/webp", size: PHOTO_MAX_BYTES })).toBeNull();
    expect(photoProblem({ type: "image/gif", size: 1000 })).toBe("type");
    expect(photoProblem({ type: "image/png", size: PHOTO_MAX_BYTES + 1 })).toBe("size");
  });
});

describe("savePageFields", () => {
  it("writes the template, the items and the photos it is given, and nothing else", async () => {
    await savePageFields(
      "w1",
      { template: "medallion", venue_facts: [{ title: { en: "Pool" }, text: {} }], cover_photo: null, venue_intro: { en: "Olive trees" } },
      "en",
    );
    expect(calls.table).toBe("guest_pages");
    const row = calls.upsert as Record<string, unknown>;
    expect(row).toMatchObject({
      wedding_id: "w1",
      template: "medallion",
      venue_facts: [{ title: { en: "Pool" } }],
      cover_photo: null,
      venue_intro: { en: "Olive trees" },
    });
    expect(row).not.toHaveProperty("venue_photo");
    expect(row).not.toHaveProperty("dress_looks");
    expect(row).not.toHaveProperty("welcome");
  });
});

describe("saveLookWords", () => {
  it("writes over what is on file now, and lets an emptied sentence go back to the look's own", async () => {
    calls.rows = { guest_pages: { look_words: { provence: { yes_title: { fr: "Youpi" }, no_title: { fr: "Zut" }, goodbye: { fr: "Ciao" } }, other: { a: { fr: "b" } } } } };
    await saveLookWords("w1", "provence", { yes_title: { fr: " Hourra " }, no_title: { fr: " " } }, "fr");
    expect(calls.upsert).toMatchObject({ wedding_id: "w1", look_words: { provence: { yes_title: { fr: "Hourra" }, goodbye: { fr: "Ciao" } }, other: { a: { fr: "b" } } } });
    expect((calls.upsert as { look_words: { provence: object } }).look_words.provence).not.toHaveProperty("no_title");
  });

  it("are read back for the look guests open", async () => {
    calls.rows = { guest_pages: { template: "provence", look_words: { provence: { yes_title: { fr: "Youpi" } } } } };
    expect((await fetchEditableGuestPage("w1", "fr")).page.look_words).toEqual({ yes_title: { fr: "Youpi" } });
  });
});

describe("saveMoments", () => {
  it("saves a part of the day in place of the hour, never both", async () => {
    const moment = { ...newMoment("", "guests", "2027-06-12"), title: { fr: "Fête" } };
    await saveMoments(
      "w1",
      [
        { ...moment, id: "a", starts_at: "18:30", day_part: "evening" },
        { ...moment, id: "b", starts_at: "18:30", day_part: null },
        { ...moment, id: "c", starts_at: "", day_part: null },
      ],
      [],
      "fr",
    );
    expect(calls.table).toBe("guest_page_moments");
    expect(calls.upsert).toMatchObject([
      { id: "a", starts_at: null, day_part: "evening" },
      { id: "b", starts_at: "18:30", day_part: null },
      { id: "c", starts_at: null, day_part: null },
    ]);
  });

  const at = (id: string, title: string) => ({ ...newMoment(id, "guests", "2027-06-12"), title: { fr: title } });

  it("writes only what changed since the last save, and nothing of the other moments", async () => {
    const before = [at("a", "Fête"), at("b", "Brunch"), at("c", "Café")];
    await saveMoments("w1", [{ ...before[0], title: { fr: "Bal" } }, before[1]], before, "fr");
    expect(calls.updates).toEqual([{ table: "guest_page_moments", id: "a", patch: { title: { fr: "Bal" } } }]);
    expect(calls.deleted).toEqual(["c"]);
    expect(calls.upsert).toBeUndefined();
  });

  it("puts back whole a moment deleted elsewhere while it was edited here", async () => {
    calls.gone = ["a"];
    await saveMoments("w1", [at("a", "Bal")], [at("a", "Fête")], "fr");
    expect(calls.upsert).toMatchObject({ id: "a", wedding_id: "w1", visibility: "guests", title: { fr: "Bal" } });
  });
});

describe("uploadGuestPhoto", () => {
  it("puts the photo in the wedding's folder, named by its id", async () => {
    const file = new File([new Uint8Array(10)], "me.png", { type: "image/png" });
    await expect(uploadGuestPhoto("wed-1", file, "abc")).resolves.toBe("wed-1/abc.png");
    expect(calls.upload).toEqual({ path: "wed-1/abc.png", type: "image/png" });
  });

  it("refuses a file the bucket would refuse, before sending it", async () => {
    const file = new File([new Uint8Array(10)], "a.gif", { type: "image/gif" });
    await expect(uploadGuestPhoto("wed-1", file, "abc")).rejects.toThrow();
    expect(calls.upload).toBeUndefined();
  });
});

describe("the page made for one wedding", () => {
  const read = async (row: Record<string, unknown> | null) => {
    calls.rows = row ? { guest_pages: row } : {};
    const { page } = await fetchEditableGuestPage("w", "fr");
    return [page.template, page.bespoke_template];
  };

  it("is known whatever the look on file", async () => {
    expect(await read({ template: "carton", bespoke_template: "provence" })).toEqual(["carton", "provence"]);
    expect(await read({ template: "provence", bespoke_template: "provence" })).toEqual(["provence", "provence"]);
  });

  it("is known from the look on file alone, before the column says it", async () => {
    expect(await read({ template: "provence" })).toEqual(["provence", "provence"]);
  });

  it("is nobody else's, and never a look offered to everyone", async () => {
    expect(await read(null)).toEqual(["classic", null]);
    expect(await read({ template: "carton", bespoke_template: null })).toEqual(["carton", null]);
    expect(await read({ template: "carton", bespoke_template: "medallion" })).toEqual(["carton", null]);
  });

  it("is never written by the app", async () => {
    await savePageFields("w", { template: "carton", bespoke_template: "provence" }, "fr");
    expect(calls.upsert).not.toHaveProperty("bespoke_template");
  });
});
