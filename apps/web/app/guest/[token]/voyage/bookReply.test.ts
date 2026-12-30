import { describe, expect, it } from "vitest";
import type { RsvpQuestion } from "@union/shared";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { bookAnswers, bookCoversForm, readBookMessage, type BookReply } from "./bookReply";

const form = defaultPrimaryRsvpQuestions();
const day: RsvpQuestion = {
  id: "day",
  kind: "single",
  title: { fr: "Tu nous rejoins quel jour ?" },
  required: false,
  options: [
    { id: "fri", label: { fr: "Vendredi 11 juin" } },
    { id: "sat", label: { fr: "Samedi 12 juin" } },
  ],
};
const reply = (r: Partial<BookReply>): BookReply => ({ n: 1, status: "attending", companions: {}, arrival: null, travel: null, seats: null, note: null, ...r });

describe("what the page's window says", () => {
  it("reads a reply, and only what a reply may hold", () => {
    expect(readBookMessage({ voyage: "reponse", n: 3, statut: "attending", compagnons: { a: "declined", b: "perhaps" }, arrivee: " Samedi 12 juin ", trajet: "", note: 4 })).toEqual({
      kind: "reply",
      reply: reply({ n: 3, companions: { a: "declined" }, arrival: "Samedi 12 juin" }),
    });
    expect(readBookMessage({ voyage: "reponse", n: 3, statut: "declined" })).toEqual({ kind: "reply", reply: reply({ n: 3, status: "declined" }) });
  });

  it("knows the page being ready and a reply to hand over", () => {
    expect(readBookMessage({ voyage: "pret" })).toEqual({ kind: "ready" });
    expect(readBookMessage({ voyage: "relais", n: 1, statut: "maybe" })).toEqual({ kind: "handover", n: 1, status: "maybe" });
  });

  it("leaves everything else alone", () => {
    for (const other of [null, "pret", {}, { voyage: "reponse", n: 1, statut: "pending" }, { voyage: "relais", statut: "maybe" }, { voyage: "autre", n: 1, statut: "maybe" }]) {
      expect(readBookMessage(other)).toBeNull();
    }
  });
});

describe("whether the book asks all the couple does", () => {
  it("covers the form a wedding starts with, and the book's own questions added to it", () => {
    expect(bookCoversForm(form)).toBe(true);
    expect(bookCoversForm([...form, day])).toBe(true);
  });

  it("does not when something would be skipped or lost", () => {
    expect(bookCoversForm([...form, { id: "song", kind: "short", title: { fr: "Une chanson ?" }, required: false }])).toBe(false);
    expect(bookCoversForm([...form, { ...day, required: true }])).toBe(false);
    expect(bookCoversForm(form.map((q) => ({ ...q, required: true })))).toBe(false);
    expect(bookCoversForm([])).toBe(false);
  });
});

describe("the book's answers in the couple's form", () => {
  it("writes the choices in the note, and allergies where the caterer reads them", () => {
    expect(bookAnswers(form, reply({ arrival: "Samedi 12 juin", travel: "En voiture", seats: "Oui, avec plaisir", note: "Sans arachides" }))).toEqual({
      "union-rsvp-dietary": "Sans arachides",
      "union-rsvp-note": "Arrivée : Samedi 12 juin\nTrajet : En voiture\nPlace libre : Oui, avec plaisir",
    });
  });

  it("gives a choice its own question when the couple asks it", () => {
    expect(bookAnswers([...form, day], reply({ arrival: "Samedi 12 juin" }))).toEqual({ day: "sat" });
    expect(bookAnswers([...form, { ...day, kind: "multi" }], reply({ arrival: "Vendredi 11 juin" }))).toEqual({ day: ["fri"] });
    expect(bookAnswers([...form, { ...day, kind: "short", options: undefined }], reply({ arrival: "Vendredi 11 juin" }))).toEqual({ day: "Vendredi 11 juin" });
    // An option the couple removed is not lost either.
    expect(bookAnswers([...form, { ...day, options: [] }], reply({ arrival: "Vendredi 11 juin" }))).toEqual({ "union-rsvp-note": "Arrivée : Vendredi 11 juin" });
  });

  it("keeps the word of a guest who won't come in the note", () => {
    expect(bookAnswers(form, reply({ status: "declined", note: "Plein de bonheur" }))).toEqual({ "union-rsvp-note": "Plein de bonheur" });
    expect(bookAnswers(form, reply({ status: "declined" }))).toEqual({});
  });
});
