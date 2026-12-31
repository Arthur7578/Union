import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getDictionary } from "./index";

const en = getDictionary("en");
const fr = getDictionary("fr");

describe("the groups, duplicates and forms pages count properly", () => {
  it("in English", () => {
    expect(en.groups.summary(1, 2)).toBe("1 guest · 2 groups");
    expect(en.groups.done.deleted("Family", 0)).toBe('Deleted "Family".');
    expect(en.groups.done.deleted("Family", 1)).toBe('Deleted "Family" · 1 guest released.');
    expect(en.duplicates.hidden(2)).toBe("2 hidden suggestions");
    expect(en.forms.summary(1, 0)).toBe("1 form · 0 live now");
    expect(en.forms.answered(3, 0)).toBe("3 answered");
    expect(en.travelFlow.seatsOpen(1)).toBe("1 seat open");
  });

  it("in French, where zero is singular", () => {
    expect(fr.groups.summary(0, 2)).toBe("0 invité · 2 groupes");
    expect(fr.groups.done.deleted("Famille", 0)).toBe("Groupe «\u00a0Famille\u00a0» supprimé.");
    expect(fr.groups.done.deleted("Famille", 2)).toBe("Groupe «\u00a0Famille\u00a0» supprimé · 2 invités sans ce groupe.");
    expect(fr.groups.deleteLoses(1)).toBe("1 invité n'aura plus ce groupe.");
    expect(fr.groups.deleteLoses(3)).toBe("3 invités n'auront plus ce groupe.");
    expect(fr.duplicates.hidden(1)).toBe("1 suggestion masquée");
    expect(fr.duplicates.hidden(2)).toBe("2 suggestions masquées");
    expect(fr.duplicates.merge.summary.matching(1)).toBe("1 information identique, ");
    expect(fr.duplicates.merge.blankOnOther(2)).toBe("(vide sur 2 autres fiches)");
    expect(fr.forms.answered(1, 6)).toBe("1 réponse sur 6");
    expect(fr.forms.builder.language.filled(2, "Français")).toBe("2 textes remplis en français, avec la mention «\u00a0Auto\u00a0» : relisez, puis enregistrez.");
    expect(fr.forms.builder.language.translate("English")).toBe("Traduire en anglais →");
    expect(fr.travelFlow.seatsOpen(3)).toBe("3 places disponibles");
  });
});

it("one example couple, in one place, wherever Union shows an example", () => {
  const all = JSON.stringify([en, fr], (_, v) => (typeof v === "function" ? String(v) : v));
  expect(all).not.toMatch(/Maya|Daniel|Wildflower|Fleurs Sauvages|Hood River|Orchard/);
  for (const t of [en, fr]) {
    expect([t.onboarding.yourNamePlaceholder, t.onboarding.partnerNamePlaceholder]).toEqual(["Margot", "Arthur"]);
    expect(t.sample.vendors.bastide.name).toBe(t.onboarding.venuePlaceholder);
  }
});

it("in French, a guillemet never ends up alone on a line", () => {
  const folder = join(__dirname, "dictionaries");
  const loose = readdirSync(folder).filter((f) => /fr\.ts$/.test(f)).flatMap((f) =>
    readFileSync(join(folder, f), "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && /« | »/.test(l)).map((l) => `${f}: ${l.trim()}`));
  expect(loose).toEqual([]);
});

it("in French, whoever organises is addressed as « vous »; « tu » is for the guests", () => {
  // What guests read, on their page, their invitation and their messages.
  const forGuests = new Set([
    "rsvp", "welcome", "join", "guestJoin", "replyEmail", "smsTemplate", "carton", "medallion",
    "weddingPage", "guestHub", "guestFlow", "rsvpFlow", "formFlow", "travelFlow", "formDefaults",
  ]);
  const tu = /(?<!\p{L})(tu|te|ton|ta|tes|toi|t['’]\p{L}+|réessaie|essaie|clique|(?<!se )modifie|Raccourcis|Relis)(?!\p{L})/iu;
  expect("Ce que tu écris").toMatch(tu);
  const found: string[] = [];
  const read = (value: unknown, path: string) => {
    if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) read(v, `${path}.${k}`);
    else if (tu.test(String(value).replace(/«[^»]*»/g, ""))) found.push(`${path}: ${String(value)}`);
  };
  for (const [section, words] of Object.entries(fr)) if (!forGuests.has(section)) read(words, section);
  expect(found).toEqual([]);
});
