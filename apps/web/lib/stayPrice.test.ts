import { describe, expect, it } from "vitest";
import { parseGuestPage } from "@union/shared";
import { getDictionary } from "./i18n";
import { parsePrice, stayPrice, staysAverage } from "./stayPrice";

const fr = getDictionary("fr").stayPrice;
const en = getDictionary("en").stayPrice;
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const page = (average: unknown) =>
  parseGuestPage({
    page: { stays_average: average },
    stays: [
      { id: "a", name: "Au domaine" },
      { id: "b", name: "Premier hôtel", averaged: true },
      { id: "c", name: "Deuxième hôtel", averaged: true },
      { id: "d", name: "Maison", price: 0 },
      { id: "e", name: "Gîte", price: 62.5 },
    ],
  });

describe("a place's price", () => {
  const [estate, hotel, , house, cottage] = page(125).stays;
  it("shows only what the couple shows, and says when it is free", () => {
    expect(stayPrice(estate, "fr", fr)).toBe("");
    expect(stayPrice(hotel, "fr", fr)).toBe("");
    expect(stayPrice(house, "fr", fr)).toBe("Gratuit");
    expect(plain(stayPrice(cottage, "fr", fr))).toBe("62,50 € par personne et par nuit");
  });
});

describe("the average", () => {
  it("names the places it covers", () => {
    expect(plain(staysAverage(page(125), "fr", fr))).toBe("Premier hôtel et Deuxième hôtel : en moyenne 125 € par personne et par nuit.");
    expect(staysAverage(page(125), "en", en)).toBe("Premier hôtel and Deuxième hôtel: €125 per person per night on average.");
  });
  it("is left out when the server gives none", () => {
    expect(staysAverage(page(null), "fr", fr)).toBe("");
    expect(staysAverage(parseGuestPage(null), "fr", fr)).toBe("");
  });
});

describe("parsePrice", () => {
  it("reads a price as people type it", () => {
    expect(parsePrice(" 62,50 € ")).toBe(62.5);
    expect(parsePrice("0")).toBe(0);
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("-5")).toBeUndefined();
    expect(parsePrice("cher")).toBeUndefined();
  });
});
