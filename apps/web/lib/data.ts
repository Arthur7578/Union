"use client";

import { ensurePrimaryMembership } from "./primaryGroup";
import { getBrowserSupabase } from "./supabaseClient";
import {
  isTextEmpty,
  normalizeQuestions,
  type SeatCounts,
  type planChange,
  rollUpRsvps,
  toLocalizedText,
  rsvpAnswers,
} from "@union/shared";
import { DEFAULT_LOCALE } from "./i18n";
import { defaultPrimaryRsvpQuestions } from "./rsvpQuestions";
import type {
  ActivityLogEntry,
  Collaborator,
  CoupleStay,
  Form,
  FormGuestCopy,
  FormResponse,
  FormStatus,
  Guest,
  GuestGroup,
  GuestRelationship,
  GuestRelationshipKind,
  Profile,
  RoomBlock,
  Rsvp,
  RsvpBlockCopy,
  RsvpQuestion,
  RsvpStatus,
  Json,
  LocalizedText,
  SeatingTable,
  StayBed,
  StayRoom,
  StoredText,
  Wedding,
  WeddingColumns,
} from "@union/shared";

/** Lightweight group view attached to a guest row. */
export type GuestGroupRef = { id: string; name: string; color: string | null };

/**
 * A guest row joined with its (optional) rsvp AND the full set of groups it
 * belongs to. `guests.guest_group` (text) is kept as the *primary* group so
 * legacy screens keep rendering; `groups` is the multi-membership union
 * (primary + any additional memberships from guest_group_members).
 */
export type GuestWithRsvp = Guest & {
  rsvps: Rsvp | null;
  groups: GuestGroupRef[];
};

type GuestQueryRow = Guest & {
  rsvps: Rsvp | Rsvp[] | null;
  guest_group_members:
    | Array<{ guest_groups: GuestGroupRef | null } | null>
    | null;
};

type GroupMembershipWithCreatedAt = {
  guest_groups: { name: string; created_at: string } | null;
};

/** A wedding row with its dates, computed from the programme by the database
 *  (public.first_day / public.last_day). Every query that returns a Wedding
 *  selects this, so the dates are never missing. */
const WEDDING_SELECT = "*, first_day, last_day";

/** All weddings visible to the signed-in user. RLS returns weddings they own
 *  plus weddings where they are an active collaborator. */
export async function fetchWeddings(): Promise<Wedding[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("weddings")
    .select(WEDDING_SELECT)
    .order("created_at", { ascending: true })
    .overrideTypes<Wedding[], { merge: false }>();
  if (error) throw error;
  return data ?? [];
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
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("weddings")
    .insert(input)
    .select(WEDDING_SELECT)
    .single()
    .overrideTypes<Wedding, { merge: false }>();
  if (error) throw error;
  // Every wedding gets its RSVP form for free — it's the one wired to the
  // real guest RSVP flow, published with no schedule (always open).
  const { error: formError } = await supabase.from("forms").insert({
    wedding_id: data.id,
    kind: "rsvp",
    title: "RSVP",
    published: true,
    questions: defaultPrimaryRsvpQuestions(),
  });
  if (formError) throw formError;
  return data;
}

export async function updateWedding(
  id: string,
  patch: Partial<Omit<WeddingColumns, "id" | "owner_id" | "created_at">>,
): Promise<Wedding> {
  const supabase = getBrowserSupabase();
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

/** Puts the other partner's first name first, everywhere. What belongs to each
 *  partner (family ties, their chair, who owns the account) follows them. */
export async function swapPartners(
  weddingId: string,
): Promise<Pick<Wedding, "partner_one" | "partner_two" | "owner_partner">> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("swap_partners", { p_wedding_id: weddingId }).single();
  if (error) throw error;
  return data;
}

/** Corrects one partner's first name. Fails if the order was swapped since
 *  `wedding` was loaded, since the name would land on the other person. */
export async function updatePartnerName(
  wedding: Pick<Wedding, "id" | "owner_partner">,
  slot: "partner_one" | "partner_two",
  name: string,
): Promise<Wedding> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("weddings")
    .update(slot === "partner_one" ? { partner_one: name } : { partner_two: name })
    .eq("id", wedding.id)
    .eq("owner_partner", wedding.owner_partner)
    .select(WEDDING_SELECT)
    .single()
    .overrideTypes<Wedding, { merge: false }>();
  if (error) throw error;
  return data;
}

/** Whose family each tied guest is ('one', 'two'), one entry per guest. */
export async function fetchCoupleTies(weddingId: string): Promise<(string | null)[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guests")
    .select("couple_tie_to")
    .eq("wedding_id", weddingId)
    .in("couple_tie_to", ["one", "two"]);
  if (error) throw error;
  return data.map((g) => g.couple_tie_to);
}

/** Permanently deletes the wedding and everything under it (guests, RSVPs,
 *  seating, room blocks — all cascade via FK). Used by the "Delete wedding &
 *  data" account action; irreversible. */
export async function deleteWedding(id: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("weddings").delete().eq("id", id);
  if (error) throw error;
}

// ============================================================
// Profile (the signed-in person, not the wedding)
// ============================================================

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(
  id: string,
  patch: Partial<Omit<Profile, "id" | "created_at">>,
): Promise<Profile> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Union the primary text group with join-table memberships into one array. */
function unionGroups(
  primaryName: string | null | undefined,
  members: Array<{ guest_groups: GuestGroupRef | null } | null> | null | undefined,
  allGroups: GuestGroup[],
): GuestGroupRef[] {
  const byName = new Map<string, GuestGroupRef>();
  for (const m of members ?? []) {
    const gg = m?.guest_groups;
    if (gg?.id) byName.set(gg.name, gg);
  }
  if (primaryName && !byName.has(primaryName)) {
    const hit = allGroups.find((g) => g.name === primaryName);
    byName.set(primaryName, {
      id: hit?.id ?? primaryName,
      name: primaryName,
      color: hit?.color ?? null,
    });
  }
  return Array.from(byName.values());
}

