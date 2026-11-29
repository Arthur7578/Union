import { describe, expect, it, vi } from "vitest";
import { acceptTranslations, applyTranslations, collectTranslatable, keepsFields, translateMissing } from "./fairePartTranslation";

describe("collectTranslatable", () => {
  it("queues only what the couple wrote in the source language", () => {
    const slots = collectTranslatable(
      { greeting: { fr: "Cher {{guest_first_name}}," }, closing: { en: "Love," } },
      "fr",
      "en",
    );
    expect(slots).toEqual([{ id: "greeting", text: "Cher {{guest_first_name}}," }]);
  });

  it("has nothing to do when the couple changed nothing", () => {
    expect(collectTranslatable({}, "fr", "en")).toEqual([]);
  });

  it("leaves wording the couple typed in the target language alone", () => {
    const slots = collectTranslatable({ closing: { fr: "Bises,", en: "Love," } }, "fr", "en");
    expect(slots.map((s) => s.id)).not.toContain("closing");
  });

  it("redoes an earlier machine translation", () => {
    const copy = { closing: { fr: "Bises,", en: "Kisses,", $auto: ["en"] } };
    expect(collectTranslatable(copy, "fr", "en").map((s) => s.id)).toContain("closing");
  });
});

describe("applyTranslations", () => {
  it("stores the translation flagged for review, keeping the source", () => {
    const next = applyTranslations({ closing: { fr: "Bises," } }, { closing: " Kisses, " }, "fr", "en");
    expect(next.closing).toEqual({ fr: "Bises,", en: "Kisses,", $auto: ["en"] });
  });

  it("ignores ids that are not slots and empty answers", () => {
    const next = applyTranslations({}, { nope: "x", closing: "  " }, "fr", "en");
    expect(next).toEqual({});
  });
});

describe("collectTranslatable, with what was saved before", () => {
  it("never translates a machine translation", () => {
    const copy = { closing: { fr: "Bises,", en: "Kisses,", $auto: ["en"] } };
    expect(collectTranslatable(copy, "en", "fr")).toEqual([]);
  });

  it("does not redo a translation whose source has not changed since the last save", () => {
    const saved = { closing: { fr: "Bises,", en: "Kisses,", $auto: ["en"] } };
    expect(collectTranslatable(saved, "fr", "en", saved)).toEqual([]);
    const edited = { closing: { fr: "Gros bisous,", en: "Kisses,", $auto: ["en"] } };
    expect(collectTranslatable(edited, "fr", "en", saved)).toEqual([{ id: "closing", text: "Gros bisous," }]);
  });
});

describe("translateMissing", () => {
  it("fills the other language from the one the couple wrote, flagged Auto", async () => {
    const request = vi.fn(async () => ({ closing: "Kisses," }));
    const result = await translateMissing({ closing: { fr: "Bises," } }, {}, request);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith([{ id: "closing", text: "Bises," }], "fr", "en");
    expect(result).toEqual({ copy: { closing: { fr: "Bises,", en: "Kisses,", $auto: ["en"] } }, count: 1, skipped: 0, error: null });
  });

  it("translates both ways when each language has a line the other lacks", async () => {
    const request = vi.fn(async (slots: { id: string; text: string }[], from: string) =>
      Object.fromEntries(slots.map((s) => [s.id, `${from}> ${s.text}`])),
    );
    const result = await translateMissing(
      { closing: { fr: "Bises," }, greeting: { en: "Dear {{guest_first_name}}," } },
      {},
      request,
    );
    expect(result.count).toBe(2);
    expect(result.copy.closing?.en).toBe("fr> Bises,");
    expect(result.copy.greeting?.fr).toBe("en> Dear {{guest_first_name}},");
  });

  it("makes no request when there is nothing to translate", async () => {
    const request = vi.fn();
    const result = await translateMissing({}, {}, request);
    expect(request).not.toHaveBeenCalled();
    expect(result).toEqual({ copy: {}, count: 0, skipped: 0, error: null });
  });

  it("keeps the wording as it was and says why when translating fails", async () => {
    const request = vi.fn().mockRejectedValue(new Error("Automatic translation isn't configured."));
    const copy = { closing: { fr: "Bises," } };
    const result = await translateMissing(copy, {}, request);
    expect(result).toEqual({ copy, count: 0, skipped: 0, error: "Automatic translation isn't configured." });
  });
});

describe("keepsFields", () => {
  it("accepts a translation that keeps every field and bracket", () => {
    expect(keepsFields("Cher {{guest_first_name}},", "Dear {{guest_first_name}},")).toBe(true);
    expect(keepsFields("[ en {{area}},] pour", "[ in {{area}},] for")).toBe(true);
    expect(keepsFields("{{city|area}}", "{{ city | area }}")).toBe(true);
    expect(keepsFields("Bises,", "Kisses,")).toBe(true);
  });

  it("refuses a translation that renames, drops, adds or reorders-within a field", () => {
    expect(keepsFields("Cher {{guest_first_name}},", "Dear {{prénom_invité}},")).toBe(false);
    expect(keepsFields("Cher {{guest_first_name}},", "Dear,")).toBe(false);
    expect(keepsFields("Cher,", "Dear {{guest_first_name}},")).toBe(false);
    expect(keepsFields("{{city|area}}", "{{area|city}}")).toBe(false);
  });

  it("refuses a translation that loses or adds a bracket", () => {
    expect(keepsFields("[ en {{area}},] pour", "in {{area}}, for")).toBe(false);
    expect(keepsFields("pour {{area}}", "for [{{area}}]")).toBe(false);
  });
});

describe("acceptTranslations", () => {
  it("keeps the good ones and counts the ones that altered a field", () => {
    const sources = [
      { id: "greeting", text: "Cher {{guest_first_name}}," },
      { id: "closing", text: "Bises," },
    ];
    expect(acceptTranslations(sources, { greeting: "Dear {{prénom}},", closing: "Kisses," })).toEqual({
      accepted: { closing: "Kisses," },
      skipped: 1,
    });
  });

  it("ignores empty answers and ids it did not ask about", () => {
    const sources = [{ id: "closing", text: "Bises," }];
    expect(acceptTranslations(sources, { closing: "  ", other: "x" })).toEqual({ accepted: {}, skipped: 0 });
  });
});

describe("translateMissing, when the model alters a field", () => {
  it("does not use that line, and says so", async () => {
    const request = vi.fn(async () => ({ greeting: "Dear {{prénom}}," }));
    const copy = { greeting: { fr: "Cher {{guest_first_name}}," } };
    const result = await translateMissing(copy, {}, request);
    expect(result).toEqual({ copy, count: 0, skipped: 1, error: null });
  });
});
