import { describe, expect, it } from "vitest";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { cardIsEnough, readCardMessage } from "./cardReply";

const form = defaultPrimaryRsvpQuestions();

describe("what the page's window says", () => {
  it("knows the page being ready, a reply, and a reply to hand over", () => {
    expect(readCardMessage({ voyage: "pret" })).toEqual({ kind: "ready" });
    expect(readCardMessage({ voyage: "reponse", n: 3, statut: "declined", note: "ignored" })).toEqual({ kind: "reply", n: 3, status: "declined" });
    expect(readCardMessage({ voyage: "relais", n: 1, statut: "attending" })).toEqual({ kind: "handover", n: 1, status: "attending" });
  });

  it("leaves everything else alone", () => {
    for (const other of [null, "pret", {}, { voyage: "reponse", n: 1, statut: "pending" }, { voyage: "relais", statut: "declined" }, { voyage: "autre", n: 1, statut: "attending" }]) {
      expect(readCardMessage(other)).toBeNull();
    }
  });
});

describe("whether the card asks enough", () => {
  it("does for the form a wedding starts with, and for one with no question", () => {
    expect(cardIsEnough(form)).toBe(true);
    expect(cardIsEnough([])).toBe(true);
  });

  it("does not when a question of the couple's, or a required one, would be skipped", () => {
    expect(cardIsEnough([...form, { id: "song", kind: "short", title: { fr: "Une chanson ?" }, required: false }])).toBe(false);
    expect(cardIsEnough(form.map((q) => ({ ...q, required: true })))).toBe(false);
  });
});