export async function fetchGuests(weddingId: string): Promise<GuestWithRsvp[]> {
  const supabase = getBrowserSupabase();
  // Fetch guests + rsvps + memberships and groups in one round-trip.
  const [guestsRes, groupsRes] = await Promise.all([
    supabase
      .from("guests")
      .select(
        "*, rsvps(*), guest_group_members(guest_groups(id, name, color))",
      )
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: true }),
    supabase.from("guest_groups").select("*").eq("wedding_id", weddingId),
  ]);
  if (guestsRes.error) throw guestsRes.error;
  if (groupsRes.error) throw groupsRes.error;
  const allGroups = (groupsRes.data ?? []) as GuestGroup[];
  const guests = (guestsRes.data ?? []) as GuestQueryRow[];
  return guests.map<GuestWithRsvp>((g) => ({
    ...g,
    rsvps: Array.isArray(g.rsvps) ? (g.rsvps[0] ?? null) : (g.rsvps ?? null),
    groups: unionGroups(g.guest_group, g.guest_group_members, allGroups),
  }));
}

export async function fetchGuest(id: string): Promise<GuestWithRsvp | null> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guests")
    .select(
      "*, rsvps(*), guest_group_members(guest_groups(id, name, color))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const guest = data as GuestQueryRow;
  // Load parent wedding's groups so we can fill in colours for the primary.
  const { data: groups } = await supabase
    .from("guest_groups")
    .select("*")
    .eq("wedding_id", guest.wedding_id);
  return {
    ...guest,
    rsvps: Array.isArray(guest.rsvps)
      ? (guest.rsvps[0] ?? null)
      : (guest.rsvps ?? null),
    groups: unionGroups(
      guest.guest_group,
      guest.guest_group_members,
      (groups ?? []) as GuestGroup[],
    ),
  };
}

export type NewGuest = {
  wedding_id: string;
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  age_years?: number | null;
  can_add_partner?: boolean | null;
  can_add_kids?: boolean | null;
  added_by_guest_id?: string | null;
  guest_group?: string | null;
  role?: string | null;
  couple_tie?: string | null;
  couple_tie_to?: string | null;
  notes?: string | null;
  room_block_id?: string | null;
  own_lodging?: boolean;
  seating_table_id?: string | null;
  ceremony_row?: number | null;
  ceremony_side?: "left" | "right" | null;
  /** Language this guest reads, when the couple knows it. Null means "we
   *  don't know" — their portal then follows their browser. */
  locale?: "en" | "fr" | null;
};

export async function addGuest(input: NewGuest): Promise<Guest> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guests")
    .insert(input)
    .select("*")
    .single();
  if (error) throw error;
  await ensurePrimaryMembership(
    supabase,
    data.id,
    input.wedding_id,
    input.guest_group,
  );
  return data;
}

/** Signs out whoever secured this guest's invitation through the group link
 *  and removes an email the guest gave. An email the couple entered stays. */
export async function resetGuestAccess(guestId: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("reset_guest_access", {
    p_guest_id: guestId,
  });
  if (error) throw error;
  if ((data as { status?: string } | null)?.status !== "ok") {
    throw new Error("reset_guest_access refused");
  }
}

export async function updateGuest(
  id: string,
  patch: Partial<NewGuest>,
): Promise<Guest> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guests")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  // If the primary text col changed, mirror it into the join table so the
  // Groups screen keeps the guest listed under the new label.
  if (
    Object.prototype.hasOwnProperty.call(patch, "guest_group") &&
    patch.guest_group
  ) {
    await ensurePrimaryMembership(
      supabase,
      id,
      data.wedding_id,
      patch.guest_group,
    );
  }
  return data;
}

export async function deleteGuest(id: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("guests").delete().eq("id", id);
  if (error) throw error;
}

