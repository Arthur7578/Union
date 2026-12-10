/**
 * What the medallion design of the wedding page computes from the couple's
 * content: the drawing beside each moment, the date spelled out ("Douze
 * juin", "Deux mille vingt-sept") and in figures ("12.06.27"), and the
 * monogram's initials. Kept free of anything web-specific so the native app
 * can reuse it.
 */
import { isMomentIcon, type MomentIcon } from "./guestPage";

/** Words that pick a drawing, in French and English, tried in this order. */
const ICON_WORDS: [MomentIcon, RegExp][] = [
  ["petanque", /p[ée]tanque|boules?\b|bowls|games?|jeux/i],
  ["rings", /c[ée]r[ée]monie|ceremony|mairie|vows|alliance|ring|[ée]glise|church|union/i],
  ["cocktail", /cocktail|ap[ée]ro|vin d'honneur|vin d’honneur|drinks|champagne|toast/i],
  ["brunch", /brunch|piscine|pool|beach|plage|lendemain|farewell|au revoir/i],
  ["dinner", /d[îi]ner|dinner|repas|meal|supper|banquet|tabl[ée]e/i],
  ["gift", /surprise|cadeau|gift/i],
  ["party", /f[êe]te|party|soir[ée]e|dance|danse|bal\b|dj|night/i],
  ["sunrise", /matin|morning|grasse|r[ée]veil|breakfast|petit[- ]d[ée]j|accueil|arriv/i],
];

/**
 * The drawing for a moment: the couple's pick, else one guessed from its
 * title, else the dinner table (every wedding day has one).
 */
export function momentIcon(icon: unknown, title: string | null | undefined): MomentIcon {
  if (isMomentIcon(icon)) return icon;
  const words = title ?? "";
  for (const [key, re] of ICON_WORDS) if (re.test(words)) return key;
  return "dinner";
}

const FR_UNITS = [
  "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix",
  "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf",
];
const FR_TENS = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];

/** 0–99 in French words, the 1990 spelling (hyphens throughout). */
function frenchUnder100(n: number): string {
  if (n < 20) return FR_UNITS[n];
  if (n < 70) {
    const t = Math.floor(n / 10), u = n % 10;
    if (u === 0) return FR_TENS[t];
    return `${FR_TENS[t]}-${u === 1 ? "et-un" : FR_UNITS[u]}`;
  }
  if (n < 80) return n === 71 ? "soixante-et-onze" : `soixante-${FR_UNITS[n - 60]}`;
  if (n === 80) return "quatre-vingts";
  return `quatre-vingt-${FR_UNITS[n - 80]}`;
}

const EN_UNITS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function englishUnder100(n: number): string {
  if (n < 20) return EN_UNITS[n];
  const t = Math.floor(n / 10), u = n % 10;
  return u ? `${EN_TENS[t]}-${EN_UNITS[u]}` : EN_TENS[t];
}

const EN_ORDINAL: Record<string, string> = {
  one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth",
};
function englishOrdinal(n: number): string {
  const words = englishUnder100(n);
  const parts = words.split("-");
  const last = parts.pop() as string;
  const ord = EN_ORDINAL[last] ?? (last.endsWith("y") ? `${last.slice(0, -1)}ieth` : `${last}th`);
  return [...parts, ord].join("-");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A day spelled out, for the script line under the date: in French "Douze
 * juin" / "Deux mille vingt-sept", in English "The twelfth of June" / "Two
 * thousand twenty-seven". Null for anything that isn't "YYYY-MM-DD" or a year
 * outside 2000–2099.
 */
export function dateInWords(day: string | null | undefined, locale: string): { day: string; year: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), date = Number(m[3]);
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || date < 1 || date > 31) return null;
  const rest = year - 2000;
  const fr = locale.startsWith("fr");
  const monthName = new Intl.DateTimeFormat(fr ? "fr-FR" : "en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
  if (fr) {
    const d = date === 1 ? "premier" : frenchUnder100(date);
    return { day: cap(`${d} ${monthName}`), year: cap(rest ? `deux mille ${frenchUnder100(rest)}` : "deux mille") };
  }
  return {
    day: `The ${englishOrdinal(date)} of ${monthName}`,
    year: cap(rest ? `two thousand ${englishUnder100(rest)}` : "two thousand"),
  };
}

/** "12.06.27" in French, "06.12.27" in American English, as written on cards. */
export function dateInFigures(day: string | null | undefined, locale: string): string | null {
  const m = /^\d{2}(\d{2})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!m) return null;
  const [, yy, mm, dd] = m;
  return locale === "en-US" ? `${mm}.${dd}.${yy}` : `${dd}.${mm}.${yy}`;
}

/** The monogram's two initials, from the couple's first names. */
export function monogramInitials(partnerOne: string | null | undefined, partnerTwo: string | null | undefined): [string, string] {
  const first = (name: string | null | undefined) => (name ?? "").trim().charAt(0).toUpperCase();
  return [first(partnerOne), first(partnerTwo)];
}

/**
 * The names' size on the stamp: the longer name fills the space beside the
 * lavender (about 40 px; a capital of this face is about 1.2 em wide with its
 * spacing), never above 6 px, never below 4 px.
 */
export function stampNameSize(names: readonly [string, string]): string {
  const longest = Math.max(1, ...names.map((n) => [...n.trim()].length));
  return `${Math.max(4, Math.min(6, 40 / (longest * 1.2))).toFixed(2)}px`;
}
