/**
 * The couple's own content for the guest page (migration
 * 20261103120000_guest_page_content): their word, how to get there, the
 * programme, the dress code and their questions. Guests read it through
 * `get_guest_page`; the organiser writes it table by table.
 *
 * What the app already knows (names, date, venue, address, RSVP deadline,
 * stays, carpooling) is never part of this content: it is read from where it
 * lives, so it is typed once and never goes stale.
 *
 * Kept free of anything web-specific so the native app can reuse it.
 */
import { isTextEmpty, textForLocale } from "./localized";
import type { LocalizedText, StoredText } from "./localized";
import { readLookCopy, type LookCopy } from "./lookWords";

/** The page texts. Every field is couple-written, localized text. */
export type GuestPageTexts = {
  /** Le mot. Paragraphs are separated by a blank line. */
  welcome: StoredText;
  travel_train: StoredText;
  travel_plane: StoredText;
  travel_car: StoredText;
  /** The server withholds it until the household says yes, except on the carton look. */
  shuttle: StoredText;
  dress_code: StoredText;
  dress_text: StoredText;
  dress_note: StoredText;
  palette: GuestPageSwatch[];
  /** Which design guests open (migration 20261210120000_guest_page_template).
   *  Optional so content built by hand (the demo, the editor) may leave the
   *  medallion fields out; `parseGuestPage` always fills them. */
  template?: GuestPageTemplate;
  /** One line under the venue's name (medallion design). */
  venue_intro?: StoredText;
  /** Up to three short facts about the venue. */
  venue_facts?: GuestPageItem[];
  /** Up to three outfit ideas ("Pour elles", "Pour eux"). */
  dress_looks?: GuestPageItem[];
  /** "A few more ideas", folded under the outfits. */
  dress_more?: StoredText;
  /** A line above the places to stay. */
  stays_intro?: StoredText;
  /** Euros per person per night, over the places marked `averaged`. */
  stays_average?: number | null;
  /** Paths in the private guest-page-photos bucket. Never shown as is: the
   *  server signs them into `GuestPageContent.photos`. */
  cover_photo?: string | null;
  venue_photo?: string | null;
  /** The look's own sentences the couple rewrote, for the look guests open
   *  (`readLookCopy`). */
  look_words?: LookCopy;
};

/** A titled line of the couple's: a venue fact, an outfit idea. */
export type GuestPageItem = { title: StoredText; text: StoredText };

/** The designs a wedding page can open in. The library grows here. */
export const GUEST_PAGE_TEMPLATES = ["classic", "medallion", "carton"] as const;
/** Pages drawn for one wedding, with its own words and faces. Known to the app
 *  and offered to the wedding each was made for (guest_pages.bespoke_template),
 *  never to others. */
export const BESPOKE_PAGE_TEMPLATES = ["provence"] as const;
export type GuestPageTemplate = (typeof GUEST_PAGE_TEMPLATES)[number] | (typeof BESPOKE_PAGE_TEMPLATES)[number];

export function isBespokeTemplate(template: GuestPageTemplate): boolean {
  return (BESPOKE_PAGE_TEMPLATES as readonly string[]).includes(template);
}

export function isGuestPageTemplate(value: unknown): value is GuestPageTemplate {
  return typeof value === "string" && ([...GUEST_PAGE_TEMPLATES, ...BESPOKE_PAGE_TEMPLATES] as readonly string[]).includes(value);
}

/**
 * The papers the classic design can be printed on, on trial: the fine grain
 * guests see today, cotton board (a felted, top-lit relief) over the whole
 * page, and cotton cards (the fine grain, with each section of the page a
 * deckled cotton card laid on it). Not saved: the organiser compares them with
 * `?paper=` on the preview until one is kept.
 */
export const GUEST_PAPERS = ["grain", "cotton", "cards"] as const;
export type GuestPaper = (typeof GUEST_PAPERS)[number];

/** The paper a link asks for (`?paper=`); the fine grain unless it names another paper on trial. */
export function guestPaper(value: unknown): GuestPaper {
  return typeof value === "string" && (GUEST_PAPERS as readonly string[]).includes(value) ? (value as GuestPaper) : "grain";
}

