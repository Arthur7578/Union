import { seatPeople, type SeatCounts } from "@union/shared";
import type { Scope } from "./server";

const COLUMNS =
  "id, first_name, last_name, age_years, role, guest_group, couple_tie, couple_tie_to, room_block_id, stay_room_id, stay_bed_id, own_lodging, seating_table_id, seat_index, seat_locked, rsvps(status), guest_group_members(guest_groups(name))";

/** Everyone who sleeps or sits: the couple, then the guests, with what ties
 *  them, as the Stays and Seating pages read them. A name comes with its id:
 *  two guests may share one. */
export async function readPeople({ supabase, wedding }: Scope, counts?: SeatCounts) {
  const [guests, relations] = await Promise.all([
    supabase.from("guests").select(COLUMNS).eq("wedding_id", wedding.id).order("created_at").order("id"),
    supabase.from("guest_relationships").select("*").eq("wedding_id", wedding.id),
  ]);
  if (guests.error) throw guests.error;
  if (relations.error) throw relations.error;
  const list = guests.data.map(({ rsvps, guest_group_members, ...g }) => ({
    ...g,
    rsvps: (Array.isArray(rsvps) ? rsvps[0] : rsvps) ?? null,
    groups: guest_group_members.flatMap((m) => (m.guest_groups ? [m.guest_groups] : [])),
  }));
  const people = seatPeople(list, relations.data, [wedding.partner_one, wedding.partner_two], counts);
  return { list, people, names: (ids: readonly string[]) => ids.map((id) => ({ id, name: people.get(id)?.fullName ?? "?" })) };
}
