import { bedKind, bedNumbers, bedsCapacity, COUPLE_IDS, coupleLodgers, isCouple, partnersApart, roomPlan, stayCapacity, stayPlan, stayRoom, staySpots, stayStatus } from "@union/shared";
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
  return { people, names, sleepers, places: places.data ?? [], rooms: rooms.data ?? [], beds: beds.data ?? [], couple: couple.data ?? [] };
}
type Sleeper = Omit<ReturnType<typeof coupleLodgers>[number], "id"> & { id: string };
type Stays = Awaited<ReturnType<typeof loadStays>>;

/** Each bed as the Stays page names it: its kind, and a number when its room
 *  has several alike ("single 2"). */
function bedNames({ rooms, beds }: Pick<Stays, "rooms" | "beds">) {
  const numbers = new Map(rooms.flatMap((r) => [...bedNumbers(beds.filter((b) => b.room_id === r.id))]));
  return new Map(beds.map((b) => [b.id, [bedKind(b.kind), numbers.get(b.id)].filter(Boolean).join(" ")]));
}

/** Where people sleep, as the Stays page counts it (packages/shared/src/stays.ts). */
export const readStays = async (scope: Scope) => staysView(await loadStays(scope));

function staysView(stays: Stays) {
  const { people, names, sleepers, places, rooms: allRooms, beds: allBeds } = stays;
  const called = bedNames(stays);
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
        rooms: own.map((r) => {
          const beds = allBeds.filter((b) => b.room_id === r.id);
          const here = (byRoom.get(r.id) ?? []).flat();
          return {
            id: r.id, name: r.name, note: r.note, ...howFull(bedsCapacity(beds), here.length), households: (byRoom.get(r.id) ?? []).map(names),
            beds: beds.map((b) => {
              const inBed = here.filter((id) => spots.get(id)?.bed === b.id);
              return { id: b.id, name: called.get(b.id)!, kind: b.kind, ...howFull(b.sleeps, inBed.length), people: names(inBed) };
            }),
          };
        }),
        no_room_yet: noRoom.map(names),
        declined_but_still_there: names(plan.gone.get(p.id) ?? []),
      };
    }),
    no_place_yet: plan.waiting.map(names),
    find_their_own_bed: plan.own.map(names),
  };
}

/** What it sleeps and what is left; null while no bed is described. */
function howFull(sleeps: number | null, count: number) {
  const { free, over } = stayRoom(sleeps, count);
  return { sleeps, places_left: free === null ? null : Math.max(0, free), too_many: over };
}

/** Where each person sleeps, in the words set_stay takes. */
function whereabouts(stays: Stays) {
  const { sleepers, places, rooms, beds } = stays;
  const called = bedNames(stays);
  const spots = staySpots(sleepers, rooms, beds);
  return (g: Sleeper) => {
    const place = places.find((p) => p.id === g.room_block_id);
    if (!place) return { where: g.own_lodging ? ("own_bed" as const) : ("to_house" as const) };
    const spot = spots.get(g.id);
    return {
      where: "place" as const, place_id: place.id, place: place.name,
      room: rooms.find((r) => r.id === spot?.room)?.name ?? null, bed: called.get(spot?.bed ?? "") ?? null,
    };
  };
}

/** Partners who no longer sleep together, or one of whom is still to place,
 *  when one of `ids` was just moved. */
function partnerNotes(stays: Stays, ids: readonly string[]) {
  const at = whereabouts(stays);
  const said = (id: string) => ({ ...stays.names([id])[0], now: at(stays.sleepers.find((g) => g.id === id)!) });
  const pairs = partnersApart(stays.people, stays.sleepers).filter(({ a, b }) => ids.includes(a) || ids.includes(b));
  const told = (kind: (typeof pairs)[number]["kind"]) => pairs.filter((p) => p.kind === kind).map(({ a, b }) => [said(a), said(b)]);
  return { partners_apart: told("apart"), partner_still_to_place: told("to_place") };
}