/** The line drawings a moment can carry in the medallion design. */
export const MOMENT_ICONS = ["petanque", "sunrise", "rings", "cocktail", "dinner", "gift", "party", "brunch"] as const;
export type MomentIcon = (typeof MOMENT_ICONS)[number];

export function isMomentIcon(value: unknown): value is MomentIcon {
  return typeof value === "string" && (MOMENT_ICONS as readonly string[]).includes(value);
}

/** The part of the day a moment is set in, when the couple gives no exact hour.
 *  A moment may run over two in a row: a brunch, morning and afternoon. */
export const DAY_PARTS = ["morning", "morning_afternoon", "afternoon", "afternoon_evening", "evening"] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export function isDayPart(value: unknown): value is DayPart {
  return typeof value === "string" && (DAY_PARTS as readonly string[]).includes(value);
}

/** Where a part of the day falls among exact hours: at its start. The same
 *  hours order the moments in get_guest_page. */
const DAY_PART_START: Record<DayPart, string> = {
  morning: "06:00",
  morning_afternoon: "06:00",
  afternoon: "12:00",
  afternoon_evening: "12:00",
  evening: "18:00",
};

type MomentTime = { starts_at: string | null; day_part?: DayPart | null };

/** Order within a day: no time given first, then by hour, a part of the day
 *  counting as its start. */
export function compareMomentTimes(a: MomentTime, b: MomentTime): number {
  const key = (m: MomentTime) => (m.day_part ? DAY_PART_START[m.day_part] : (m.starts_at ?? ""));
  return key(a).localeCompare(key(b));
}

export type GuestPageSwatch = { color: string; name?: LocalizedText };

export type GuestPageMoment = {
  id: string;
  /** The moment's date, "YYYY-MM-DD". The programme's days are the wedding's dates. */
  day: string;
  /** "HH:MM", or null for a moment with no set hour. */
  starts_at: string | null;
  /** Morning, afternoon or evening, in place of an exact hour. */
  day_part?: DayPart | null;
  title: StoredText;
  place: StoredText;
  note: StoredText;
  /** The couple's pick of drawing; null lets the page guess from the title. */
  icon?: MomentIcon | null;
};

export type GuestPageQuestion = { id: string; question: StoredText; answer: StoredText };

/** A stay as guests see it: the couple's bookkeeping (note, status, rooms)
 *  never leaves the server. */
export type GuestPageStay = {
  id: string;
  name: string;
  price_note: string | null;
  /** The couple's words for guests, per language; see `stayWords`. */
  guest_name?: StoredText;
  guest_text?: StoredText;
  /** Euros per person per night, when the couple shows it. 0 is free. */
  price?: number;
  /** Counted in the page's `stays_average`; its own price stays on the server. */
  averaged?: boolean;
};

/** What guests see of a place's price. */
export const STAY_PRICE_VISIBILITIES = ["hidden", "average", "shown"] as const;
export type StayPriceVisibility = (typeof STAY_PRICE_VISIBILITIES)[number];

/** What a guest reads about a place: the couple's words in the guest's
 *  language, else the name and price line typed in Stays. */
export function stayWords(stay: GuestPageStay, locale: string): { name: string; text: string } {
  return {
    name: textForLocale(stay.guest_name ?? null, locale).trim() || stay.name,
    text: textForLocale(stay.guest_text ?? null, locale).trim() || (stay.price_note ?? ""),
  };
}

export type GuestPageContent = {
  page: GuestPageTexts | null;
  moments: GuestPageMoment[];
  faq: GuestPageQuestion[];
  stays: GuestPageStay[];
  /** Short-lived URLs of the couple's photos, signed after the invitation
   *  link was checked. Absent or null: the design shows its own artwork. */
  photos?: GuestPagePhotos;
};

export type GuestPagePhotos = { cover: string | null; venue: string | null };

/** At most this many swatches in a palette, as the database allows. */
export const PALETTE_MAX = 10;

export const EMPTY_GUEST_PAGE: GuestPageContent = { page: null, moments: [], faq: [], stays: [] };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const text = (v: unknown): StoredText =>
  typeof v === "string" || isObject(v) ? (v as StoredText) : null;

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** At most this many venue facts or outfit ideas, as the database allows. */
export const ITEMS_MAX = 3;

