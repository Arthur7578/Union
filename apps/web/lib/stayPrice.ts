import { stayWords, type GuestPageContent, type GuestPageStay } from "@union/shared";

/** The words the lines below are made of (`t.stayPrice`). */
export type StayPriceWords = {
  free: string;
  each: (amount: string) => string;
  average: (places: string, amount: string) => string;
};

/** Euros, without cents when there are none. */
const euros = (value: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);

/** One place's price as guests read it; empty when the couple keeps it. */
export function stayPrice(stay: GuestPageStay, locale: string, words: StayPriceWords): string {
  if (stay.price === undefined) return "";
  return stay.price === 0 ? words.free : words.each(euros(stay.price, locale));
}

/** The average, naming the places it covers so no one takes it for another's. */
export function staysAverage(content: Pick<GuestPageContent, "page" | "stays">, locale: string, words: StayPriceWords): string {
  const average = content.page?.stays_average;
  const places = content.stays.filter((s) => s.averaged).map((s) => stayWords(s, locale).name);
  if (typeof average !== "number" || places.length < 2) return "";
  return words.average(new Intl.ListFormat(locale, { type: "conjunction" }).format(places), euros(average, locale));
}

/** A price as typed: "" is not known yet (null), undefined is not a price. */
export function parsePrice(raw: string): number | null | undefined {
  const typed = raw.replace(/[\s€]/g, "").replace(",", ".");
  if (!typed) return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(typed) ? Number(typed) : undefined;
}
