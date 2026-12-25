import { describe, expect, it } from "vitest";
import { setTextForLocale, textInOtherLocales } from "@union/shared";
import { getDictionary, LOCALES } from "./i18n";

describe("textInOtherLocales", () => {
  it("gives what the other language still says after one is rewritten", () => {
    const title = setTextForLocale({ en: "Wedding cake", fr: "Le gâteau" }, "fr", "Cérémonie");
    expect(textInOtherLocales(title, "fr", LOCALES)).toEqual([{ locale: "en", text: "Wedding cake" }]);
    expect(textInOtherLocales(title, "en", LOCALES)).toEqual([{ locale: "fr", text: "Cérémonie" }]);
  });
  it("says when the other language is not written yet", () => {
    expect(textInOtherLocales({ fr: "Dîner" }, "fr", LOCALES)).toEqual([{ locale: "en", text: "" }]);
    expect(textInOtherLocales({ fr: "Dîner", en: "  " }, "fr", LOCALES)).toEqual([{ locale: "en", text: "" }]);
  });
  it("gives nothing for a text written in no language", () => {
    expect(textInOtherLocales(null, "fr", LOCALES)).toEqual([]);
    expect(textInOtherLocales({ en: " " }, "fr", LOCALES)).toEqual([]);
  });
  it("reads naturally in both languages", () => {
    expect(getDictionary("fr").guests.pageContent.inOtherLanguage("Anglais", "Dinner")).toBe("En anglais\u00a0: «\u00a0Dinner\u00a0»");
    expect(getDictionary("fr").guests.pageContent.notInOtherLanguage("Anglais")).toBe("En anglais\u00a0: pas encore écrit.");
    expect(getDictionary("en").guests.pageContent.inOtherLanguage("Français", "Dîner")).toBe("In Français: “Dîner”");
  });
});
