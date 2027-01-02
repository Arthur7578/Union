import { describe, expect, it } from "vitest";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { cardGuest, readCardMessage } from "./cardReply";

describe("what the page's window says", () => {
  it("knows the page being ready, and a reply to hand over", () => {
    expect(readCardMessage({ provence: "pret" })).toEqual({ kind: "ready" });
    expect(readCardMessage({ provence: "relais", n: 1, statut: "attending" })).toEqual({ kind: "handover", n: 1, status: "attending" });
  });

  it("reads a whole reply, and drops what is not one", () => {
    expect(
      readCardMessage({
        provence: "reponse",
        n: 3,
        statut: "attending",
        compagnons: { tom: "declined", ana: "pending", bob: 4 },
        reponses: { lea: { diet: "Sans arachides", songs: ["a", "b"], odd: 3, list: [1] }, tom: "text" },
      }),
    ).toEqual({
      kind: "reply",
      n: 3,
      reply: { status: "attending", companions: { tom: "declined" }, answers: { lea: { diet: "Sans arachides", songs: ["a", "b"] }, tom: {} } },
    });
    expect(readCardMessage({ provence: "reponse", n: 3, statut: "declined" })).toEqual({
      kind: "reply",
      n: 3,
      reply: { status: "declined", companions: {}, answers: {} },
    });
  });

  it("reads someone to add, who needs a first name", () => {
    const add = { provence: "ajout", n: 2, genre: "child", prenom: " Zoé ", nom: "" };
    expect(readCardMessage(add)).toEqual({ kind: "add", n: 2, person: { kind: "child", firstName: "Zoé", lastName: "", force: false } });
    expect(readCardMessage({ ...add, force: true })).toMatchObject({ person: { force: true } });
    expect(readCardMessage({ ...add, prenom: " " })).toBeNull();
    expect(readCardMessage({ ...add, genre: "friend" })).toBeNull();
  });

  it("hears the guest change language, and only for one Union speaks", () => {
    expect(readCardMessage({ provence: "langue", langue: "en" })).toEqual({ kind: "language", locale: "en" });
    expect(readCardMessage({ provence: "langue", langue: "de" })).toBeNull();
    expect(readCardMessage({ provence: "langue" })).toBeNull();
  });

  it("leaves everything else alone", () => {
    for (const other of [null, "pret", {}, { provence: "reponse", n: 1, statut: "pending" }, { provence: "relais", statut: "declined" }, { provence: "autre", n: 1, statut: "attending" }]) {
      expect(readCardMessage(other)).toBeNull();
    }
  });
});

describe("what the card is told", () => {
  it("every choice of a question, however many: the card grows, then its list scrolls", () => {
    const options = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, label: { fr: `Choix ${i}` } }));
    const card = cardGuest({
      locale: "fr",
      guest: { id: "lea", name: "Lea" },
      offered: ["attending", "declined"],
      questions: [{ id: "q", kind: "single", title: { fr: "Lequel ?" }, required: false, options }],
      companions: [],
      canAddPartner: false,
      canAddKids: false,
      status: "pending",
      companionStatus: {},
      answers: {},
    });
    expect(card.questions[0].options.map((o) => o.nom)).toEqual(options.map((o) => o.label.fr));
  });

  it("the couple's questions in their order, in the guest's language, with what was already replied", () => {
    const told = (locale: "fr" | "en") => cardGuest({
      locale,
      guest: { id: "lea", name: "Lea" },
      offered: ["attending", "maybe", "declined"],
      questions: [
        ...defaultPrimaryRsvpQuestions(),
        { id: "bus", kind: "single", title: { en: "Bus?", fr: "La navette ?" }, required: true, options: [{ id: "y", label: { en: "Yes", fr: "Oui" } }] },
      ],
      companions: [{ id: "tom", first_name: "Tom" }],
      canAddPartner: false,
      canAddKids: true,
      status: "pending",
      companionStatus: { tom: "declined" },
      answers: { lea: { bus: "y" } },
    });
    expect(told("en").questions[2]).toMatchObject({ titre: "Bus?", options: [{ id: "y", nom: "Yes" }] });
    const card = told("fr");
    expect(card.questions.map((q) => q.titre)).toEqual(["Des allergies ou un régime particulier ?", "Autre chose que vous aimeriez nous signaler ?", "La navette ?"]);
    expect(card.questions[2]).toMatchObject({ requis: true, options: [{ id: "y", nom: "Oui" }] });
    expect(card).toMatchObject({
      prenom: "Lea",
      choix: ["attending", "maybe", "declined"],
      statut: null,
      statuts: { tom: "declined" },
      compagnons: [{ id: "tom", prenom: "Tom" }],
      ajout: { partenaire: false, enfant: true },
      reponses: { lea: { bus: "y" } },
    });
  });
});