/** Owner-side upsert of an RSVP row (records a phone/paper reply from a guest). */
export async function upsertRsvp(input: {
  guest_id: string;
  status: RsvpStatus;
  dietary_notes?: string | null;
  message?: string | null;
}): Promise<Rsvp> {
  const supabase = getBrowserSupabase();
  const row = {
    guest_id: input.guest_id,
    status: input.status,
    dietary_notes: input.dietary_notes ?? null,
    message: input.message ?? null,
    responded_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("rsvps")
    .upsert(row, { onConflict: "guest_id" })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Clear a recorded RSVP so it goes back to "awaiting reply". */
export async function clearRsvp(guestId: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("rsvps").delete().eq("guest_id", guestId);
  if (error) throw error;
}

/** Bump `rsvp_reminder_sent_at` for a set of guests we just nudged. */
export async function markRemindersSent(guestIds: string[]): Promise<void> {
  if (guestIds.length === 0) return;
  const supabase = getBrowserSupabase();
  const { error } = await supabase
    .from("guests")
    .update({ rsvp_reminder_sent_at: new Date().toISOString() })
    .in("id", guestIds);
  if (error) throw error;
}

// ============================================================
// Guest groups (name + colour meta layered on top of the
// existing guests.guest_group text column).
// ============================================================

export async function fetchGuestGroups(weddingId: string): Promise<GuestGroup[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guest_groups")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addGuestGroup(input: {
  wedding_id: string;
  name: string;
  color?: string | null;
  sort_order?: number;
}): Promise<GuestGroup> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guest_groups")
    .insert({
      wedding_id: input.wedding_id,
      name: input.name.trim(),
      color: input.color ?? null,
      sort_order: input.sort_order ?? 0,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateGuestGroup(
  id: string,
  patch: { name?: string; color?: string | null; sort_order?: number },
): Promise<GuestGroup> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("guest_groups")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Rename a group AND every guest that had this group as their primary. */
export async function renameGuestGroup(
  id: string,
  weddingId: string,
  fromName: string,
  toName: string,
): Promise<GuestGroup> {
  const supabase = getBrowserSupabase();
  const trimmed = toName.trim();
  if (!trimmed) throw new Error("Group name is required");
  const { data, error } = await supabase
    .from("guest_groups")
    .update({ name: trimmed })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  if (fromName && fromName !== trimmed) {
    const upd = await supabase
      .from("guests")
      .update({ guest_group: trimmed })
      .eq("wedding_id", weddingId)
      .eq("guest_group", fromName);
    if (upd.error) throw upd.error;
  }
  return data;
}

/**
 * Delete the group. Cascades wipe guest_group_members. For guests whose
 * *primary* group was this one, re-derive from any remaining memberships
 * so they don't appear ungrouped when they still belong to another group.
 */
export async function deleteGuestGroup(
  id: string,
  weddingId: string,
  name: string,
): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("guest_groups").delete().eq("id", id);
  if (error) throw error;
  // Anyone whose primary text col was this group needs a new primary
  // (the next remaining membership) or null (truly ungrouped).
  const { data: affected } = await supabase
    .from("guests")
    .select(
      "id, guest_group_members(guest_groups(name, created_at))",
    )
    .eq("wedding_id", weddingId)
    .eq("guest_group", name);
  const affectedGuests = (affected ?? []) as Array<{
    id: string;
    guest_group_members: GroupMembershipWithCreatedAt[] | null;
  }>;
  for (const g of affectedGuests) {
    const rows = (g.guest_group_members ?? []).flatMap((membership) =>
      membership.guest_groups ? [membership.guest_groups] : [],
    );
    rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
    const nextPrimary = rows[0]?.name ?? null;
    await supabase
      .from("guests")
      .update({ guest_group: nextPrimary })
      .eq("id", g.id);
  }
}

// ============================================================
// Multi-group membership (join table)
// ============================================================

/**
 * Toggle a guest into a group. Also mirrors to the guest's primary text
 * column when they don't already have one, so legacy screens stay populated.
 */
export async function addGuestToGroup(
  guestId: string,
  group: { id: string; name: string },
): Promise<void> {
  const supabase = getBrowserSupabase();
  const ins = await supabase
    .from("guest_group_members")
    .insert({ guest_id: guestId, group_id: group.id });
  if (ins.error && (ins.error as { code?: string }).code !== "23505") {
    throw ins.error;
  }
  const { data: g } = await supabase
    .from("guests")
    .select("guest_group")
    .eq("id", guestId)
    .single();
  if (!g?.guest_group) {
    await supabase
      .from("guests")
      .update({ guest_group: group.name })
      .eq("id", guestId);
  }
}

/**
 * Remove a guest from a group. Deletes the join row (if any) and, if the
 * group was the guest's primary text label, re-derives a new primary from
 * whatever memberships remain.
 */
export async function removeGuestFromGroup(
  guestId: string,
  group: { id: string; name: string },
): Promise<void> {
  const supabase = getBrowserSupabase();
  const del = await supabase
    .from("guest_group_members")
    .delete()
    .eq("guest_id", guestId)
    .eq("group_id", group.id);
  if (del.error) throw del.error;
  const { data: g } = await supabase
    .from("guests")
    .select("guest_group")
    .eq("id", guestId)
    .single();
  if (g?.guest_group === group.name) {
    const { data: remaining } = await supabase
      .from("guest_group_members")
      .select("guest_groups(name, created_at)")
      .eq("guest_id", guestId);
    const memberships = (remaining ?? []) as GroupMembershipWithCreatedAt[];
    const rows = memberships.flatMap((membership) =>
      membership.guest_groups ? [membership.guest_groups] : [],
    );
    rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
    const next = rows[0]?.name ?? null;
    await supabase
      .from("guests")
      .update({ guest_group: next })
      .eq("id", guestId);
  }
}

// ============================================================
// Room blocks (Stays)
// ============================================================

export async function fetchRoomBlocks(weddingId: string): Promise<RoomBlock[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("room_blocks")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addRoomBlock(input: {
  wedding_id: string;
  name: string;
  note?: string | null;
  price_note?: string | null;
  status?: string | null;
  capacity_people?: number | null;
}): Promise<RoomBlock> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("room_blocks")
    .insert({
      wedding_id: input.wedding_id,
      name: input.name.trim(),
      note: input.note ?? null,
      price_note: input.price_note ?? null,
      status: input.status ?? null,
      capacity_people: input.capacity_people ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateRoomBlock(
  id: string,
  patch: Partial<Omit<RoomBlock, "id" | "wedding_id" | "created_at">>,
): Promise<RoomBlock> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("room_blocks")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRoomBlock(id: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("room_blocks").delete().eq("id", id);
  if (error) throw error;
}

/** The rooms and beds of every place, each in its own order. */
export async function fetchStayRooms(weddingId: string): Promise<{ rooms: StayRoom[]; beds: StayBed[] }> {
  const supabase = getBrowserSupabase();
  const [rooms, beds] = await Promise.all([
    supabase.from("stay_rooms").select("*").eq("wedding_id", weddingId).order("sort_order").order("created_at"),
    supabase.from("stay_beds").select("*").eq("wedding_id", weddingId).order("sort_order").order("created_at"),
  ]);
  if (rooms.error) throw rooms.error;
  if (beds.error) throw beds.error;
  return { rooms: rooms.data ?? [], beds: beds.data ?? [] };
}

/** A room to add or change: all its beds are given, those left out go. */
export type RoomInput = Pick<StayRoom, "id" | "name" | "note" | "sort_order"> & { beds: Pick<StayBed, "id" | "kind" | "sleeps">[] };

export async function saveStayRooms(roomBlockId: string, rooms: RoomInput[]): Promise<void> {
  const { error } = await getBrowserSupabase().rpc("save_stay_rooms", { p_room_block_id: roomBlockId, p_rooms: rooms });
  if (error) throw error;
}

export async function deleteStayRoom(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("stay_rooms").delete().eq("id", id);
  if (error) throw error;
}

/** Where these guests sleep: a place, a bed they find themselves, or not
 *  settled yet (neither). By batches, so a long list still fits in a URL. */
export async function lodgeGuests(
  guestIds: readonly string[],
  where: Pick<Guest, "room_block_id" | "own_lodging" | "stay_room_id" | "stay_bed_id">,
): Promise<void> {
  const supabase = getBrowserSupabase();
  for (let i = 0; i < guestIds.length; i += 100) {
    const { error } = await supabase.from("guests").update(where).in("id", guestIds.slice(i, i + 100));
    if (error) throw error;
  }
}

/** Where the couple sleeps: a row for each partner once it is settled. */
export async function fetchCoupleStays(weddingId: string): Promise<CoupleStay[]> {
  const { data, error } = await getBrowserSupabase().from("couple_stays").select("*").eq("wedding_id", weddingId);
  if (error) throw error;
  return data ?? [];
}

export async function lodgeCouple(rows: Omit<CoupleStay, "id">[]): Promise<void> {
  const { error } = await getBrowserSupabase().from("couple_stays").upsert(rows, { onConflict: "wedding_id,partner" });
  if (error) throw error;
}

export async function fetchRelationships(weddingId: string): Promise<GuestRelationship[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.from("guest_relationships").select("*").eq("wedding_id", weddingId);
  if (error) throw error;
  return data ?? [];
}

// ============================================================
// Seating tables
// ============================================================

export async function fetchSeatingTables(weddingId: string): Promise<SeatingTable[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("seating_tables")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addSeatingTable(input: {
  wedding_id: string;
  name: string;
  capacity?: number;
  x_pct?: number;
  y_pct?: number;
  tone?: string;
  is_head?: boolean;
  shape?: "round" | "rect";
}): Promise<SeatingTable> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("seating_tables")
    .insert({
      wedding_id: input.wedding_id,
      name: input.name.trim(),
      capacity: input.capacity ?? 8,
      x_pct: input.x_pct ?? 50,
      y_pct: input.y_pct ?? 50,
      tone: input.tone ?? "accent",
      is_head: input.is_head ?? false,
      shape: input.shape ?? "round",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateSeatingTable(
  id: string,
  patch: Partial<Omit<SeatingTable, "id" | "wedding_id" | "created_at">>,
): Promise<SeatingTable> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("seating_tables")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSeatingTable(id: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("seating_tables").delete().eq("id", id);
  if (error) throw error;
}

/** Everything the seating plan needs besides the guests. */
export async function fetchSeatingPlan(weddingId: string) {
  const supabase = getBrowserSupabase();
  const [tables, couple, wishes, elements, plan, relations] = await Promise.all([
    fetchSeatingTables(weddingId),
    supabase.from("couple_seats").select("*").eq("wedding_id", weddingId),
    supabase.from("seating_wishes").select("*").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("seating_elements").select("*").eq("wedding_id", weddingId),
    supabase.from("seating_plans").select("*").eq("wedding_id", weddingId).maybeSingle(),
    supabase.from("guest_relationships").select("*").eq("wedding_id", weddingId),
  ]);
  for (const res of [couple, wishes, elements, plan, relations]) if (res.error) throw res.error;
  return {
    tables,
    couple: couple.data ?? [],
    wishes: wishes.data ?? [],
    elements: elements.data ?? [],
    relations: relations.data ?? [],
    revision: plan.data?.revision ?? 0,
    maxPerTable: plan.data?.max_per_table ?? null,
    counts: { maybe: plan.data?.count_maybe ?? false, pending: plan.data?.count_pending ?? false },
  };
}

/** Whose reply counts as "to seat". A setting: it leaves the plan alone. */
export async function saveSeatingCounts(weddingId: string, counts: SeatCounts): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase
    .from("seating_plans")
    .upsert({ wedding_id: weddingId, count_maybe: counts.maybe, count_pending: counts.pending }, { onConflict: "wedding_id" });
  if (error) throw error;
}

/** Someone else saved the plan since it was loaded. */
export class SeatingPlanChangedError extends Error {}

/** Stores a change to the plan in one transaction; returns its new revision. */
export async function saveSeatingPlan(
  weddingId: string,
  revision: number,
  change: ReturnType<typeof planChange>,
): Promise<number> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("save_seating_plan", {
    p_wedding_id: weddingId,
    p_revision: revision,
    p_change: change as unknown as Json,
  });
  if (error?.code === "PT409") throw new SeatingPlanChangedError(error.message);
  if (error) throw error;
  return data;
}

// ============================================================
// Guest relationships (parent_of, partner_of)
// ============================================================

export type GuestLink = {
  guest: Pick<Guest, "id" | "first_name" | "last_name" | "age_years">;
  kind: GuestRelationshipKind;
  direction: "outgoing" | "incoming";
};

type GuestLinkQueryRow = {
  kind: GuestRelationshipKind;
  guests: GuestLink["guest"] | null;
};

/**
 * All relationships anchored to a single guest, in both directions.
 * Outgoing: this guest → other. Incoming: other → this guest.
 * The two edges of a partner_of pair are collapsed to a single
 * "outgoing" entry so the UI shows one partner chip, not two.
 */
export async function fetchGuestLinks(guestId: string): Promise<GuestLink[]> {
  const supabase = getBrowserSupabase();
  const [outgoing, incoming] = await Promise.all([
    supabase
      .from("guest_relationships")
      .select(
        "kind, to_guest, guests!guest_relationships_to_guest_fkey(id, first_name, last_name, age_years)",
      )
      .eq("from_guest", guestId),
    supabase
      .from("guest_relationships")
      .select(
        "kind, from_guest, guests!guest_relationships_from_guest_fkey(id, first_name, last_name, age_years)",
      )
      .eq("to_guest", guestId),
  ]);
  if (outgoing.error) throw outgoing.error;
  if (incoming.error) throw incoming.error;

  const seenPartner = new Set<string>();
  const out: GuestLink[] = [];
  const outgoingRows = (outgoing.data ?? []) as GuestLinkQueryRow[];
  const incomingRows = (incoming.data ?? []) as GuestLinkQueryRow[];
  for (const r of outgoingRows) {
    const g = r.guests;
    if (!g) continue;
    if (r.kind === "partner_of") seenPartner.add(g.id);
    out.push({ guest: g, kind: r.kind, direction: "outgoing" });
  }
  for (const r of incomingRows) {
    const g = r.guests;
    if (!g) continue;
    // Skip the mirror side of a partner_of pair we've already recorded.
    if (r.kind === "partner_of" && seenPartner.has(g.id)) continue;
    out.push({ guest: g, kind: r.kind, direction: "incoming" });
  }
  return out;
}

/**
 * Atomic guest creation: inserts the guest row, the parent_of edges for
 * each supplied parent, the (mirrored) partner_of edges for the partner,
 * the primary text group (creating the guest_groups row if needed) and
 * any extra group memberships — all inside one server-side transaction.
 * A failure anywhere leaves the database exactly as it was, so the caller
 * doesn't need to reason about half-created guests.
 */
/**
 * Shape of a not-yet-persisted related guest that the add-guest form
 * carries in state (the partner or a child typed inline). The RPC will
 * turn each of these into its own guest row plus the appropriate
 * relationship edge, atomically with the primary guest.
 */
export type NewRelatedGuest = {
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  age_years?: number | null;
  role?: string | null;
  notes?: string | null;
  /**
   * Frontend-only: the chip picker keeps the full group objects so
   * the UI can show colours and remove-buttons. At submit time
   * createGuestWithLinks derives guest_group (primary text label)
   * from chips[0] and passes every id in guest_group_ids to the RPC.
   */
  group_chips?: Array<{ id: string; name: string; color?: string | null }>;
};

/** Turn a UI-side NewRelatedGuest into the jsonb shape the RPC reads. */
function marshalRelative(r: NewRelatedGuest): Record<string, unknown> {
  const chips = r.group_chips ?? [];
  return {
    first_name: r.first_name,
    last_name: r.last_name ?? null,
    email: r.email ?? null,
    phone: r.phone ?? null,
    age_years: r.age_years ?? null,
    role: r.role ?? null,
    notes: r.notes ?? null,
    guest_group: chips[0]?.name ?? null,
    guest_group_ids: chips.map((c) => c.id),
  };
}

export async function createGuestWithLinks(input: {
  wedding_id: string;
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  age_years?: number | null;
  role?: string | null;
  notes?: string | null;
  primary_group?: string | null;
  group_ids?: string[];
  parent_ids?: string[];
  partner_id?: string | null;
  new_partner?: NewRelatedGuest | null;
  new_children?: NewRelatedGuest[];
}): Promise<Guest> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("create_guest_with_links", {
    p_wedding_id: input.wedding_id,
    p_first_name: input.first_name,
    p_last_name: input.last_name ?? undefined,
    p_email: input.email ?? undefined,
    p_phone: input.phone ?? undefined,
    p_age_years: input.age_years ?? undefined,
    p_role: input.role ?? undefined,
    p_notes: input.notes ?? undefined,
    p_primary_group: input.primary_group ?? undefined,
    p_group_ids: input.group_ids ?? [],
    p_parent_ids: input.parent_ids ?? [],
    p_partner_id: input.partner_id ?? undefined,
    p_new_partner: input.new_partner
      ? (marshalRelative(input.new_partner) as unknown as import("@union/shared").Json)
      : undefined,
    p_new_children:
      input.new_children && input.new_children.length > 0
        ? (input.new_children.map(marshalRelative) as unknown as import("@union/shared").Json[])
        : undefined,
  });
  if (error) throw error;
  return data as unknown as Guest;
}

export async function addGuestRelationship(input: {
  wedding_id: string;
  from_guest: string;
  to_guest: string;
  kind: GuestRelationshipKind;
}): Promise<void> {
  const supabase = getBrowserSupabase();
  const rows: GuestRelationship[] =
    input.kind === "partner_of"
      ? [
          { ...input, created_at: new Date().toISOString() } as GuestRelationship,
          {
            wedding_id: input.wedding_id,
            from_guest: input.to_guest,
            to_guest: input.from_guest,
            kind: "partner_of",
            created_at: new Date().toISOString(),
          } as GuestRelationship,
        ]
      : [{ ...input, created_at: new Date().toISOString() } as GuestRelationship];
  const { error } = await supabase
    .from("guest_relationships")
    .upsert(rows, { onConflict: "from_guest,to_guest,kind" });
  if (error) {
    if (
      input.kind === "partner_of" &&
      (error as { code?: string }).code === "23505"
    ) {
      throw new Error(
        "Each guest can only have one partner. Remove the existing partner link first.",
      );
    }
    throw error;
  }
}

/**
 * Owner-side merge: fold `sourceId` into `targetId`. Auth-gated inside
 * the RPC by the wedding's owner_id — safe to call from the duplicates
 * review screen. Returns the surviving target guest id.
 *
 * `overrides` is an object of resolved field values to write to the
 * target BEFORE the fold, inside the same transaction. Use it when
 * the two rows have conflicting values on a field and the user has
 * picked one (or typed a new one). Only whitelisted keys are honoured
 * server-side: first_name, last_name, email, phone, age_years, role,
 * notes, guest_group.
 */
export type MergeOverrides = Partial<{
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  age_years: number | null;
  role: string | null;
  notes: string | null;
  guest_group: string | null;
}>;

export async function ownerMergeGuests(
  sourceId: string,
  targetId: string,
  overrides?: MergeOverrides,
): Promise<string> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("owner_merge_guests", {
    p_source_guest_id: sourceId,
    p_target_guest_id: targetId,
    p_target_overrides:
      overrides && Object.keys(overrides).length > 0
        ? (overrides as unknown as import("@union/shared").Json)
        : undefined,
  });
  if (error) throw error;
  const payload = (data ?? {}) as { status?: string; guest_id?: string };
  if (payload.status !== "merged" || !payload.guest_id) {
    throw new Error("Merge failed");
  }
  return payload.guest_id;
}

/** Hide (dismiss) a duplicate cluster suggestion. Persists per wedding. */
export async function hideDuplicateCluster(
  weddingId: string,
  guestIds: string[],
): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.rpc("hide_duplicate_cluster", {
    p_wedding_id: weddingId,
    p_guest_ids: guestIds,
  });
  if (error) throw error;
}

/** Restore a previously hidden cluster suggestion. */
export async function unhideDuplicateCluster(
  weddingId: string,
  guestIds: string[],
): Promise<void> {
  const supabase = getBrowserSupabase();
  const { error } = await supabase.rpc("unhide_duplicate_cluster", {
    p_wedding_id: weddingId,
    p_guest_ids: guestIds,
  });
  if (error) throw error;
}

/**
 * Clusters the user has previously dismissed. Same shape as
 * fetchDuplicateGroups so the UI can reuse the same renderer.
 */
export async function fetchHiddenDuplicateClusters(
  weddingId: string,
): Promise<DuplicateCandidate[][]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("list_hidden_merge_clusters", {
    p_wedding_id: weddingId,
  });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  return data as DuplicateCandidate[][];
}

/** One guest row inside a duplicate cluster returned by find_duplicate_groups. */
export type DuplicateCandidate = {
  id: string;
  first_name: string;
  last_name: string | null;
  age_years: number | null;
  email: string | null;
  phone: string | null;
  guest_group: string | null;
  role: string | null;
  notes: string | null;
  rsvp_status: RsvpStatus;
  added_by_first_name: string | null;
};

/**
 * Load pre-clustered duplicate groups for the wedding. The predicate and
 * clustering both live server-side (find_duplicate_groups) so this stays
 * in sync with the RSVP self-merge candidates.
 */
export async function fetchDuplicateGroups(
  weddingId: string,
): Promise<DuplicateCandidate[][]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("find_duplicate_groups", {
    p_wedding_id: weddingId,
  });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  return data as DuplicateCandidate[][];
}

export async function removeGuestRelationship(input: {
  from_guest: string;
  to_guest: string;
  kind: GuestRelationshipKind;
}): Promise<void> {
  const supabase = getBrowserSupabase();
  const pairs: Array<{ from: string; to: string }> =
    input.kind === "partner_of"
      ? [
          { from: input.from_guest, to: input.to_guest },
          { from: input.to_guest, to: input.from_guest },
        ]
      : [{ from: input.from_guest, to: input.to_guest }];
  for (const p of pairs) {
    const { error } = await supabase
      .from("guest_relationships")
      .delete()
      .eq("from_guest", p.from)
      .eq("to_guest", p.to)
      .eq("kind", input.kind);
    if (error) throw error;
  }
}

// ============================================================
// Forms (RSVP now, and any custom forms the couple schedules later)
// ============================================================

/** Pull the question list back out of a form row's jsonb column, normalising
 *  titles and option labels into localized maps. Rows written before the
 *  localization migration hold bare strings; `normalizeQuestions` folds those
 *  in under the default locale so the builder never has to know which shape
 *  it's looking at. */
export function formQuestions(form: Form): RsvpQuestion[] {
  return normalizeQuestions(form.questions, DEFAULT_LOCALE);
}

/** Draft/scheduled/live/closed is derived from publish + schedule, never stored directly. */
export function formStatus(form: Form, now: Date = new Date()): FormStatus {
  if (!form.published) return "draft";
  if (form.opens_at && now < new Date(form.opens_at)) return "scheduled";
  if (form.closes_at && now > new Date(form.closes_at)) return "closed";
  return "live";
}

/** Read one named slot out of a guest-copy jsonb bag as a locale map.
 *  Undefined means "nothing written in any language", which is the caller's
 *  cue to fall back to a system default — the shape of the stored value
 *  (localized map, or a bare pre-migration string) is not its problem. */
function copySlot(bag: unknown, key: string): LocalizedText | undefined {
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return undefined;
  const value = (bag as Record<string, unknown>)[key] as StoredText;
  const localized = toLocalizedText(value, DEFAULT_LOCALE);
  return isTextEmpty(localized) ? undefined : localized;
}

/** Pull the RSVP block's wording back out of a form row's jsonb column, as a
 *  locale map per slot. Empty slots are the caller's cue to fall back to the
 *  system default copy for the reader's language — never guess a default
 *  here, this is just extraction. */
export function rsvpCopy(form: Form): RsvpBlockCopy {
  const order = (form.rsvp_copy as Record<string, unknown> | null)?.answer_order;
  return {
    ...(Array.isArray(order) ? { answer_order: rsvpAnswers(true, order) } : {}),
    title: copySlot(form.rsvp_copy, "title"),
    subtitle: copySlot(form.rsvp_copy, "subtitle"),
    label_attending: copySlot(form.rsvp_copy, "label_attending"),
    label_maybe: copySlot(form.rsvp_copy, "label_maybe"),
    label_declined: copySlot(form.rsvp_copy, "label_declined"),
  };
}

/** Same, for a custom form's guest-facing headline (forms.guest_copy). A blank
 *  title falls back to forms.title at render time — see FormGuestCopy. */
export function formGuestCopy(form: Form): FormGuestCopy {
  return {
    title: copySlot(form.guest_copy, "title"),
    subtitle: copySlot(form.guest_copy, "subtitle"),
  };
}

export async function fetchForms(weddingId: string): Promise<Form[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("forms")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchForm(id: string): Promise<Form | null> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("forms")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function addForm(input: {
  wedding_id: string;
  title: string;
  questions?: RsvpQuestion[];
  opens_at?: string | null;
  closes_at?: string | null;
  /** True for a form asked once per person — the guest answers for
   *  themselves and for each relative they're bringing. */
  per_person?: boolean;
}): Promise<Form> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("forms")
    .insert({
      wedding_id: input.wedding_id,
      kind: "custom",
      title: input.title.trim(),
      published: false,
      questions: input.questions ?? [],
      opens_at: input.opens_at ?? null,
      closes_at: input.closes_at ?? null,
      per_person: input.per_person ?? false,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateForm(
  id: string,
  patch: Partial<
    Pick<
      Form,
      | "title"
      | "published"
      | "opens_at"
      | "closes_at"
      | "questions"
      | "sort_order"
      | "rsvp_copy"
      | "rsvp_fields"
      | "guest_copy"
      | "per_person"
    >
  >,
): Promise<Form> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("forms")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Add the optional "still coming?" reconfirmation touchpoint — the same RSVP
 *  block as the primary form, just its own schedule and framing copy, for a
 *  late nudge close to the wedding. Only one may exist per wedding (enforced
 *  in the DB); callers should only offer this once a primary RSVP form exists
 *  and no reconfirmation form has been created yet. */
export async function addReconfirmationForm(weddingId: string): Promise<Form> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("forms")
    .insert({
      wedding_id: weddingId,
      kind: "rsvp",
      purpose: "reconfirmation",
      title: "RSVP reconfirmation",
      published: false,
      questions: [],
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** One custom form and this guest's response to it, if they've given one.
 *  Every custom form is returned whether answered or not — "they haven't
 *  answered the meal form yet" is exactly what an organiser chasing a
 *  headcount needs to see, and it can't be shown by rows that only exist once
 *  somebody replies. */
export type GuestFormAnswers = {
  form: Form;
  response: FormResponse | null;
  /** Answers this guest gave *for* someone else — the children and partner
   *  they answer for on a per-person form, the same way they reply to the
   *  RSVP for them. Each relative's answers are their own row keyed by their
   *  own guest id, so they also show on that person's page; they're repeated
   *  here because "what is this household eating" is a question asked of the
   *  person holding the invitation. */
  relatives: Array<{ guestId: string; response: FormResponse }>;
};

/**
 * Every form this wedding runs, paired with one guest's answers.
 *
 * Two queries rather than an embed: form_responses' RLS is written against
 * the parent form, so a `forms(...)` embed from the response side returns the
 * row while a `form_responses(...)` embed from the form side is filtered per
 * guest — the shape that reads more naturally is the one that needs the
 * client-side join to stay correct as forms come and go.
 *
 * RSVP-kind forms are included because their editable follow-up questions use
 * the same form_responses model as custom forms. The caller places those
 * answers beside the RSVP status and custom answers in their own section.
 */
export async function fetchGuestFormAnswers(
  weddingId: string,
  guestId: string,
  relativeIds: string[] = [],
): Promise<GuestFormAnswers[]> {
  const supabase = getBrowserSupabase();
  const { data: forms, error: formsError } = await supabase
    .from("forms")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (formsError) throw formsError;
  const rows = forms ?? [];
  if (rows.length === 0) return [];

  // De-duplicated, and self first: a guest listed as their own relative
  // would otherwise have their answers rendered twice on their own page.
  const household = [guestId, ...relativeIds.filter((rid) => rid !== guestId)];
  const { data: responses, error: responsesError } = await supabase
    .from("form_responses")
    .select("*")
    .in("guest_id", Array.from(new Set(household)))
    .in(
      "form_id",
      rows.map((f) => f.id),
    );
  if (responsesError) throw responsesError;

  const byForm = new Map<string, FormResponse[]>();
  for (const response of responses ?? []) {
    const list = byForm.get(response.form_id);
    if (list) list.push(response);
    else byForm.set(response.form_id, [response]);
  }

  return rows.map((form) => {
    const found = byForm.get(form.id) ?? [];
    return {
      form,
      response: found.find((r) => r.guest_id === guestId) ?? null,
      // Kept in the order the caller listed the relatives, which is the
      // order they're shown elsewhere on the page.
      relatives: relativeIds.flatMap((rid) => {
        if (rid === guestId) return [];
        const response = found.find((r) => r.guest_id === rid);
        return response ? [{ guestId: rid, response }] : [];
      }),
    };
  });
}

/** How many guests have answered each of these forms, keyed by form id.
 *  Counted client-side from the response rows: it's one row per guest per
 *  form, so the volume is a wedding's guest list, and it keeps the query a
 *  plain RLS-scoped select rather than a view built for one number. */
export async function fetchFormResponseCounts(
  formIds: string[],
): Promise<Record<string, number>> {
  if (formIds.length === 0) return {};
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("form_responses")
    .select("form_id")
    .in("form_id", formIds);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    counts[row.form_id] = (counts[row.form_id] ?? 0) + 1;
  }
  return counts;
}

/** Every guest's answers to the wedding's primary RSVP form, keyed by guest
 *  id: where the RSVP's own questions (the dietary one among them) land. */
export async function fetchRsvpAnswersByGuest(
  weddingId: string,
): Promise<Map<string, Record<string, string | string[]>>> {
  const supabase = getBrowserSupabase();
  const { data: forms, error: formsError } = await supabase
    .from("forms")
    .select("id")
    .eq("wedding_id", weddingId)
    .eq("kind", "rsvp")
    .eq("purpose", "primary");
  if (formsError) throw formsError;
  const ids = (forms ?? []).map((f) => f.id);
  const byGuest = new Map<string, Record<string, string | string[]>>();
  if (ids.length === 0) return byGuest;
  const { data, error } = await supabase
    .from("form_responses")
    .select("guest_id, answers")
    .in("form_id", ids);
  if (error) throw error;
  for (const row of data ?? []) {
    byGuest.set(row.guest_id, (row.answers ?? {}) as Record<string, string | string[]>);
  }
  return byGuest;
}

/** The primary RSVP form can't be deleted — it's the one wired to the real guest
 *  flow. A reconfirmation form is optional and may be removed at any time. */
export async function deleteForm(form: Form): Promise<void> {
  if (form.kind === "rsvp" && form.purpose === "primary") {
    throw new Error("The RSVP form can't be deleted.");
  }
  const supabase = getBrowserSupabase();
  const { error } = await supabase.from("forms").delete().eq("id", form.id);
  if (error) throw error;
}

// ============================================================
// Team (wedding_collaborators) & activity (activity_log)
//
// Backs the "who's planning" entry point and /plan/team. The owner is
// never stored as a collaborator row — it's derived from wedding.owner_id
// + the signed-in profile. Rows here are only ever the people invited
// beyond the owner.
// ============================================================

/** A collaborator row with the joined person's real name, once they've
 *  accepted and it exists. Before that, all we have is the invited email. */
export type CollaboratorWithProfile = Collaborator & { profile_full_name: string | null };

/** Goes through `list_collaborators` rather than selecting the table with a
 *  `profiles(full_name)` embed: profiles' RLS only ever exposes your own row,
 *  so the embed would silently return null and every teammate who had actually
 *  joined would still show up as a raw email address. The RPC resolves the
 *  name server-side and checks that you belong to the wedding. */
export async function fetchCollaborators(weddingId: string): Promise<CollaboratorWithProfile[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("list_collaborators", {
    p_wedding_id: weddingId,
  });
  if (error) throw error;
  return (data ?? []) as CollaboratorWithProfile[];
}

/** The signed-in co-organiser's own row on this wedding (null for the owner). */
export async function fetchMyCollaboratorId(weddingId: string, userId: string): Promise<string | null> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("wedding_collaborators")
    .select("id")
    .eq("wedding_id", weddingId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/** The owner's profile name and account email, for Plan together. A
 *  co-organiser cannot read the owner's profile or account (RLS shows only
 *  your own), so the RPC resolves them and checks you belong to the wedding.
 *  Null when you have no access. */
export async function fetchWeddingOwner(
  weddingId: string,
): Promise<{ name: string | null; email: string | null } | null> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("get_wedding_owner", {
    p_wedding_id: weddingId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return null;
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return { name: text(row.full_name), email: text(row.email) };
}

/** What actually happened when we tried to invite someone: the row is always
 *  written, but the email that tells them about it can fail on its own. */
export type InviteResult = {
  collaborator: CollaboratorWithProfile;
  /** False when the row saved but no mail went out. */
  delivered: boolean;
  /** "invited" = brand-new account, "existing" = they already had one and got
   *  a sign-in mail instead (signing in is what accepts the invite). */
  kind?: "invited" | "existing";
  /** Set only when the mail failed for a reason the inviter can act on:
   *  "rate_limited" means wait a few minutes and invite again. Any other
   *  failure is left unnamed; its detail is in the server log. */
  failure?: "rate_limited";
};

/**
 * Invite someone by email.
 *
 * Goes through /api/invite-collaborator rather than inserting directly:
 * existing users receive a passwordless sign-in email, while creating a new
 * invited Auth user needs a Supabase secret key that can only live server-side.
 * The route still writes the row under the caller's own JWT, so RLS remains
 * the thing that authorises the invite. Retrying a pending address resends its
 * mail instead of requiring the row be removed.
 *
 * Throws "Already invited." for a duplicate and "Can't invite yourself." for
 * the owner's own address; both are mapped to friendly copy by the caller.
 */
export async function inviteCollaborator(
  weddingId: string,
  email: string,
  captchaToken?: string,
): Promise<InviteResult> {
  const supabase = getBrowserSupabase();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error("You're signed out.");

  const res = await fetch("/api/invite-collaborator", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      weddingId,
      email: email.trim().toLowerCase(),
      captchaToken,
    }),
  });
  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (payload.error === "duplicate") throw new Error("Already invited.");
    if (payload.error === "self_invite") throw new Error("Can't invite yourself.");
    throw new Error(
      typeof payload.error === "string" ? payload.error : "Couldn't send that invite.",
    );
  }

  return {
    collaborator: payload.collaborator as CollaboratorWithProfile,
    delivered: payload.delivered === true,
    kind: payload.kind,
    failure: payload.failure === "rate_limited" ? "rate_limited" : undefined,
  };
}

/** Revoke a pending invite, or remove an active collaborator. */
export async function removeCollaborator(id: string): Promise<void> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("wedding_collaborators")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Collaborator was not removed.");
}

export async function fetchActivity(
  weddingId: string,
  limit = 20,
): Promise<ActivityLogEntry[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase
    .from("activity_log")
    .select("*")
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

/** The lines of activity that can be undone (what an assistant did in the last
 *  30 days), each with the lines of the same call, itself included. */
export async function fetchUndoable(weddingId: string): Promise<Map<string, string[]>> {
  const { data, error } = await getBrowserSupabase().rpc("assistant_changes", { p_wedding_id: weddingId });
  if (error) throw error;
  const calls = new Map<string, string[]>();
  for (const c of data ?? []) calls.set(c.batch, [...(calls.get(c.batch) ?? []), c.activity_id]);
  return new Map((data ?? []).map((c) => [c.activity_id, calls.get(c.batch)!]));
}

/** Undoes them; returns why some were left as they are (none: all undone). */
export async function undoActivity(weddingId: string, activityIds: string[]): Promise<string[]> {
  const { data, error } = await getBrowserSupabase().rpc("undo_assistant_changes", { p_wedding_id: weddingId, p_activity_ids: activityIds });
  if (error) throw error;
  return (data ?? []).flatMap((r) => (r.reason ? [r.reason] : []));
}

/** Roll up a guest list into the headline counts shown on Today / Guests.
 *
 *  `headcount` is still firm yeses only, so every screen that read it before
 *  "maybe" existed keeps meaning what it said; `headcountMax` is the ceiling
 *  if every maybe turns up, which is the number worth booking against. With
 *  the option off the two are equal and the range collapses to one figure. */
export function guestStats(guests: GuestWithRsvp[]) {
  return {
    ...rollUpRsvps(guests.map((g) => g.rsvps?.status ?? "pending")),
    parties: guests.length,
  };
}
