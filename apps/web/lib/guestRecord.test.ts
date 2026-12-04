import { describe, expect, it } from "vitest";
import { guestLanguage, parseAge } from "./guestRecord";

describe("parseAge", () => {
  it("reads a blank field as no age", () => {
    expect(parseAge("")).toBeNull();
    expect(parseAge("   ")).toBeNull();
  });

  it("keeps a typed age, clamped to 0–130", () => {
    expect(parseAge("7")).toBe(7);
    expect(parseAge("-3")).toBe(0);
    expect(parseAge("200")).toBe(130);
  });

  it("reads something that isn't a number as no age", () => {
    expect(parseAge("abc")).toBeNull();
  });
});

describe("guestLanguage", () => {
  it("prefers the language the couple set for the guest", () => {
    expect(guestLanguage({ locale: "fr", chosen_locale: "en" }, { default_locale: "en" }, "en")).toBe("fr");
  });

  it("then the one the guest picked, then the wedding's", () => {
    expect(guestLanguage({ locale: null, chosen_locale: "fr" }, { default_locale: "en" }, "en")).toBe("fr");
    expect(guestLanguage({ locale: null, chosen_locale: null }, { default_locale: "fr" }, "en")).toBe("fr");
  });

  it("falls back to the couple's own language, skipping values it doesn't know", () => {
    expect(guestLanguage({ locale: "de", chosen_locale: null }, null, "fr")).toBe("fr");
  });
});
