import { describe, expect, it } from "vitest";
import { dateInFigures, dateInWords, momentIcon, monogramInitials, stampNameSize } from "@union/shared";

describe("momentIcon", () => {
  it("keeps the couple's pick", () => {
    expect(momentIcon("gift", "Cérémonie")).toBe("gift");
  });

  it("guesses from the title, in French and English", () => {
    expect(momentIcon(null, "Pétanque et dîner")).toBe("petanque");
    expect(momentIcon(null, "Cérémonie")).toBe("rings");
    expect(momentIcon(null, "The ceremony")).toBe("rings");
    expect(momentIcon(null, "Cocktail")).toBe("cocktail");
    expect(momentIcon(null, "Brunch, piscine et beach-volley")).toBe("brunch");
    expect(momentIcon(null, "Dîner")).toBe("dinner");
    expect(momentIcon(null, "Surprise")).toBe("gift");
    expect(momentIcon(null, "La fête")).toBe("party");
    expect(momentIcon(null, "Grasse matinée")).toBe("sunrise");
  });

  it("falls back to the dinner table", () => {
    expect(momentIcon("fireworks", "Quelque chose")).toBe("dinner");
    expect(momentIcon(undefined, null)).toBe("dinner");
  });
});

describe("dateInWords", () => {
  it("spells a day in French", () => {
    expect(dateInWords("2027-06-12", "fr")).toEqual({ day: "Douze juin", year: "Deux mille vingt-sept" });
    expect(dateInWords("2031-05-01", "fr")).toEqual({ day: "Premier mai", year: "Deux mille trente-et-un" });
    expect(dateInWords("2080-09-21", "fr")).toEqual({ day: "Vingt-et-un septembre", year: "Deux mille quatre-vingts" });
    expect(dateInWords("2077-09-30", "fr")?.year).toBe("Deux mille soixante-dix-sept");
    expect(dateInWords("2071-01-02", "fr")?.year).toBe("Deux mille soixante-et-onze");
    expect(dateInWords("2099-01-02", "fr")?.year).toBe("Deux mille quatre-vingt-dix-neuf");
    expect(dateInWords("2000-01-02", "fr")?.year).toBe("Deux mille");
  });

  it("spells a day in English", () => {
    expect(dateInWords("2027-06-12", "en")).toEqual({ day: "The twelfth of June", year: "Two thousand twenty-seven" });
    expect(dateInWords("2026-09-20", "en")?.day).toBe("The twentieth of September");
    expect(dateInWords("2026-09-23", "en")?.day).toBe("The twenty-third of September");
    expect(dateInWords("2026-09-01", "en")?.day).toBe("The first of September");
    expect(dateInWords("2000-09-01", "en")?.year).toBe("Two thousand");
  });

  it("says nothing for what it cannot spell", () => {
    expect(dateInWords(null, "fr")).toBeNull();
    expect(dateInWords("12/06/2027", "fr")).toBeNull();
    expect(dateInWords("2127-06-12", "fr")).toBeNull();
    expect(dateInWords("2027-13-12", "fr")).toBeNull();
  });
});

describe("dateInFigures", () => {
  it("writes the date as on a card", () => {
    expect(dateInFigures("2027-06-12", "fr")).toBe("12.06.27");
    expect(dateInFigures("2027-06-12", "en-US")).toBe("06.12.27");
    expect(dateInFigures("bad", "fr")).toBeNull();
  });
});

describe("monogramInitials", () => {
  it("takes the first letter of each name", () => {
    expect(monogramInitials("margot", " Arthur")).toEqual(["M", "A"]);
    expect(monogramInitials(null, "")).toEqual(["", ""]);
  });
});

describe("stampNameSize", () => {
  it("keeps short names at 6 px and shrinks long ones to fit, never below 4 px", () => {
    expect(stampNameSize(["Léa", "Tom"])).toBe("6.00px");
    expect(stampNameSize(["Arthur", "Margot"])).toBe("5.56px");
    expect(stampNameSize(["Maximilien", "Eve"])).toBe("4.00px");
    expect(stampNameSize(["Bartholomew-Alexander", "Jo"])).toBe("4.00px");
  });
});