function parseItems(raw: unknown): GuestPageItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isObject)
    .map((i) => ({ title: text(i.title), text: text(i.text) }))
    .filter((i) => !isTextEmpty(i.title))
    .slice(0, ITEMS_MAX);
}

/** Same shape the database checks: "<wedding>/<uuid>.<ext>". */
const PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const photoPath = (v: unknown): string | null => (typeof v === "string" && PHOTO_PATH.test(v) ? v : null);

/** Which design a guest opens: the couple's pick, classic when there is none. */
export function guestPageTemplate(content: Pick<GuestPageContent, "page"> | null | undefined): GuestPageTemplate {
  const t = content?.page?.template;
  return isGuestPageTemplate(t) ? t : "classic";
}

function parseSwatches(raw: unknown): GuestPageSwatch[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => isObject(s) && typeof s.color === "string" && HEX.test(s.color))
    .slice(0, PALETTE_MAX)
    .map((s) => (isObject(s.name) ? { color: s.color as string, name: s.name as LocalizedText } : { color: s.color as string }));
}

/**
 * Reads what `get_guest_page` returned, tolerating anything missing or
 * malformed: a broken row must never blank out the rest of the invitation.
 */
export function parseGuestPage(raw: unknown): GuestPageContent {
  if (!isObject(raw)) return EMPTY_GUEST_PAGE;
  const p = isObject(raw.page) ? raw.page : null;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObject) : []);
  return {
    page: p
      ? {
          welcome: text(p.welcome),
          travel_train: text(p.travel_train),
          travel_plane: text(p.travel_plane),
          travel_car: text(p.travel_car),
          shuttle: text(p.shuttle),
          dress_code: text(p.dress_code),
          dress_text: text(p.dress_text),
          dress_note: text(p.dress_note),
          palette: parseSwatches(p.palette),
          template: isGuestPageTemplate(p.template) ? p.template : "classic",
          venue_intro: text(p.venue_intro),
          venue_facts: parseItems(p.venue_facts),
          dress_looks: parseItems(p.dress_looks),
          dress_more: text(p.dress_more),
          stays_intro: text(p.stays_intro),
          stays_average: typeof p.stays_average === "number" ? p.stays_average : null,
          cover_photo: photoPath(p.cover_photo),
          venue_photo: photoPath(p.venue_photo),
          look_words: readLookCopy(isGuestPageTemplate(p.template) ? p.template : "classic", p.look_words),
        }
      : null,
    moments: list(raw.moments)
      .filter((m) => typeof m.id === "string" && typeof m.day === "string" && ISO_DAY.test(m.day))
      .map((m) => ({
        id: m.id as string,
        day: m.day as string,
        starts_at: typeof m.starts_at === "string" ? m.starts_at : null,
        day_part: isDayPart(m.day_part) ? m.day_part : null,
        title: text(m.title),
        place: text(m.place),
        note: text(m.note),
        icon: isMomentIcon(m.icon) ? m.icon : null,
      })),
    faq: list(raw.faq)
      .filter((f) => typeof f.id === "string")
      .map((f) => ({ id: f.id as string, question: text(f.question), answer: text(f.answer) })),
    stays: list(raw.stays)
      .filter((s) => typeof s.id === "string" && typeof s.name === "string")
      .map((s) => ({
        id: s.id as string,
        name: s.name as string,
        price_note: typeof s.price_note === "string" && s.price_note.trim() ? s.price_note : null,
        ...(isObject(s.guest_name) ? { guest_name: s.guest_name as LocalizedText } : {}),
        ...(typeof s.price === "number" ? { price: s.price } : {}),
        ...(s.averaged === true ? { averaged: true } : {}),
        ...(isObject(s.guest_text) ? { guest_text: s.guest_text as LocalizedText } : {}),
      })),
  };
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type MomentDay<M extends { day: string }> = {
  /** "YYYY-MM-DD". */
  date: string;
  moments: M[];
};

/**
 * Moments grouped by day, days in order and, within a day, moments with no
 * set hour first then by time (compareMomentTimes). The order guests read and the organiser edits.
 */
