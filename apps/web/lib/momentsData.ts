"use client";

/**
 * The timeline's moments, read and written under the organiser's own row level
 * access. The timeline (/plan/weekend) and the programme editor
 * (/guests/page-content) edit the same rows, so both go through here, and a
 * save writes only the columns that changed: one never undoes the other.
 */
import {
  compareMomentTimes,
  isDayPart,
  isMomentIcon,
  momentVisibility,
  toLocalizedText,
  type DayPart,
  type Json,
  type LocalizedText,
  type MomentIcon,
  type MomentVisibility,
  type StoredText,
} from "@union/shared";
import { getBrowserSupabase } from "./supabaseClient";

export type EditableMoment = {
  id: string;
  /** Guests see it, or organisers only. */
  visibility: MomentVisibility;
  /** "YYYY-MM-DD", or "" while a new moment has no day yet. */
  day: string;
  /** "HH:MM" or "" for no set hour. Not saved while `day_part` is set. */
  starts_at: string;
  /** Morning, afternoon or evening, in place of an exact hour. */
  day_part: DayPart | null;
  title: LocalizedText;
  place: LocalizedText;
  /** Read by guests when they see the moment. */
  note: LocalizedText;
  /** The drawing the medallion template shows; null lets it guess from the title. */
  icon: MomentIcon | null;

  // For the organisers: never sent to a guest, whatever the visibility.
  /** Minutes from `starts_at`. Not saved without an exact hour. */
  duration_minutes: number | null;
  team_note: string;
  responsible: string;
  /** A vendor of the budget. */
  supplier_id: string | null;
};

export type VendorName = { id: string; name: string };

export function newMoment(id: string, visibility: MomentVisibility, day = ""): EditableMoment {
  return {
    id, visibility, day, starts_at: "", day_part: null, title: {}, place: {}, note: {}, icon: null,
    duration_minutes: null, team_note: "", responsible: "", supplier_id: null,
  };
}

/** Whether a moment holds something only organisers read. */
export function hasOrganiserDetails(m: EditableMoment): boolean {
  return Boolean(m.duration_minutes || m.team_note.trim() || m.responsible.trim() || m.supplier_id);
}

export function sortMoments(moments: readonly EditableMoment[]): EditableMoment[] {
  return [...moments].sort((a, b) => a.day.localeCompare(b.day) || compareMomentTimes(a, b));
}

export async function fetchMoments(weddingId: string, sourceLocale: string): Promise<EditableMoment[]> {
  const { data, error } = await getBrowserSupabase()
    .from("guest_page_moments")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("day", { ascending: true })
    .order("starts_at", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  const text = (value: unknown) => toLocalizedText(value as StoredText, sourceLocale);
  return sortMoments(
    (data ?? []).map((m) => ({
      id: m.id,
      visibility: momentVisibility(m.visibility),
      day: m.day,
      starts_at: m.starts_at ? m.starts_at.slice(0, 5) : "",
      day_part: isDayPart(m.day_part) ? m.day_part : null,
      title: text(m.title),
      place: text(m.place),
      note: text(m.note),
      icon: isMomentIcon(m.icon) ? m.icon : null,
      duration_minutes: m.duration_minutes ?? null,
      team_note: m.team_note ?? "",
      responsible: m.responsible ?? "",
      supplier_id: m.supplier_id ?? null,
    })),
  );
}

export async function fetchVendorNames(weddingId: string): Promise<VendorName[]> {
  const { data, error } = await getBrowserSupabase()
    .from("budget_suppliers")
    .select("id,name")
    .eq("wedding_id", weddingId)
    .order("name");
  if (error) throw error;
  return data ?? [];
}

/** A moment as stored: blank texts and languages dropped, and an hour or a
 *  part of the day, never both. */
export function momentRow(weddingId: string, m: EditableMoment, sourceLocale: string) {
  const text = (value: LocalizedText) => {
    const out = toLocalizedText(value, sourceLocale);
    return (Object.keys(out).length ? out : null) as Json;
  };
  const starts_at = m.day_part ? null : m.starts_at || null;
  return {
    id: m.id,
    wedding_id: weddingId,
    visibility: m.visibility as string,
    day: m.day,
    starts_at,
    day_part: m.day_part,
    title: text(m.title),
    place: text(m.place),
    note: text(m.note),
    icon: m.icon,
    duration_minutes: starts_at ? m.duration_minutes : null,
    team_note: m.team_note.trim() || null,
    responsible: m.responsible.trim() || null,
    supplier_id: m.supplier_id,
  };
}

type MomentRow = ReturnType<typeof momentRow>;

/** The columns that differ between two versions of a moment. */
export function momentPatch(before: EditableMoment, after: EditableMoment, sourceLocale: string): Partial<MomentRow> {
  const was = momentRow("", before, sourceLocale);
  return Object.fromEntries(
    Object.entries(momentRow("", after, sourceLocale)).filter(
      ([column, value]) => JSON.stringify(value) !== JSON.stringify(was[column as keyof MomentRow]),
    ),
  );
}

/** Stores a moment: whole when it is new (`before` null), else only what
 *  changed. One deleted elsewhere in the meantime comes back as edited here. */
export async function saveMoment(
  weddingId: string,
  before: EditableMoment | null,
  after: EditableMoment,
  sourceLocale: string,
): Promise<void> {
  const table = () => getBrowserSupabase().from("guest_page_moments");
  if (before) {
    const patch = momentPatch(before, after, sourceLocale);
    if (!Object.keys(patch).length) return;
    const { data, error } = await table().update(patch).eq("id", after.id).select("id");
    if (error) throw error;
    if (data?.length) return;
  }
  // The id is made in the browser: sent twice, it is still one moment.
  const { error } = await table().upsert(momentRow(weddingId, after, sourceLocale));
  if (error) throw error;
}

export async function deleteMoments(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  const { error } = await getBrowserSupabase().from("guest_page_moments").delete().in("id", [...ids]);
  if (error) throw error;
}
