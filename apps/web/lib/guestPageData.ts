"use client";

/**
 * The organiser's side of the guest page content: read and save the three
 * tables (guest_pages, guest_page_moments, guest_page_faq) under the
 * organiser's own row level access. Guests never come through here: they read
 * `get_guest_page` with their link.
 */
import {
  ITEMS_MAX,
  isGuestPageTemplate,
  compareMomentTimes,
  isDayPart,
  isMomentIcon,
  STAY_PRICE_VISIBILITIES,
  toLocalizedText,
  type GuestPageTemplate,
  type LocalizedText,
  type DayPart,
  type MomentIcon,
  type StayPriceVisibility,
  type StoredText,
} from "@union/shared";
import type { Json } from "@union/shared";
import { parsePrice } from "./stayPrice";
import { getBrowserSupabase } from "./supabaseClient";

export type PageTextKey =
  | "welcome"
  | "travel_train"
  | "travel_plane"
  | "travel_car"
  | "shuttle"
  | "dress_code"
  | "dress_text"
  | "dress_note"
  | "venue_intro"
  | "stays_intro"
  | "dress_more";

export const PAGE_TEXT_KEYS: readonly PageTextKey[] = [
  "welcome",
  "travel_train",
  "travel_plane",
  "travel_car",
  "shuttle",
  "dress_code",
  "dress_text",
  "dress_note",
  "venue_intro",
  "stays_intro",
  "dress_more",
];

/** A titled line: a fact about the venue, a look to wear. */
export type EditableItem = { title: LocalizedText; text: LocalizedText };

/** The two photos the medallion template shows, as storage paths. */
export type PhotoKey = "cover_photo" | "venue_photo";

export type EditableSwatch = { color: string; name: LocalizedText };

export type EditablePage = Record<PageTextKey, LocalizedText> & {
  palette: EditableSwatch[];
  venue_facts: EditableItem[];
  dress_looks: EditableItem[];
  template: GuestPageTemplate;
} & Record<PhotoKey, string | null>;

export type EditableMoment = {
  id: string;
  /** "YYYY-MM-DD", or "" while a new moment has no day yet. */
  day: string;
  /** "HH:MM" or "" for no set hour. Not saved while `day_part` is set. */
  starts_at: string;
  /** Morning, afternoon or evening, in place of an exact hour. */
  day_part: DayPart | null;
  title: LocalizedText;
  place: LocalizedText;
  note: LocalizedText;
  /** The drawing the medallion template shows; null lets it guess from the title. */
  icon: MomentIcon | null;
};

export type EditableQuestion = { id: string; question: LocalizedText; answer: LocalizedText };

export type EditableGuestPage = {
  page: EditablePage;
  moments: EditableMoment[];
  faq: EditableQuestion[];
};

const asText = (value: unknown, sourceLocale: string): LocalizedText =>
  toLocalizedText(value as StoredText, sourceLocale);

/** Drops blank locales and trims, so what's saved is what guests read. */
const clean = (value: LocalizedText, sourceLocale: string): LocalizedText | null => {
  const out = toLocalizedText(value, sourceLocale);
  return Object.keys(out).length ? out : null;
};

export function emptyPage(): EditablePage {
  return {
    welcome: {},
    travel_train: {},
    travel_plane: {},
    travel_car: {},
    shuttle: {},
    dress_code: {},
    dress_text: {},
    dress_note: {},
    venue_intro: {},
    stays_intro: {},
    dress_more: {},
    palette: [],
    venue_facts: [],
    dress_looks: [],
    template: "classic",
    cover_photo: null,
    venue_photo: null,
  };
}

const asItems = (value: unknown, sourceLocale: string): EditableItem[] =>
  Array.isArray(value)
    ? (value as Array<{ title?: unknown; text?: unknown }>)
        .filter((i) => i && typeof i === "object")
        .slice(0, ITEMS_MAX)
        .map((i) => ({ title: asText(i.title, sourceLocale), text: asText(i.text, sourceLocale) }))
    : [];

/** Items as stored: a title is required, so an item without one is dropped. */
export function cleanItems(items: EditableItem[], sourceLocale: string): Json {
  return items
    .map((i) => ({ title: clean(i.title, sourceLocale), text: clean(i.text, sourceLocale) }))
    .filter((i) => i.title)
    .slice(0, ITEMS_MAX)
    .map((i) => (i.text ? { title: i.title, text: i.text } : { title: i.title })) as Json;
}

