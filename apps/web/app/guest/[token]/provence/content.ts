import { isMomentIcon, lookWords, resolveGuestModules, textForLocale, type GuestPageMoment, type MomentIcon, type StoredText } from "@union/shared";
import { fairePartFields, readFairePartCopy, renderTemplate } from "@/lib/fairePart";
import { guestPlaceFields } from "@/lib/guestAddress";
import { closingDate, firstOfMonth, FORM_TIME_ZONE } from "@/lib/dateLabels";
import type { Locale } from "@/lib/i18n";
import { coupleText } from "@/lib/i18n/text";
import type { WeddingPageData } from "../weddingPage";

/**
 * What the couple writes in Union, laid out for Provence's drawings, in the
 * language the guest reads. Only what is written in that language goes in: a
 * French text never lands on the English page. What is absent here keeps the
 * drawing's own words (public/templates/provence/contenu.js, langue.js); which
 * parts are taken, and how far, is said to the couple from
 * packages/shared/src/pageLook.ts.
 */
export type ProvenceContent = {
  carte: { celebration?: string; dates?: string; place?: string; mot?: string };
  /** `adresse` is empty when the couple does not show it to their guests.
   *  `montre` is how far they show it: the drawing's own words and pictures
   *  that would say more (the name, the town, the street) step aside. */
  lieu: { nom?: string; adresse: string; intro?: string; montre: WeddingPageData["wedding"]["address_visibility"] };
  /** One per drawn scene, in the order of the road; none: the drawing's own. */
  moments: ProvenceStop[];
  trajets: { auto?: string; train?: string; avion?: string };
  /** The back of the four drawn cards, whose names are part of the picture. */
  dormir: Partial<Record<StayCard, string>>;
  /** One piece of linen per colour of their palette (none: no fabric), with
   *  its name read aloud. */
  tenue: { code?: string; note?: string; couleurs: { c: string; n?: string }[] };
  /** The sheet in the glove box; empty: Margot's own questions, null: the
   *  couple turned the questions off, and the box stays shut. */
  faq: { q: string; r: string }[] | null;
  /** The RSVP form's title, sentence and three answers. */
  reponse: { titre?: string; phrase?: string; oui?: string; peut?: string; non?: string };
  /** When the ceremony starts, for the counters (the car, the dial). */
  ceremonie?: number;
  /** The drawing's French sentence, and what stands there instead: the ones
   *  they rewrote, and what Union knows (their names, the dates). */
  mots: Record<string, string>;
};

type Scene = "petanque" | "arche" | "table" | "volley";
type StayCard = "venturi" | "arc" | "logement" | "domaine";
export type ProvenceStop = { scene: Scene; jour: string; titre?: string };

/** What is written in this language, else nothing. */
const written = (value: StoredText, locale: Locale): string | undefined => textForLocale(value, locale).trim() || undefined;

/** The road's four pictures, and the moments each can stand for: its first
 *  kind, then one that may share the stop ("Dîner et fête"). */
const SCENES: { scene: Scene; kinds: MomentIcon[] }[] = [
  { scene: "petanque", kinds: ["petanque"] },
  { scene: "arche", kinds: ["rings"] },
  { scene: "table", kinds: ["dinner", "party"] },
  { scene: "volley", kinds: ["brunch"] },
];

const WORDS: [MomentIcon, RegExp][] = [
  ["petanque", /p[ée]tanque/i],
  ["rings", /c[ée]r[ée]mon(ie|y)|[ée]glise|mairie|church|vows/i],
  ["brunch", /brunch|volley|piscine|\bpool\b/i],
  ["dinner", /d[îi]nn?er|repas|banquet/i],
  ["party", /f[êe]te|soir[ée]e dansante|\bbal\b|\bparty\b|dancing/i],
];

/** A moment's kind: the picture the couple chose, else its title. Nothing is
 *  guessed beyond that: an arrival or a cocktail has no scene on this road. */
function kindOf(m: GuestPageMoment, title: string): MomentIcon | null {
  if (isMomentIcon(m.icon)) return m.icon;
  return WORDS.find(([, re]) => re.test(title))?.[0] ?? null;
}

/** "Samedi 12 juin" / "Saturday 12 June": the weekday first, then the date, as
 *  the road writes them on two lines. */
const dayName = (day: string, locale: Locale) => {
  const tag = locale === "fr" ? "fr-FR" : "en-GB";
  const text = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  return firstOfMonth(text.charAt(0).toUpperCase() + text.slice(1).replace(",", ""), locale);
};

