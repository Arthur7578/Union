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

  it("names each reply in the singular on a guest's row", () => {
    expect(fr.replied).toEqual({ attending: "Vient", maybe: "Peut-être", declined: "Ne vient pas", pending: "En attente" });
  });

  it("calls the third Guests segment Accueil in French, and the Friday evening Bienvenue", () => {
    expect(fr.segHosting).toBe("Accueil");
    expect(getDictionary("fr").plan.days.fri.label).toBe("Bienvenue");
  });
});
