import {
  FAIRE_PART_SLOTS,
  isAutoTranslated,
  setAutoTextForLocale,
  textForLocale,
  type FairePartCopy,
} from "@union/shared";
import type { TranslatableSlot } from "./formTranslation";
import { LOCALES, type Locale } from "./i18n";

/**
 * Machine-translating the faire-part's wording.
 *
 * Only wording the couple wrote in `from` is translated: a slot they left alone
 * keeps the app's own default in each language, which reads better than a
 * machine translation of the other one. A slot is queued when the target
 * language has no wording of the couple's own, or only an earlier machine
 * translation: text a person typed in the target language is never overwritten.
 * A machine translation is never itself a source (no translating a
 * translation), and when `previous` (the last saved wording) is given, a slot
 * whose source has not changed since is not translated again.
 */
export function collectTranslatable(
  copy: FairePartCopy,
  from: Locale,
  to: Locale,
  previous?: FairePartCopy,
): TranslatableSlot[] {
  const slots: TranslatableSlot[] = [];
  for (const slot of FAIRE_PART_SLOTS) {
    const value = copy[slot];
    if (isAutoTranslated(value, from)) continue;
    const text = textForLocale(value, from).trim();
    if (!text) continue;
    const target = textForLocale(value, to).trim();
    if (target && !isAutoTranslated(value, to)) continue;
    if (target && previous && textForLocale(previous[slot], from).trim() === text) continue;
    slots.push({ id: slot, text });
  }
  return slots;
}

/** The `{{fields}}` a text names (spaces inside ignored) and how many `[` and `]` it has. */
function structure(text: string) {
  const fields = [...text.matchAll(/\{\{([^{}]*)\}\}/g)]
    .map((m) => m[1].split("|").map((name) => name.trim()).join("|"))
    .sort();
  return { fields, open: (text.match(/\[/g) ?? []).length, close: (text.match(/\]/g) ?? []).length };
}

/**
 * Whether a translation kept every `{{field}}` of its source, unchanged, and
 * the same square brackets. A translation that renames a field (a model that
 * translates `{{guest_first_name}}`) would make the line vanish on the card,
 * so it is not used.
 */
export function keepsFields(source: string, translated: string): boolean {
  const a = structure(source);
  const b = structure(translated);
  return a.open === b.open && a.close === b.close && a.fields.join("\n") === b.fields.join("\n");
}

/** Split what came back into the translations worth keeping and the ones that altered a field. */
export function acceptTranslations(
  sources: TranslatableSlot[],
  translations: Record<string, string>,
): { accepted: Record<string, string>; skipped: number } {
  const accepted: Record<string, string> = {};
  let skipped = 0;
  for (const { id, text } of sources) {
    const translated = translations[id];
    if (!translated?.trim()) continue;
    if (keepsFields(text, translated)) accepted[id] = translated;
    else skipped += 1;
  }
  return { accepted, skipped };
}

/** Fold translations back in, flagged as machine-generated for the couple to review. */
export function applyTranslations(
  copy: FairePartCopy,
  translations: Record<string, string>,
  from: Locale,
  to: Locale,
): FairePartCopy {
  const next: FairePartCopy = { ...copy };
  for (const slot of FAIRE_PART_SLOTS) {
    const text = translations[slot];
    if (!text?.trim()) continue;
    next[slot] = setAutoTextForLocale(copy[slot], to, text.trim(), from);
  }
  return next;
}

export interface TranslateAllResult {
  copy: FairePartCopy;
  /** How many lines were translated, over every language pair. */
  count: number;
  /** How many translations were not used because they altered a field or a bracket. */
  skipped: number;
  /** Why translating stopped, when it did; what was translated before is kept. */
  error: string | null;
}

/**
 * Fill every language the couple has not written, from the ones they have, so
 * a guest never gets the default wording in place of the couple's own: a
 * machine translation they have not read yet beats losing their text. Best
 * effort: a failure keeps what is done and reports why.
 */
export async function translateMissing(
  copy: FairePartCopy,
  previous: FairePartCopy,
  request: (slots: TranslatableSlot[], from: Locale, to: Locale) => Promise<Record<string, string>>,
): Promise<TranslateAllResult> {
  let next = copy;
  let count = 0;
  let skipped = 0;
  for (const from of LOCALES) {
    for (const to of LOCALES) {
      if (from === to) continue;
      const slots = collectTranslatable(next, from, to, previous);
      if (slots.length === 0) continue;
      try {
        const answer = acceptTranslations(slots, await request(slots, from, to));
        count += Object.keys(answer.accepted).length;
        skipped += answer.skipped;
        next = applyTranslations(next, answer.accepted, from, to);
      } catch (err) {
        return { copy: next, count, skipped, error: err instanceof Error ? err.message : String(err) };
      }
    }
  }
  return { copy: next, count, skipped, error: null };
}