/** "La fête" after "Dîner": "Dîner et fête". */
const joined = (first: string, second: string, locale: Locale) => {
  const bare = second.replace(locale === "fr" ? /^(la |le |les |l['’])/i : /^the /i, "");
  return `${first} ${locale === "fr" ? "et" : "and"} ${bare.charAt(0).toLowerCase()}${bare.slice(1)}`;
};

/** The road shows no hour (Margot's choice): they only set the order here. */
function stops(moments: readonly GuestPageMoment[], locale: Locale): ProvenceStop[] {
  const known = moments
    // A moment named in the other language only is still the couple's own word
    // for what happens then: better than a scene without a name.
    .map((m) => ({ m, title: coupleText(m.title, locale)?.trim() ?? "" }))
    .filter(({ title }) => title)
    .map((x) => ({ ...x, kind: kindOf(x.m, x.title) }))
    .sort((a, b) => a.m.day.localeCompare(b.m.day) || (a.m.starts_at ?? "99").localeCompare(b.m.starts_at ?? "99"));

  let day = "";
  const drawn = SCENES.map(({ scene, kinds }) => {
    // The road only goes forward: a moment of an earlier day has no place on it.
    const here = known.filter((x) => x.kind && kinds.includes(x.kind) && x.m.day >= day);
    const first = kinds.map((k) => here.find((x) => x.kind === k)).find(Boolean);
    if (!first) return { scene, day: null as string | null };
    day = first.m.day;
    const second = here.find((x) => x.kind !== first.kind && x.m.day === day);
    return {
      scene,
      day,
      titre: second ? joined(first.title, second.title, locale) : first.title,
    };
  });
  if (!day) return [];
  // A scene with no moment goes by without a word, under the day around it.
  return drawn.map(({ scene, day: own, ...words }, i) => {
    const around = own ?? drawn.slice(0, i).reverse().find((d) => d.day)?.day ?? drawn.find((d) => d.day)!.day!;
    return { scene, jour: dayName(around, locale), ...words };
  });
}

/** What a clock reads in Paris, as an instant. */
function inParis(day: string, time: string): number {
  const guess = new Date(`${day}T${time}:00Z`).getTime();
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: FORM_TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
  const at = (type: string) => parts.find((p) => p.type === type)!.value;
  return guess - (new Date(`${at("year")}-${at("month")}-${at("day")}T${at("hour")}:${at("minute")}:00Z`).getTime() - guess);
}

/** The day, and the hour when it is set, the couple marry: their ceremony,
 *  else the only day there is. */
function ceremonyOf(moments: readonly GuestPageMoment[], wedding: WeddingPageData["wedding"], locale: Locale) {
  const found = moments
    .filter((m) => kindOf(m, coupleText(m.title, locale)?.trim() ?? "") === "rings")
    .sort((a, b) => a.day.localeCompare(b.day) || (a.starts_at ?? "99").localeCompare(b.starts_at ?? "99"))
    .at(-1);
  if (found) return { day: found.day, time: found.starts_at?.slice(0, 5) ?? null };
  return wedding.first_day && wedding.first_day === (wedding.last_day ?? wedding.first_day) ? { day: wedding.first_day, time: null } : null;
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const longDate = (day: string, locale: Locale, parts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) =>
  firstOfMonth(new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { ...parts, timeZone: "UTC" }).format(utc(day)), locale);

/** "Du 11 au 13 juin 2027" and "11, 12 et 13 juin 2027", as the drawing
 *  writes them, from the wedding's own days. */
function datesOf(first: string, last: string, locale: Locale): { card: string; road: string } {
  const fr = locale === "fr";
  if (first === last) return { card: `${fr ? "Le " : ""}${longDate(first, locale)}`, road: longDate(first, locale) };
  const sameYear = first.slice(0, 4) === last.slice(0, 4);
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  const start = longDate(first, locale, { day: "numeric", ...(sameMonth ? {} : { month: "long" }), ...(sameYear ? {} : { year: "numeric" }) });
  const card = fr ? `Du ${first.endsWith("-01") ? start.replace(/^1(?!er)/, "1er") : start} au ${longDate(last, locale)}` : `${start} to ${longDate(last, locale)}`;
  const nights = (utc(last).getTime() - utc(first).getTime()) / 864e5;
  if (!sameMonth || nights > 2) return { card, road: card };
  const days = Array.from({ length: nights }, (_, i) => Number(first.slice(8)) + i).map((d) => (fr && d === 1 ? "1er" : `${d}`));
  return { card, road: `${days.join(", ")} ${fr ? "et" : "and"} ${longDate(last, locale)}` };
}

/** Which drawn card a place of the couple's is, from the name guests read. */
const CARDS: [StayCard, RegExp][] = [
  ["venturi", /vent[uùú]ri/i],
  ["arc", /vall[ée]e de l['’ ]?arc/i],
  ["logement", /airbnb|g[îi]te/i],
  ["domaine", /^((au|le) domaine|at the estate)\b/i],
];

export function provenceContent({ wedding, guest_page, rsvp_form }: WeddingPageData, locale: Locale): ProvenceContent {
  const own = (value: StoredText | undefined) => written(value ?? null, locale);
  const page = guest_page?.page ?? null;
  const place = guestPlaceFields(wedding);
  const fields = fairePartFields(
    { partnerOne: wedding.partner_one, partnerTwo: wedding.partner_two, firstDay: wedding.first_day, lastDay: wedding.last_day, place },
    locale,
  );
  const copy = readFairePartCopy(wedding.faire_part_copy);
  // Only what they wrote: Union's default wording does not replace Margot's.
  const line = (slot: keyof typeof copy) => {
    const text = own(copy[slot]);
    return text ? renderTemplate(text, fields) || undefined : undefined;
  };

  // What guestPlaceFields leaves out of a card, the street and the postal
  // code, this screen shows when the couple shows it.
  const tier = wedding.address_visibility;
  const address = wedding.address;
  const code = (tier === "partial" || tier === "venue" || tier === "full") && address?.postal_code ? address.postal_code : "";
  const town = [code, place.city || place.area].filter(Boolean).join(" ");
  const street = tier === "full" ? address?.line?.trim() : "";

  const dormir: ProvenceContent["dormir"] = {};
  for (const stay of guest_page?.stays ?? []) {
    // The card is the same in every language, whichever its name is written in.
    const names = [textForLocale(stay.guest_name ?? null, "fr"), textForLocale(stay.guest_name ?? null, "en"), stay.name].filter(Boolean);
    const card = CARDS.find(([, re]) => names.some((n) => re.test(n.trim())))?.[0];
    const text = own(stay.guest_text);
    if (card && text) dormir[card] = text;
  }

  // A question with no answer in this language is no help to who reads it.
  const questions = (guest_page?.faq ?? []).flatMap(({ question, answer }) => {
    const [q, r] = [own(question), own(answer)];
    return q && r ? [{ q, r }] : [];
  });

  const mots: Record<string, string> = {};
  const words = page?.look_words ?? {};
  for (const word of lookWords("provence")) {
    const text = own(words[word.key]);
    if (text) mots[word.fr.replace(/\n/g, "<br>")] = text;
  }
  const [one, two] = [wedding.partner_one?.trim(), wedding.partner_two?.trim()];
  if (one && two) {
    mots["Margot et Arthur"] = locale === "fr" ? `${one} et ${two}` : `${one} & ${two}`;
    mots["À Margot &amp; Arthur"] = `${locale === "fr" ? "À" : "To"} ${one} & ${two}`;
  }
  if (wedding.first_day) {
    const dates = datesOf(wedding.first_day, wedding.last_day ?? wedding.first_day, locale);
    mots["Du 11 au 13 juin 2027"] = dates.card;
    mots["11, 12 et 13 juin 2027"] = dates.road;
  }
  // The drawing's last question gives the day replies close: the form's own.
  const closes = closingDate(rsvp_form?.closes_at);
  mots["Oui, jusqu’au 12 mai 2027."] =
    locale === "fr" ? (closes ? `Oui, jusqu’au ${longDate(closes, locale)}.` : "Oui, à tout moment.") : closes ? `Yes, until ${longDate(closes, locale)}.` : "Yes, at any time.";
  const ceremony = ceremonyOf(guest_page?.moments ?? [], wedding, locale);
  if (ceremony) mots["12 juin 2027"] = longDate(ceremony.day, locale);

  return {
    carte: { celebration: line("front_intro"), dates: line("front_dates"), place: line("moments"), mot: line("hope") },
    lieu: { nom: place.venue || undefined, adresse: [street, town].filter(Boolean).join(", "), intro: own(page?.venue_intro), montre: tier },
    moments: stops(guest_page?.moments ?? [], locale),
    trajets: { auto: own(page?.travel_car), train: own(page?.travel_train), avion: own(page?.travel_plane) },
    dormir,
    tenue: { code: own(page?.dress_code), note: own(page?.dress_note), couleurs: (page?.palette ?? []).map((s) => ({ c: s.color, n: own(s.name) })) },
    faq: resolveGuestModules(wedding.guest_modules).faq ? questions : null,
    reponse: {
      titre: own(rsvp_form?.title),
      phrase: own(rsvp_form?.subtitle),
      oui: own(rsvp_form?.label_attending),
      peut: own(rsvp_form?.label_maybe),
      non: own(rsvp_form?.label_declined),
    },
    // With no hour, the one it was drawn with.
    ceremonie: ceremony ? inParis(ceremony.day, ceremony.time ?? "17:00") : undefined,
    mots,
  };
}
