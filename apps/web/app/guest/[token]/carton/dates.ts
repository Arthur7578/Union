import { weddingDateText } from "@union/shared";
import { firstOfMonth } from "@/lib/dateLabels";
import type { Locale } from "@/lib/i18n";

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (locale: Locale, o: Intl.DateTimeFormatOptions, day: string) =>
  firstOfMonth(new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { timeZone: "UTC", ...o }).format(asDate(day)), locale);

/** A day's heading: "Vendredi" over "11 juin", "Friday" over "June 11". */
export function dayHead(day: string, locale: Locale): { weekday: string; date: string } {
  return { weekday: cap(fmt(locale, { weekday: "long" }, day)), date: fmt(locale, { day: "numeric", month: "long" }, day) };
}

/** The card's date, around its day in large figures: "samedi", "12", "juin 2027". */
export function cardDate(day: string, locale: Locale): { before: string; day: string; after: string } {
  const n = asDate(day).getUTCDate();
  const year = asDate(day).getUTCFullYear();
  const weekday = fmt(locale, { weekday: "long" }, day);
  const month = fmt(locale, { month: "long" }, day);
  return locale === "fr"
    ? { before: weekday, day: n === 1 ? "1er" : String(n), after: `${month} ${year}` }
    : { before: `${weekday}, ${month}`, day: String(n), after: String(year) };
}

/** The footer's dates: "11 · 12 · 13 juin 2027" for a few days of one month. */
export function footDates(days: string[], first: string | null, last: string | null, locale: Locale): string | null {
  const oneMonth = days.every((d) => d.slice(0, 7) === days[0].slice(0, 7));
  if (days.length > 1 && days.length <= 4 && oneMonth) {
    const month = fmt(locale, { month: "long" }, days[0]);
    const nums = days.map((d) => cardDate(d, locale).day).join(" · ");
    const year = days[0].slice(0, 4);
    return locale === "fr" ? `${nums} ${month} ${year}` : `${month} ${nums}, ${year}`;
  }
  return weddingDateText(first, last, locale)?.short ?? null;
}

/** A day inside a sentence: "vendredi 11 juin", "Friday, June 11". */
export const dayInSentence = (day: string, locale: Locale) => fmt(locale, { weekday: "long", day: "numeric", month: "long" }, day);
