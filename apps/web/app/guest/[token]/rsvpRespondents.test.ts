import { describe, expect, it } from "vitest";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { rsvpRespondents } from "./rsvpRespondents";

const questions = defaultPrimaryRsvpQuestions();
const base = {
  guest: { id: "lea", name: "Lea" },
  companions: [
    { id: "tom", first_name: "Tom" },
    { id: "ana", first_name: "Ana" },
  ],
  statusOf: (id: string) => (id === "tom" ? ("attending" as const) : ("declined" as const)),
  questions,
};

describe("who the couple's questions are asked of", () => {
  it("nobody before an answer", () => {
    expect(rsvpRespondents({ ...base, status: "pending" })).toEqual([]);
  });

  it("the guest first, then each companion who may come", () => {
    const asked = rsvpRespondents({ ...base, status: "attending" });
    expect(asked.map((r) => r.name)).toEqual(["Lea", "Tom"]);
    expect(asked.every((r) => r.questions.length === questions.length)).toBe(true);
  });

  it("only the guest when they decline, and not about their diet", () => {
    const asked = rsvpRespondents({ ...base, status: "declined" });
    expect(asked.map((r) => [r.id, r.questions.map((q) => q.id)])).toEqual([["lea", ["union-rsvp-note"]]]);
  });
});