export function groupMomentsByDay<M extends { day: string } & MomentTime>(
  moments: readonly M[],
): MomentDay<M>[] {
  const byDay = new Map<string, M[]>();
  for (const m of moments) {
    const list = byDay.get(m.day) ?? [];
    list.push(m);
    byDay.set(m.day, list);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      date,
      moments: [...list].sort(compareMomentTimes),
    }));
}

/** Splits Le mot into paragraphs on blank lines. */
export function paragraphs(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * A suggested answer to "are children invited?", from the wedding's own
 * guest permissions, in French and English. The French speaks to the guest
 * as "tu", like the rest of the guest side. The organiser can reword it; it
 * only saves them typing what the app already knows.
 */
export function suggestedChildrenAnswer(wedding: {
  allow_guests_add_children: boolean;
  max_children_per_guest: number | null;
}): LocalizedText {
  if (!wedding.allow_guests_add_children) {
    return {
      fr: "Les enfants attendus sont ceux nommés sur ton invitation.",
      en: "The children we are expecting are the ones named on your invitation.",
    };
  }
  const max = wedding.max_children_per_guest;
  if (max && max > 0) {
    return {
      fr: `Oui, avec joie. Tu peux ajouter jusqu’à ${max} enfant${max > 1 ? "s" : ""} en répondant.`,
      en: `Yes, gladly. You can add up to ${max} ${max > 1 ? "children" : "child"} when you reply.`,
    };
  }
  return {
    fr: "Oui, avec joie. Tu peux les ajouter en répondant.",
    en: "Yes, gladly. You can add them when you reply.",
  };
}

/** A suggested answer to "who do I contact?", from a co-organiser's profile. */
export function suggestedContactAnswer(profile: { full_name: string | null; phone: string | null }): LocalizedText | null {
  const name = profile.full_name?.trim();
  const phone = profile.phone?.trim();
  if (!name && !phone) return null;
  const who = [name, phone].filter(Boolean).join(" · ");
  return { fr: who, en: who };
}

/** What a page part needs to know whether it has anything to show. Shaped
 *  loosely so both the guest's content and the organiser's editable copy fit. */
export type PartContentInput = {
  page: {
    welcome?: StoredText;
    travel_train?: StoredText;
    travel_plane?: StoredText;
    travel_car?: StoredText;
    shuttle?: StoredText;
    dress_code?: StoredText;
    dress_text?: StoredText;
    dress_note?: StoredText;
    palette?: readonly unknown[];
    dress_more?: StoredText;
    dress_looks?: readonly unknown[];
    template?: string;
  } | null;
  moments: readonly unknown[];
  faq: readonly unknown[];
  stays?: readonly unknown[];
  /** From the wedding settings, as the guest is allowed to see them. */
  venueName?: string | null;
  address?: string | null;
};

const someText = (...values: StoredText[]) => values.some((v) => !isTextEmpty(v));

/**
 * Whether a part of the wedding page has something to show. A part that is
 * on but empty is left out of the guest's page (no empty title), and the
 * organiser sees it as "empty". Carpooling has no content of its own to
 * check, so it always counts as having some.
 */
export function partHasContent(
  part: "word" | "weekend" | "venue" | "travel" | "dress" | "faq",
  input: PartContentInput,
): boolean {
  const p = input.page;
  switch (part) {
    case "word":
      return someText(p?.welcome);
    case "weekend":
      return input.moments.length > 0;
    case "venue":
      return (
        Boolean(input.venueName?.trim() || input.address?.trim()) ||
        someText(p?.travel_train, p?.travel_plane, p?.travel_car, p?.shuttle) ||
        (input.stays?.length ?? 0) > 0
      );
    case "travel":
      return true;
    case "dress":
      return (
        someText(p?.dress_code, p?.dress_text, p?.dress_note) ||
        (p?.palette?.length ?? 0) > 0 ||
        // Looks and more ideas are drawn by the medallion and carton templates.
        ((p?.template === "medallion" || p?.template === "carton") && ((p?.dress_looks?.length ?? 0) > 0 || someText(p?.dress_more)))
      );
    case "faq":
      return input.faq.length > 0;
  }
}
