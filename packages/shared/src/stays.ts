/**
 * Where guests sleep (Guests › Hosting › Stays). Pure, so the screens stay
 * thin and the native app can reuse it. Partners and their children under 18
 * travel as one household, as on the seating plan; Union never houses anyone
 * by itself.
 */
import { COUPLE_IDS, households, type People } from "./seating";

export const STAY_STATUSES = ["to_contact", "option", "confirmed"] as const;
export type StayStatus = (typeof STAY_STATUSES)[number];

/** What older rows hold: the status used to be free text, "Held" by default. */
const TYPED: Record<string, StayStatus> = {
  held: "option",
  booked: "confirmed",
  confirmed: "confirmed",
};

/** A place's status, or null when there is none or when it is the couple's own
 *  words (shown as typed until they pick one). */
export function stayStatus(raw: string | null | undefined): StayStatus | null {
  const value = raw?.trim().toLowerCase() ?? "";
  return STAY_STATUSES.find((s) => s === value) ?? (Object.hasOwn(TYPED, value) ? TYPED[value] : null);
}

type Lodged = { id: string; room_block_id: string | null; own_lodging?: boolean | null };

export type StayPlan = {
  /** Households by place. Someone who declined is not in them. */
  byStay: Map<string, string[][]>;
  /** People still assigned to a place although they declined, by place. */
  gone: Map<string, string[]>;
  /** Households with no place yet. */
  waiting: string[][];
  /** Households that find their own bed. */
  own: string[][];
};

/** Who sleeps where. A household split between places appears in each, with
 *  the people it has there. */
export function stayPlan(people: People, guests: readonly Lodged[], stayIds: readonly string[]): StayPlan {
  const at = new Map<string, string[]>(stayIds.map((id) => [id, []]));
  const gone = new Map<string, string[]>(stayIds.map((id) => [id, []]));
  const waiting: string[] = [];
  const own: string[] = [];
  for (const g of guests) {
    const declined = people.get(g.id)?.status === "declined";
    const stay = g.room_block_id && at.has(g.room_block_id) ? g.room_block_id : null;
    if (stay) (declined ? gone : at).get(stay)!.push(g.id);
    else if (declined) continue;
    else (g.own_lodging ? own : waiting).push(g.id);
  }
  return {
    byStay: new Map([...at].map(([id, ids]) => [id, households(people, ids)])),
    gone,
    waiting: households(people, waiting),
    own: households(people, own),
  };
}

/** How full a place or a room is. `free` is null when its capacity is not known
 *  and negative when there are more people than beds. `partial`: some beds are
 *  still to enter, so what is left is not known either, but `over` still says
 *  how many people have no known bed. */
export function stayRoom(capacity: number | null | undefined, people: number, partial = false): { free: number | null; full: boolean; over: number } {
  if (capacity == null) return { free: null, full: false, over: 0 };
  if (partial) return { free: null, full: false, over: Math.max(0, people - capacity) };
  const free = capacity - people;
  return { free, full: free <= 0, over: Math.max(0, -free) };
}

/* ---------- Rooms and beds: the detail of a place, always optional ---------- */

export const BED_KINDS = ["double", "single", "bunk", "sofa_bed", "cot", "other"] as const;
export type BedKind = (typeof BED_KINDS)[number];

/** How many people each kind sleeps until the couple says otherwise. */
export const BED_SLEEPS: Record<BedKind, number> = { double: 2, single: 1, bunk: 2, sofa_bed: 2, cot: 1, other: 1 };
/** The most each kind can sleep: a single bed is one person, a double bed one
 *  or two (the database refuses more). */
export const BED_SLEEPS_MAX: Record<BedKind, number> = { double: 2, single: 1, bunk: 4, sofa_bed: 2, cot: 1, other: 20 };

/** A bed's kind; one this version does not know reads as "other". */
export const bedKind = (raw: string): BedKind => BED_KINDS.find((k) => k === raw) ?? "other";

type Room = { id: string; room_block_id: string };
type Bed = { id: string; room_id: string; kind: string; sleeps: number };

/** How many people these beds sleep, or null when none is entered. */
export const bedsCapacity = (beds: readonly { sleeps: number }[]): number | null =>
  beds.length ? beds.reduce((n, b) => n + b.sleeps, 0) : null;

export type StayCapacity = {
  /** How many people the place sleeps, or null when nobody said. */
  people: number | null;
  /** Where that number comes from. The two are never added up. */
  from: "typed" | "beds" | null;
  /** No total typed, and some rooms still without beds: `people` is a minimum. */
  partial: boolean;
  /** How many people the beds described so far sleep, or null without any. */
  beds: number | null;
  /** How many more people the beds sleep than the typed total. */
  extra: number;
  /** Rooms with no bed described yet. */
  bare: number;
};

/** What a place sleeps, and how much of it is described in beds: two facts.
 *  The total typed by the couple is the capacity, even once there are beds;
 *  without one, the beds are what is known. When the beds go beyond the total,
 *  `extra` says so and the couple settle it. */
export function stayCapacity(typed: number | null | undefined, rooms: readonly { id: string }[], beds: readonly Bed[]): StayCapacity {
  const ids = new Set(rooms.map((r) => r.id));
  const own = beds.filter((b) => ids.has(b.room_id));
  const described = bedsCapacity(own);
  const bare = rooms.filter((r) => !own.some((b) => b.room_id === r.id)).length;
  if (typed != null) {
    return { people: typed, from: "typed", partial: false, beds: described, extra: Math.max(0, (described ?? 0) - typed), bare };
  }
  return { people: described, from: described == null ? null : "beds", partial: described != null && bare > 0, beds: described, extra: 0, bare };
}

