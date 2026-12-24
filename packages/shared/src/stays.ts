/**
 * Where guests sleep (Guests › Hosting › Stays). Pure, so the screens stay
 * thin and the native app can reuse it. Partners and their children under 18
 * travel as one household, as on the seating plan; Union never houses anyone
 * by itself.
 */
import { households, type People } from "./seating";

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

/** How full a place is. `free` is null when its capacity is not known, and
 *  negative when there are more people than beds. */
export function stayRoom(capacity: number | null | undefined, people: number): { free: number | null; full: boolean; over: number } {
  if (capacity == null) return { free: null, full: false, over: 0 };
  const free = capacity - people;
  return { free, full: free <= 0, over: Math.max(0, -free) };
}
