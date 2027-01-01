"use client";

import { blockDrawing, looksShowing, type GuestPageTemplate, type PageBlock } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";

/** The names of the looks and of the page's parts, and how to say one is hidden. */
export function useLookWords() {
  const { t, locale } = useLocale();
  const m = t.guests.modules;
  const s = t.guests.setup;
  const look = (template: GuestPageTemplate) => m.templates[template].label;
  const block = (b: PageBlock) => (b === "card" || b === "details" ? s.blocks[b] : m.parts[b]);
  const list = (items: string[], type: "conjunction" | "disjunction" = "conjunction") =>
    new Intl.ListFormat(locale, { type }).format(items);
  return {
    s,
    look,
    block,
    blocks: (all: PageBlock[]) => list(all.map((b) => block(b).label)),
    hidden: (template: GuestPageTemplate) => s.hiddenWith(look(template)),
    hiddenLong: (template: GuestPageTemplate, b: PageBlock) =>
      s.hiddenLong(look(template), list(looksShowing(b).map(look), "disjunction")),
    partly: (template: GuestPageTemplate) => s.partlyWith(look(template)),
    partlyShort: (b: PageBlock) => (b in s.partlyShort ? s.partlyShort[b as keyof typeof s.partlyShort] : undefined),
    /** What a look takes of a part it draws only partly; empty for the others. */
    partlyLong: (template: GuestPageTemplate, b: PageBlock) =>
      blockDrawing(template, b) === "partly" && b in s.partlyDrawn ? s.partlyDrawn[b as keyof typeof s.partlyDrawn] : "",
  };
}