/** Where someone sleeps, as finely as the couple said. */
export type StaySpot = { stay: string | null; room: string | null; bed: string | null };

type CoupleStay = { partner: number; room_block_id: string | null; stay_room_id: string | null; stay_bed_id: string | null; own_lodging: boolean };

/** The couple as people to house, under the ids the seating plan gives them.
 *  They are not guests; without a stored row they still need a bed. */
export const coupleLodgers = (rows: readonly CoupleStay[]) =>
  COUPLE_IDS.map((id, i) => {
    const row = rows.find((r) => r.partner === i + 1);
    return {
      id, room_block_id: row?.room_block_id ?? null, stay_room_id: row?.stay_room_id ?? null,
      stay_bed_id: row?.stay_bed_id ?? null, own_lodging: row?.own_lodging ?? false,
    };
  });

/** Everyone's spot. A room of another place or a bed of another room is not
 *  theirs: the database refuses it, and it is not shown either. */
export function staySpots(
  guests: readonly { id: string; room_block_id: string | null; stay_room_id?: string | null; stay_bed_id?: string | null }[],
  rooms: readonly Room[],
  beds: readonly Bed[],
): Map<string, StaySpot> {
  const roomOf = new Map(rooms.map((r) => [r.id, r]));
  const bedOf = new Map(beds.map((b) => [b.id, b]));
  return new Map(
    guests.map((g) => {
      const room = roomOf.get(g.stay_room_id ?? "");
      const inRoom = room && room.room_block_id === g.room_block_id ? room.id : null;
      const bed = bedOf.get(g.stay_bed_id ?? "");
      return [g.id, { stay: g.room_block_id, room: inRoom, bed: inRoom && bed?.room_id === inRoom ? bed.id : null }];
    }),
  );
}

/** The people of one place by room, as households, and those in the house who
 *  have no room yet. */
export function roomPlan(people: People, ids: readonly string[], spots: ReadonlyMap<string, StaySpot>, rooms: readonly { id: string }[]) {
  const inRoom = (room: string | null) => households(people, ids.filter((id) => (spots.get(id)?.room ?? null) === room));
  return { byRoom: new Map(rooms.map((r) => [r.id, inRoom(r.id)])), noRoom: inRoom(null) };
}

/** Partners who do not sleep together once some of it is settled. `apart`: two
 *  places, two rooms, or a place and a bed of their own. `to_place`: one has a
 *  place, or a room of it, and the other does not yet. Two beds of one room are
 *  together. Someone who declined is not waited for. */
export function partnersApart(people: People, sleepers: readonly (Lodged & { stay_room_id?: string | null })[]): { a: string; b: string; kind: "apart" | "to_place" }[] {
  const of = new Map(sleepers.map((s) => [s.id, s]));
  return sleepers.flatMap((s) => {
    const [p, q] = [people.get(s.id), people.get(people.get(s.id)?.partnerId ?? "")];
    const other = q && of.get(q.id);
    // Each pair once: by the first of the two.
    if (!p || !other || p.status === "declined" || q.status === "declined" || sleepers.indexOf(other) < sleepers.indexOf(s)) return [];
    const at = (x: typeof s) => (x.own_lodging ? "own" : x.room_block_id);
    const [here, there] = [[at(s), at(other)], [s.stay_room_id ?? null, other.stay_room_id ?? null]].find(([x, y]) => x !== y) ?? [null, null];
    if (here === there) return [];
    return [{ a: s.id, b: other.id, kind: here && there ? ("apart" as const) : ("to_place" as const) }];
  });
}

/** Beds of one kind are numbered when a room has several, so that two single
 *  beds can be told apart. */
export function bedNumbers(beds: readonly { id: string; kind: string }[]): Map<string, number | null> {
  const seen = new Map<BedKind, number>();
  const total = (kind: BedKind) => beds.filter((b) => bedKind(b.kind) === kind).length;
  return new Map(
    beds.map((b) => {
      const kind = bedKind(b.kind);
      const n = (seen.get(kind) ?? 0) + 1;
      seen.set(kind, n);
      return [b.id, total(kind) > 1 ? n : null];
    }),
  );
}

/** Names for `count` rooms alike: "Room 3" goes on with 4 and 5, "Attic" gives
 *  "Attic 1", "Attic 2". Numbers already taken are skipped. */
export function roomNames(name: string, count: number, taken: readonly string[]): string[] {
  const base = name.trim();
  if (count <= 1) return [base];
  const [, stem, digits] = base.match(/^(.*?)(\d{0,6})$/)!;
  const used = new Set(taken.map((t) => t.trim().toLowerCase()));
  const names: string[] = [];
  for (let n = digits ? Number(digits) : 1; names.length < count; n++) {
    const next = digits ? `${stem}${n}` : `${stem} ${n}`;
    if (!used.has(next.toLowerCase())) names.push(next);
  }
  return names;
}

/** The first "Room n" not taken yet. */
export function nextRoomName(numbered: (n: number) => string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => t.trim().toLowerCase()));
  let n = taken.length + 1;
  while (used.has(numbered(n).toLowerCase())) n++;
  return numbered(n);
}