/** Where these guests sleep now, for an answer about something else. */
export async function sleepingPlaces(scope: Scope) {
  const stays = await loadStays(scope);
  const at = whereabouts(stays);
  return {
    of: new Map(stays.sleepers.map((g) => [g.id, at(g)])),
    // Theirs is another table: the row of each of the two, by its own id.
    couple: new Map(stays.couple.map((c) => [c.id, stays.names([COUPLE_IDS[c.partner - 1]])[0]])),
    places: new Map(stays.places.map((p) => [p.id, p.name])), rooms: new Map(stays.rooms.map((r) => [r.id, r.name])), beds: bedNames(stays),
    partnerNotes: (ids: readonly string[]) => partnerNotes(stays, ids),
  };
}

export const WHERE = ["own_bed", "place", "to_house"] as const;
/** Said on purpose, so that leaving a room out never empties it. */
export const NONE = "none";

type Asked = { guest_ids: string[]; where: (typeof WHERE)[number]; place_id?: string; room_id?: string; bed_id?: string };

/** The place, room and bed asked for, checked against each other. */
function destination({ places, rooms, beds }: Stays, { where, place_id, room_id, bed_id }: Asked) {
  if ((where === "place") !== (place_id !== undefined)) {
    throw new RefusedByUnion(where === "place" ? "Give place_id with where: place. get_stays gives the places." : "place_id only goes with where: place.");
  }
  if (room_id && !place_id) throw new RefusedByUnion("room_id only goes with where: place and its place_id.");
  if (bed_id && (!room_id || room_id === NONE)) throw new RefusedByUnion("bed_id only goes with the room_id of its room.");
  // The database takes the place of any wedding: it is checked here.
  const place = places.find((p) => p.id === place_id) ?? null;
  if (place_id && !place) throw new RefusedByUnion("No such place in this wedding. get_stays gives them; a new one is added in Union.");
  const room = rooms.find((r) => r.id === room_id && r.room_block_id === place_id) ?? null;
  if (room_id && room_id !== NONE && !room) throw new RefusedByUnion("Nothing is saved: no such room in this place. get_stays gives them; a new one is added in Union.");
  const bed = beds.find((b) => b.id === bed_id && b.room_id === room_id) ?? null;
  if (bed_id && bed_id !== NONE && !bed) throw new RefusedByUnion("Nothing is saved: no such bed in this room. get_stays gives them; a new one is added in Union.");
  return { place, room, bed };
}

/** Houses the people given, and nobody else: one destination, in one write.
 *  An id that is not there saves nothing for anyone. Someone who declined is
 *  left out and named, and the others are saved. */