export async function fetchEditableGuestPage(
  weddingId: string,
  sourceLocale: string,
): Promise<EditableGuestPage> {
  const supabase = getBrowserSupabase();
  const [pageRes, momentsRes, faqRes] = await Promise.all([
    supabase.from("guest_pages").select("*").eq("wedding_id", weddingId).maybeSingle(),
    supabase
      .from("guest_page_moments")
      .select("*")
      .eq("wedding_id", weddingId)
      .order("day", { ascending: true })
      .order("starts_at", { ascending: true, nullsFirst: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("guest_page_faq")
      .select("*")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  if (pageRes.error) throw pageRes.error;
  if (momentsRes.error) throw momentsRes.error;
  if (faqRes.error) throw faqRes.error;

  const row = pageRes.data;
  const page = emptyPage();
  if (row) {
    for (const key of PAGE_TEXT_KEYS) page[key] = asText(row[key], sourceLocale);
    page.palette = Array.isArray(row.palette)
      ? (row.palette as Array<{ color?: unknown; name?: unknown }>)
          .filter((s) => typeof s?.color === "string")
          .map((s) => ({ color: s.color as string, name: asText(s.name, sourceLocale) }))
      : [];
    page.venue_facts = asItems(row.venue_facts, sourceLocale);
    page.dress_looks = asItems(row.dress_looks, sourceLocale);
    page.template = isGuestPageTemplate(row.template) ? row.template : "classic";
    page.cover_photo = row.cover_photo ?? null;
    page.venue_photo = row.venue_photo ?? null;
  }

  return {
    page,
    moments: (momentsRes.data ?? []).map((m) => ({
      id: m.id,
      day: m.day,
      starts_at: m.starts_at ? m.starts_at.slice(0, 5) : "",
      day_part: isDayPart(m.day_part) ? m.day_part : null,
      title: asText(m.title, sourceLocale),
      place: asText(m.place, sourceLocale),
      note: asText(m.note, sourceLocale),
      icon: isMomentIcon(m.icon) ? m.icon : null,
    })).sort((a, b) => a.day.localeCompare(b.day) || compareMomentTimes(a, b)),
    faq: (faqRes.data ?? []).map((f) => ({
      id: f.id,
      question: asText(f.question, sourceLocale),
      answer: asText(f.answer, sourceLocale),
    })),
  };
}

/** Saves the page texts and palette (one row per wedding). Only the fields
 *  passed are written, so each editor saves its own part. */
export async function savePageFields(
  weddingId: string,
  fields: Partial<EditablePage>,
  sourceLocale: string,
): Promise<void> {
  const supabase = getBrowserSupabase();
  const patch: Record<string, Json> = {};
  for (const key of PAGE_TEXT_KEYS) {
    if (key in fields) patch[key] = clean(fields[key] as LocalizedText, sourceLocale) as Json;
  }
  if (fields.palette) {
    patch.palette = fields.palette.map((s) => {
      const name = clean(s.name, sourceLocale);
      return name ? { color: s.color, name } : { color: s.color };
    }) as Json;
  }
  if (fields.venue_facts) patch.venue_facts = cleanItems(fields.venue_facts, sourceLocale);
  if (fields.dress_looks) patch.dress_looks = cleanItems(fields.dress_looks, sourceLocale);
  if (fields.template) patch.template = fields.template;
  if ("cover_photo" in fields) patch.cover_photo = fields.cover_photo ?? null;
  if ("venue_photo" in fields) patch.venue_photo = fields.venue_photo ?? null;
  const { error } = await supabase
    .from("guest_pages")
    .upsert({ wedding_id: weddingId, ...patch, updated_at: new Date().toISOString() }, { onConflict: "wedding_id" });
  if (error) throw error;
}

/** What guests read about one place to stay, per language. */
export type EditableStay = {
  id: string;
  name: string;
  guest_name: LocalizedText;
  guest_text: LocalizedText;
  /** As typed: see `parsePrice`. */
  price: string;
  priceSeen: StayPriceVisibility;
};

export function editableStay(
  row: {
    id: string;
    name: string;
    guest_name?: unknown;
    guest_text?: unknown;
    guest_price?: number | null;
    guest_price_visibility?: string;
  },
  sourceLocale: string,
): EditableStay {
  return {
    id: row.id,
    name: row.name,
    guest_name: asText(row.guest_name, sourceLocale),
    guest_text: asText(row.guest_text, sourceLocale),
    price: row.guest_price == null ? "" : String(row.guest_price),
    priceSeen: STAY_PRICE_VISIBILITIES.find((v) => v === row.guest_price_visibility) ?? "hidden",
  };
}

/** Saves the line above the places to stay, then each place's words and price. The rest
 *  of a place (rooms, price line, note) is Stays' own and is never written here. */
export async function saveStaysTexts(
  weddingId: string,
  intro: LocalizedText,
  stays: EditableStay[],
  sourceLocale: string,
): Promise<void> {
  if (stays.some((s) => parsePrice(s.price) === undefined)) throw new Error("not a price");
  await savePageFields(weddingId, { stays_intro: intro }, sourceLocale);
  for (const s of stays) {
    const { error } = await getBrowserSupabase()
      .from("room_blocks")
      .update({
        guest_name: clean(s.guest_name, sourceLocale) as Json,
        guest_text: clean(s.guest_text, sourceLocale) as Json,
        guest_price: parsePrice(s.price) ?? null,
        guest_price_visibility: s.priceSeen,
      })
      .eq("id", s.id);
    if (error) throw error;
  }
}

/** The wedding's first moment, written at onboarding from the date the couple
 *  gives: the programme is where the wedding's dates live. */
export async function addFirstMoment(weddingId: string, day: string, title: LocalizedText): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase
    .from("guest_page_moments")
    .insert({ wedding_id: weddingId, day, title: title as Json });
  if (error) throw error;
}

/** Replaces the programme with `moments`: removed ones are deleted, the rest
 *  written. */
export async function saveMoments(
  weddingId: string,
  moments: EditableMoment[],
  previousIds: readonly string[],
  sourceLocale: string,
): Promise<void> {
  const supabase = getBrowserSupabase();
  const keep = new Set(moments.map((m) => m.id));
  const removed = previousIds.filter((id) => !keep.has(id));
  if (removed.length) {
    const { error } = await supabase.from("guest_page_moments").delete().in("id", removed);
    if (error) throw error;
  }
  if (!moments.length) return;
  const { error } = await supabase.from("guest_page_moments").upsert(
    moments.map((m) => ({
      id: m.id,
      wedding_id: weddingId,
      day: m.day,
      starts_at: m.day_part ? null : m.starts_at || null,
      day_part: m.day_part,
      title: clean(m.title, sourceLocale) as Json,
      place: clean(m.place, sourceLocale) as Json,
      note: clean(m.note, sourceLocale) as Json,
      icon: m.icon,
    })),
  );
  if (error) throw error;
}

/** Replaces the questions with `faq`, in this order. */
export async function saveQuestions(
  weddingId: string,
  faq: EditableQuestion[],
  previousIds: readonly string[],
  sourceLocale: string,
): Promise<void> {
  const supabase = getBrowserSupabase();
  const keep = new Set(faq.map((q) => q.id));
  const removed = previousIds.filter((id) => !keep.has(id));
  if (removed.length) {
    const { error } = await supabase.from("guest_page_faq").delete().in("id", removed);
    if (error) throw error;
  }
  if (!faq.length) return;
  const { error } = await supabase.from("guest_page_faq").upsert(
    faq.map((q, i) => ({
      id: q.id,
      wedding_id: weddingId,
      question: clean(q.question, sourceLocale) as Json,
      answer: clean(q.answer, sourceLocale) as Json,
      sort_order: i,
    })),
  );
  if (error) throw error;
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** The bucket's own limit (20261210120000_guest_page_template). */
export const PHOTO_MAX_BYTES = 6 * 1024 * 1024;

/** Why a file cannot be a page photo, or null when it can. */
export function photoProblem(file: { type: string; size: number }): "type" | "size" | null {
  if (!PHOTO_TYPES[file.type]) return "type";
  if (file.size > PHOTO_MAX_BYTES) return "size";
  return null;
}

/** Uploads a page photo into the wedding's folder and returns its path, the
 *  one the page row stores (`<wedding_id>/<uuid>.<ext>`). */
export async function uploadGuestPhoto(weddingId: string, file: File, id: string): Promise<string> {
  const ext = PHOTO_TYPES[file.type];
  if (!ext || file.size > PHOTO_MAX_BYTES) throw new Error("photo not allowed");
  const path = `${weddingId}/${id}.${ext}`;
  const { error } = await getBrowserSupabase()
    .storage.from("guest-page-photos")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

/** A short-lived address to show a stored page photo to the organiser. */
export async function guestPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await getBrowserSupabase().storage.from("guest-page-photos").createSignedUrl(path, 3600);
  return error ? null : (data?.signedUrl ?? null);
}

/** Removes a photo the page no longer uses (best effort). */
export async function removeGuestPhoto(path: string): Promise<void> {
  await getBrowserSupabase().storage.from("guest-page-photos").remove([path]);
}
