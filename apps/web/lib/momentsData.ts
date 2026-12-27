/**
 * The timeline's moments, read and written under the organiser's own row level
 * access. The timeline (/plan/weekend) and the programme editor
 * (/guests/page-content) edit the same rows, so both go through here, and a
 * save writes only the columns that changed: one never undoes the other.
 * Reading and saving a moment also take another client, for an assistant
 * working on the server (lib/assistant); so no "use client" here.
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
  type StepLink,
  type StoredText,
  type UnionClient,
  type VendorContact,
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
  /** A big step of the event; null follows the default (see isStep). */
  is_step: boolean | null;
};

export type VendorName = { id: string; name: string };

export function newMoment(id: string, visibility: MomentVisibility, day = ""): EditableMoment {
  return {
    id, visibility, day, starts_at: "", day_part: null, title: {}, place: {}, note: {}, icon: null,
    duration_minutes: null, team_note: "", responsible: "", supplier_id: null, is_step: null,
  };
}

/** Whether a moment holds something only organisers read. */
export function hasOrganiserDetails(m: EditableMoment): boolean {
  return Boolean(m.duration_minutes || m.team_note.trim() || m.responsible.trim() || m.supplier_id);
}

export function sortMoments(moments: readonly EditableMoment[]): EditableMoment[] {
  return [...moments].sort((a, b) => a.day.localeCompare(b.day) || compareMomentTimes(a, b));
}

export async function fetchMoments(weddingId: string, sourceLocale: string, supabase: UnionClient = getBrowserSupabase()): Promise<EditableMoment[]> {
  const { data, error } = await supabase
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
      is_step: m.is_step ?? null,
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

/** Who to call at the budget's vendors, for the organisers' run sheet. */
export async function fetchVendorContacts(weddingId: string): Promise<VendorContact[]> {
  const { data, error } = await getBrowserSupabase()
    .from("budget_supplier_contacts")
    .select("id,supplier_id,name,role,phone,email")
    .eq("wedding_id", weddingId)
    .order("created_at");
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
    is_step: m.is_step,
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
  supabase: UnionClient = getBrowserSupabase(),
): Promise<void> {
  const table = () => supabase.from("guest_page_moments");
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

/** Which actions serve which steps. */
export async function fetchStepLinks(weddingId: string): Promise<StepLink[]> {
  const { data, error } = await getBrowserSupabase()
    .from("moment_steps")
    .select("moment_id,step_id,to_review")
    .eq("wedding_id", weddingId);
  if (error) throw error;
  return data ?? [];
}

/** Sets the steps an action serves, from the ones it had. A link that stays
 *  is not touched, so it keeps its "to review". */
export async function saveStepLinks(weddingId: string, momentId: string, before: readonly string[], after: readonly string[]): Promise<void> {
  const table = () => getBrowserSupabase().from("moment_steps");
  const removed = before.filter((id) => !after.includes(id));
  if (removed.length) {
    const { error } = await table().delete().eq("moment_id", momentId).in("step_id", removed);
    if (error) throw error;
  }
  const added = after.filter((id) => !before.includes(id));
  if (added.length) {
    const { error } = await table().upsert(
      added.map((step_id) => ({ moment_id: momentId, step_id, wedding_id: weddingId })),
      { onConflict: "moment_id,step_id" },
    );
    if (error) throw error;
  }
}

/** Unlinks every action from a moment that is no longer a step. */
export async function clearStep(stepId: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("moment_steps").delete().eq("step_id", stepId);
  if (error) throw error;
}

/** The action still fits, though a step it serves moved. */
export async function markReviewed(momentId: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("moment_steps").update({ to_review: false }).eq("moment_id", momentId);
  if (error) throw error;
}
