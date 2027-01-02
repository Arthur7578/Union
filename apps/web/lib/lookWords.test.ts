import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lookReplyDefaults, lookWords, readLookCopy } from "@union/shared";
import { guestSetupEn } from "./i18n/dictionaries/guestSetup.en";
import { guestSetupFr } from "./i18n/dictionaries/guestSetup.fr";

/** The drawing's own table: what it says in French, and in English. */
const table = (() => {
  const js = readFileSync(join(process.cwd(), "public/templates/provence/langue.js"), "utf8");
  const body = js.slice(js.indexOf("const EN={") + "const EN=".length, js.indexOf("\n  };", js.indexOf("const EN={")) + 4);
  return new Function(`return ${body}`)() as Record<string, string>;
})();

describe("the sentences a look says by itself", () => {
  it("are the very ones on Provence's drawing, in both languages", () => {
    for (const { key, fr, en } of lookWords("provence")) {
      // The two questions are put together around the guest's name.
      if (fr.includes("{")) continue;
      expect([key, table[fr.replace(/\n/g, "<br>")]]).toEqual([key, en.replace(/\n/g, "<br>")]);
    }
    const reply = { fr: lookReplyDefaults("provence", "fr")!, en: lookReplyDefaults("provence", "en")! };
    const drawn = (t: string) => t.replace("Touche l’enveloppe pour", "Touche l’enveloppe<br>pour");
    for (const slot of ["title", "subtitle", "labelAttending", "labelMaybe", "labelDeclined"] as const) {
      expect(table[drawn(reply.fr[slot])]?.replace("<br>", " ")).toBe(reply.en[slot]);
    }
  });

  it("each have a field of their own, named in both languages, where the author's words fit", () => {
    const words = lookWords("provence");
    expect(new Set(words.map((w) => w.key)).size).toBe(words.length);
    for (const dict of [guestSetupFr, guestSetupEn]) expect(Object.keys(dict.words.fields).sort()).toEqual(words.map((w) => w.key).sort());
    for (const w of words) expect(Math.max(w.fr.length, w.en.length)).toBeLessThanOrEqual(w.max);
    expect(lookWords("classic")).toEqual([]);
    expect(lookReplyDefaults("classic", "fr")).toBeNull();
  });

  it("are read from what is on file, leaving out anything else", () => {
    expect(readLookCopy("provence", { yes_title: { fr: "Youpi" }, no_title: {}, other: { fr: "x" }, goodbye: "Ciao" })).toEqual({ yes_title: { fr: "Youpi" } });
    expect(readLookCopy("classic", { yes_title: { fr: "Youpi" } })).toEqual({});
    expect(readLookCopy("provence", null)).toEqual({});
  });
});
