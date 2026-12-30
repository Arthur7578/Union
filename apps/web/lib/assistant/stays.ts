import { bedKind, coupleLodgers, isCouple, roomPlan, stayCapacity, stayPlan, stayRoom, staySpots, stayStatus } from "@union/shared";
import { isMany } from "./confirm";
import { missing } from "./missing";
import { readPeople } from "./people";
import type { Scope } from "./server";
import { RefusedByUnion } from "./wedding";

/** Everything the Stays page holds, the couple included. */
async function loadStays(scope: Scope) {
  const { supabase, wedding } = scope;
  const [{ list, people, names }, places, rooms, beds, couple] = await Promise.all([
    readPeople(scope),
    supabase.from("room_blocks").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("stay_rooms").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("stay_beds").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("couple_stays").select("*").eq("wedding_id", wedding.id),
  ]);
  for (const res of [places, rooms, beds, couple]) if (res.error) throw res.error;
  const sleepers: Sleeper[] = [...coupleLodgers(couple.data ?? []).filter((c) => people.has(c.id)), ...list];
  return { people, names, sleepers, places: places.data ?? [], rooms: rooms.data ?? [], beds: beds.data ?? [] };
}
type Sleeper = Omit<ReturnType<typeof coupleLodgers>[number], "id"> & { id: string };
type Stays = Awaited<ReturnType<typeof loadStays>>;

/** Where people sleep, as the Stays page counts it (packages/shared/src/stays.ts). */
export const readStays = async (scope: Scope) => staysView(await loadStays(scope));

function staysView({ people, names, sleepers, places, rooms: allRooms, beds: allBeds }: Stays) {
  const plan = stayPlan(people, sleepers, places.map((p) => p.id));
  const spots = staySpots(sleepers, allRooms, allBeds);
  return {
    // price_note is free text guests read; only guest_price is an amount.
    // A household is a list: those who should be housed together.
    places: places.map((p) => {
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

/** Where each person sleeps, in the words set_stay takes. */
function whereabouts({ sleepers, places, rooms, beds }: Stays) {
  const spots = staySpots(sleepers, rooms, beds);
  return (g: Sleeper) => {
    const place = places.find((p) => p.id === g.room_block_id);
    if (!place) return { where: g.own_lodging ? ("own_bed" as const) : ("to_house" as const) };
    const spot = spots.get(g.id);
    const bed = beds.find((b) => b.id === spot?.bed);
    return {
      where: "place" as const, place_id: place.id, place: place.name,
      room: rooms.find((r) => r.id === spot?.room)?.name ?? null, bed: bed ? bedKind(bed.kind) : null,
    };
  };
}

/** Where these guests sleep now, for an answer about something else. */
export async function sleepingPlaces(scope: Scope) {
  const stays = await loadStays(scope);
  const at = whereabouts(stays);
  return { of: new Map(stays.sleepers.map((g) => [g.id, at(g)])), places: new Map(stays.places.map((p) => [p.id, p.name])), rooms: new Map(stays.rooms.map((r) => [r.id, r.name])) };
}

export const WHERE = ["own_bed", "place", "to_house"] as const;

/** Houses the people given, and nobody else: one destination, in one write.
 *  An id that is not there saves nothing for anyone. Someone who declined, or
 *  one of the couple, is left out and named, and the others are saved. */
export async function setStay(scope: Scope, { guest_ids, where, place_id }: { guest_ids: string[]; where: (typeof WHERE)[number]; place_id?: string }) {
  if ((where === "place") !== (place_id !== undefined)) {
    throw new RefusedByUnion(where === "place" ? "Give place_id with where: place. get_stays gives the places." : "place_id only goes with where: place.");
  }
  const stays = await loadStays(scope);
  const { people, names, sleepers, places } = stays;
  // The database takes the place of any wedding: it is checked here.
  const place = places.find((p) => p.id === place_id) ?? null;
  if (place_id && !place) throw new RefusedByUnion("No such place in this wedding. get_stays gives them; a new one is added in Union.");
  const ids = [...new Set(guest_ids)];
  const chosen: Sleeper[] = [];
  for (const id of ids) {
    const g = sleepers.find((s) => s.id === id);
    if (!g) throw await missing(scope, id, `Nothing is saved: no guest ${id} in this wedding. list_guests gives them.`);
    chosen.push(g);
  }

  const at = whereabouts(stays);
  const named = (g: { id: string }) => names([g.id])[0];
  const why = (g: Sleeper) =>
    isCouple(g.id) ? "one of the couple: where they sleep is set in Union"
    : where !== "to_house" && people.get(g.id)?.status === "declined" ? "declined: someone who is not coming is not housed"
    : null;
  const not_saved = chosen.flatMap((g) => (why(g) ? [{ ...named(g), why: why(g)! }] : []));
  const asked = chosen.filter((g) => !why(g));
  if (!asked.length) throw new RefusedByUnion(`Nothing is saved: ${not_saved.map((n) => `${n.name} (${n.why})`).join("; ")}.`);

  // Someone already there keeps their room and bed.
  const own_lodging = where === "own_bed";
  const already = asked.filter((g) => g.room_block_id === (place?.id ?? null) && g.own_lodging === own_lodging);
  const movers = asked.filter((g) => !already.includes(g));
  if (isMany(movers)) {
    scope.confirm({ set_stay: movers.map((g) => ({ ...named(g), from: at(g) })), to: { where, ...(place ? { place: place.name } : {}) }, not_saved });
  }
  const columns = { room_block_id: place?.id ?? null, stay_room_id: null, stay_bed_id: null, own_lodging };
  const stored = new Set<string>();
  if (movers.length) {
    const { data, error } = await scope.supabase.from("guests").update(columns).eq("wedding_id", scope.wedding.id).in("id", movers.map((g) => g.id)).select("id");
    if (error?.code === "23503") throw new RefusedByUnion("Nothing is saved: this place was deleted in the meantime.");
    if (error) throw error;
    for (const { id } of data) stored.add(id);
    not_saved.push(...movers.filter((g) => !stored.has(g.id)).map((g) => ({ ...named(g), why: "removed from the guests in the meantime" })));
  }

  // Told from what was just stored: reading it all again could fail, and an
  // error would say that nothing was saved.
  const now = { ...stays, sleepers: sleepers.map((g) => (stored.has(g.id) ? { ...g, ...columns } : g)) };
  const to = whereabouts(now);
  const homes = new Set(asked.map((g) => people.get(g.id)?.household));
  const elsewhere = now.sleepers.filter((g) => {
    const p = people.get(g.id);
    return p && homes.has(p.household) && p.status !== "declined" && !asked.some((a) => a.id === g.id) && (g.room_block_id !== columns.room_block_id || g.own_lodging !== own_lodging);
  });
  const filled = place && staysView(now).places.find((p) => p.id === place.id)!;
  return {
    saved: now.sleepers.filter((g) => stored.has(g.id)).map((g) => ({ ...named(g), from: at(sleepers.find((s) => s.id === g.id)!), to: to(g) })),
    already_there: already.map((g) => ({ ...named(g), now: at(g) })),
    not_saved,
    // Partners and their children are housed together: who was not moved.
    rest_of_household_elsewhere: elsewhere.map((g) => ({ ...named(g), now: to(g) })),
    place: filled && { id: filled.id, name: filled.name, sleeps: filled.sleeps, sleeps_is_a_minimum: filled.sleeps_is_a_minimum, people: filled.people, places_left: filled.places_left, too_many: filled.too_many },
  };
}