export async function setStay(scope: Scope, asking: Asked) {
  const { guest_ids, where, room_id, bed_id } = asking;
  const stays = await loadStays(scope);
  const { people, names, sleepers } = stays;
  const { place, room, bed } = destination(stays, asking);
  const ids = [...new Set(guest_ids)];
  const chosen: Sleeper[] = [];
  for (const id of ids) {
    const g = sleepers.find((s) => s.id === id);
    if (!g) throw await missing(scope, id, `Nothing is saved: no guest ${id} in this wedding. list_guests gives them.`);
    chosen.push(g);
  }

  const at = whereabouts(stays);
  const named = (g: { id: string }) => names([g.id])[0];
  const declined = (g: Sleeper) => where !== "to_house" && people.get(g.id)?.status === "declined";
  const not_saved = chosen.filter(declined).map((g) => ({ ...named(g), why: "declined: someone who is not coming is not housed" }));
  const asked = chosen.filter((g) => !declined(g));
  if (!asked.length) throw new RefusedByUnion(`Nothing is saved: ${not_saved.map((n) => `${n.name} (${n.why})`).join("; ")}.`);

  // What was not mentioned stays: someone already there keeps their room, and
  // someone already in the room their bed.
  const own_lodging = where === "own_bed";
  const columns = { room_block_id: place?.id ?? null, stay_room_id: room?.id ?? null, stay_bed_id: bed?.id ?? null, own_lodging };
  const already = asked.filter((g) =>
    g.room_block_id === columns.room_block_id && g.own_lodging === own_lodging
    && (!room_id || (g.stay_room_id ?? null) === columns.stay_room_id) && (!bed_id || (g.stay_bed_id ?? null) === columns.stay_bed_id));
  const movers = asked.filter((g) => !already.includes(g));
  const called = bedNames(stays);
  if (isMany(movers)) {
    const to = { where, ...(place ? { place: place.name } : {}), ...(room ? { room: room.name } : {}), ...(bed ? { bed: called.get(bed.id) } : {}) };
    scope.confirm({ set_stay: movers.map((g) => ({ ...named(g), from: at(g) })), to, not_saved });
  }
  const stored = new Set<string>();
  if (movers.length) {
    const partners = movers.filter((g) => isCouple(g.id));
    // Guests and the couple are in two tables: one function, all or nothing.
    const { data, error } = await scope.supabase.rpc("assistant_set_stay", {
      p_wedding_id: scope.wedding.id, p_guest_ids: movers.filter((g) => !isCouple(g.id)).map((g) => g.id),
      p_partners: partners.map((g) => COUPLE_IDS.findIndex((id) => id === g.id) + 1),
      p_place_id: place?.id, p_room_id: room?.id, p_bed_id: bed?.id, p_own_lodging: own_lodging,
    });
    if (error?.code === "23503") throw new RefusedByUnion("Nothing is saved: this place, room or bed was deleted in the meantime.");
    if (error) throw error;
    for (const id of [...data, ...partners.map((g) => g.id)]) stored.add(id);
    not_saved.push(...movers.filter((g) => !stored.has(g.id)).map((g) => ({ ...named(g), why: "removed from the guests in the meantime" })));
  }

  // Told from what was just stored: reading it all again could fail, and an
  // error would say that nothing was saved.
  const now = { ...stays, sleepers: sleepers.map((g) => (stored.has(g.id) ? { ...g, ...columns } : g)) };
  const to = whereabouts(now);
  const said = (id: string) => ({ ...named({ id }), now: to(now.sleepers.find((g) => g.id === id)!) });
  const isAsked = (id: string | null | undefined) => asked.some((g) => g.id === id);
  const homes = new Set(asked.map((g) => people.get(g.id)?.household));
  const elsewhere = now.sleepers.filter((g) => {
    const p = people.get(g.id);
    return p && homes.has(p.household) && p.status !== "declined" && !isAsked(g.id) && !isAsked(p.partnerId) && (g.room_block_id !== columns.room_block_id || g.own_lodging !== own_lodging);
  });
  const filled = place && staysView(now).places.find((p) => p.id === place.id)!;
  const filledRoom = filled?.rooms.find((r) => r.id === room?.id);
  return {
    saved: now.sleepers.filter((g) => stored.has(g.id)).map((g) => ({ ...named(g), from: at(sleepers.find((s) => s.id === g.id)!), to: to(g) })),
    already_there: already.map((g) => ({ ...named(g), now: at(g) })),
    not_saved,
    ...partnerNotes(now, asked.map((g) => g.id)),
    // Partners and their children are housed together: who was not moved.
    rest_of_household_elsewhere: elsewhere.map((g) => said(g.id)),
    place: filled && { id: filled.id, name: filled.name, sleeps: filled.sleeps, sleeps_is_a_minimum: filled.sleeps_is_a_minimum, people: filled.people, places_left: filled.places_left, too_many: filled.too_many },
    // With who is in it, so that one too many can be named.
    ...(filledRoom ? { room: { ...filledRoom, beds: filledRoom.beds.filter((b) => !bed || b.id === bed.id) } } : {}),
  };
}
