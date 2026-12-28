import { coupleLodgers, roomPlan, stayCapacity, stayPlan, stayRoom, staySpots, stayStatus } from "@union/shared";
import { readPeople } from "./people";
import type { Scope } from "./server";

/** Where people sleep, as the Stays page counts it (packages/shared/src/stays.ts). */
export async function readStays(scope: Scope) {
  const { supabase, wedding } = scope;
  const [{ list, people, names }, places, rooms, beds, couple] = await Promise.all([
    readPeople(scope),
    supabase.from("room_blocks").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("stay_rooms").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("stay_beds").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("couple_stays").select("*").eq("wedding_id", wedding.id),
  ]);
  for (const res of [places, rooms, beds, couple]) if (res.error) throw res.error;
  const [allRooms, allBeds] = [rooms.data ?? [], beds.data ?? []];
  const sleepers = [...coupleLodgers(couple.data ?? []).filter((c) => people.has(c.id)), ...list];
  const plan = stayPlan(people, sleepers, (places.data ?? []).map((p) => p.id));
  const spots = staySpots(sleepers, allRooms, allBeds);
  return {
    // price_note is free text guests read; only guest_price is an amount.
    // A household is a list: those who should be housed together.
    places: (places.data ?? []).map((p) => {
      const own = allRooms.filter((r) => r.room_block_id === p.id);
      const ids = (plan.byStay.get(p.id) ?? []).flat();
      const capacity = stayCapacity(p.capacity_people, own, allBeds);
      const room = stayRoom(capacity.people, ids.length, capacity.partial);
      const { byRoom, noRoom } = roomPlan(people, ids, spots, own);
      return {
        id: p.id, name: p.name, status: stayStatus(p.status) ?? p.status, description: p.price_note, price_per_person_per_night: p.guest_price, note: p.note,
        sleeps: capacity.people, sleeps_is_a_minimum: capacity.partial, people: ids.length, places_left: room.free === null ? null : Math.max(0, room.free), too_many: room.over,
        rooms: own.map((r) => ({
          name: r.name, note: r.note, beds: allBeds.filter((b) => b.room_id === r.id).map((b) => ({ kind: b.kind, sleeps: b.sleeps })), households: (byRoom.get(r.id) ?? []).map(names),
        })),
        no_room_yet: noRoom.map(names),
        declined_but_still_there: names(plan.gone.get(p.id) ?? []),
      };
    }),
    no_place_yet: plan.waiting.map(names),
    find_their_own_bed: plan.own.map(names),
  };
}
