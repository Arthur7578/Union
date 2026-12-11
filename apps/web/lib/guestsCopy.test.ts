import { describe, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";

// The Guests and Today copy counts people: one person reads in the singular,
// in both languages.
describe("guest counts in the copy", () => {
  const en = getDictionary("en").guests.hub;
  const fr = getDictionary("fr").guests.hub;

  it("uses the singular for one guest", () => {
    expect(en.nudgeTitle(1)).toBe("1 guest hasn't replied yet");
    expect(fr.nudgeTitle(1)).toBe("1 invité n'a pas encore répondu");
    expect(fr.noEmailTitle(1)).toBe("1 invité en attente n'a pas d'e-mail");
    expect(fr.noEmailBody(1)).toBe("Envoyez-lui son lien par SMS ou WhatsApp depuis sa fiche.");
    expect(fr.headcountLine(1, 1)).toBe("1 invité · 1 vient");
    expect(fr.headcountLine(0, 0)).toBe("0 invité · 0 vient");
    expect(fr.duplicatesTitle(1)).toBe("1 doublon possible");
  });

  it("uses the plural for several", () => {
    expect(en.nudgeTitle(3)).toBe("3 guests haven't replied yet");
    expect(fr.noEmailBody(2)).toBe("Envoyez-leur leur lien par SMS ou WhatsApp depuis leur fiche.");
    expect(fr.headcountLine(12, 5)).toBe("12 invités · 5 viennent");
    expect(en.headcountLine(12, 5)).toBe("12 invited · 5 coming");
  });

  it("splits the waiting guests by whether they opened, in the right number", () => {
    expect(en.openedSplit(1, 1)).toBe("1 opened their invitation · 1 hasn't yet");
    expect(en.openedSplit(2, 3)).toBe("2 opened their invitation · 3 haven't yet");
    expect(fr.openedSplit(1, 4)).toBe("1 a ouvert son invitation · 4 pas encore");
    expect(fr.openedSplit(3, 0)).toBe("3 ont ouvert leur invitation · 0 pas encore");
  });

  it("names each reply in the singular on a guest's row", () => {
    expect(fr.replied).toEqual({ attending: "Vient", maybe: "Peut-être", declined: "Ne vient pas", pending: "En attente" });
  });

  it("calls the third Guests segment Accueil in French, and the Friday evening Bienvenue", () => {
    expect(fr.segHosting).toBe("Accueil");
    expect(getDictionary("fr").plan.days.fri.label).toBe("Bienvenue");
  });
});

describe("every counted phrase of the Guests and Today copy", () => {
  for (const locale of ["en", "fr"] as const) {
    const hub = getDictionary(locale).guests.hub as Record<string, unknown>;
    for (const [key, value] of Object.entries(hub)) {
      if (typeof value !== "function") continue;
      it(`${locale} ${key} reads well for 0, 1 and several`, () => {
        const phrase = value as (...n: number[]) => string;
        const texts = [0, 1, 2, 7].map((n) => phrase(n, n));
        for (const text of texts) {
          expect(text.trim().length).toBeGreaterThan(0);
          expect(text).not.toMatch(/undefined|NaN/);
        }
        // A phrase that counts says a different thing for one and for several.
        if (texts[1] !== texts[2]) expect(texts[1]).not.toBe(texts[3]);
      });
    }
  }
});
