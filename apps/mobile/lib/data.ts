import { supabase } from "./supabase";
import type { Guest, Rsvp, Wedding, WeddingColumns } from "@union/shared";

/** A wedding with its dates, computed from the programme by the database. */
const WEDDING_SELECT = "*, first_day, last_day";

/** A guest row joined with its (optional) rsvp. */
export type GuestWithRsvp = Guest & { rsvps: Rsvp | null };

export async function fetchWedding(ownerId: string): Promise<Wedding | null> {
  const { data: owned, error: ownedError } = await supabase
    .from("weddings")
    .select(WEDDING_SELECT)
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle()
    .overrideTypes<Wedding | null, { merge: false }>();
  if (ownedError) throw ownedError;
  if (owned) return owned;

  // RLS exposes shared weddings to active/invited collaborators.
  const { data: shared, error: sharedError } = await supabase
    .from("weddings")
    .select(WEDDING_SELECT)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle()
    .overrideTypes<Wedding | null, { merge: false }>();
  if (sharedError) throw sharedError;
  return shared;
}

/** The wedding's first moment, from the date given at onboarding: the
 *  programme is where the wedding's dates live (as on the web). */
export async function addFirstMoment(weddingId: string, day: string, title: Record<string, string>): Promise<void> {
  const { error } = await supabase.from("guest_page_moments").insert({ wedding_id: weddingId, day, title });
  if (error) throw error;
}

export async function createWedding(
  input: Omit<
    WeddingColumns,
    | "id"
    | "created_at"
    | "join_code"
    | "guest_join_auth_mode"
    | "rsvp_form_questions"
    | "ceremony_rows"
    | "ceremony_chairs_per_side"
    | "ceremony_reserved_rows"
    | "allow_guests_add_partner"
    | "allow_guests_add_children"
    | "allow_rsvp_maybe"
    | "max_children_per_guest"
    | "guest_count_target"
    | "style_vibe"
    | "sms_sender"
    | "sms_template"
    | "sms_brevo_api_key"
    | "autonomy"
    | "address_line"
    | "address_postal_code"
    | "address_city"
    | "address_area"
    | "address_country"
    | "address_visibility"
    | "default_locale"
    | "guest_modules"
    | "faire_part_copy"
    | "owner_partner"
    | "partner_collaborator_id"
  > & {
    rsvp_form_questions?: Wedding["rsvp_form_questions"];
    ceremony_rows?: number;
    ceremony_reserved_rows?: number;
    allow_guests_add_partner?: boolean;
    allow_guests_add_children?: boolean;
    max_children_per_guest?: number | null;
    guest_count_target?: number | null;
    style_vibe?: string | null;
    sms_sender?: string | null;
    sms_template?: string | null;
    sms_brevo_api_key?: string | null;
    autonomy?: Wedding["autonomy"];
    address_line?: string | null;
    address_postal_code?: string | null;
    address_city?: string | null;
    address_area?: string | null;
    address_country?: string | null;
    address_visibility?: Wedding["address_visibility"];
    /** The language this couple's guest-facing content is written for. Left
     *  out, the column's own default ('en') applies. */
    default_locale?: Wedding["default_locale"];
  },
): Promise<Wedding> {
  const { data, error } = await supabase
    .from("weddings")
    .insert(input)
    .select(WEDDING_SELECT)
    .single()
    .overrideTypes<Wedding, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function updateWedding(
  id: string,
  patch: Partial<Omit<WeddingColumns, "id" | "owner_id" | "created_at">>,
): Promise<Wedding> {
  const { data, error } = await supabase
    .from("weddings")
    .update(patch)
    .eq("id", id)
    .select(WEDDING_SELECT)
    .single()
    .overrideTypes<Wedding, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function fetchGuests(weddingId: string): Promise<GuestWithRsvp[]> {
  const { data, error } = await supabase
    .from("guests")
    .select("*, rsvps(*)")
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  // supabase returns rsvps as an array for the embedded relation; flatten it.
  return (data ?? []).map((g) => ({
    ...g,
    rsvps: Array.isArray(g.rsvps) ? (g.rsvps[0] ?? null) : (g.rsvps ?? null),
  })) as GuestWithRsvp[];
}

export async function fetchGuest(id: string): Promise<GuestWithRsvp | null> {
  const { data, error } = await supabase
    .from("guests")
    .select("*, rsvps(*)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    ...data,
    rsvps: Array.isArray(data.rsvps)
      ? (data.rsvps[0] ?? null)
      : (data.rsvps ?? null),
  } as GuestWithRsvp;
}

export type NewGuest = {
  wedding_id: string;
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  age_years?: number | null;
  guest_group?: string | null;
};

export async function addGuest(input: NewGuest): Promise<Guest> {
  const { data, error } = await supabase
    .from("guests")
    .insert(input)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateGuest(
  id: string,
  patch: Partial<NewGuest>,
): Promise<Guest> {
  const { data, error } = await supabase
    .from("guests")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteGuest(id: string): Promise<void> {
  const { error } = await supabase.from("guests").delete().eq("id", id);
  if (error) throw error;
}
