import { describe, expect, it } from "vitest";
import {
  applyLots, buildLots, chairLimit, createTable, fitLots, isCouple, keptAt, planChange, planFromRows, seatPeople, seatedAt,
  storedFromPlan, tableScore, tidyTable, toSeat, type SeatTable, type SeatingPlan, type TableShape,
} from "@union/shared";

// What must hold for any wedding, checked on many made-up ones. The draw is
// seeded: a failure names its wedding, and always comes back.
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function wedding(seed: number) {
  const rnd = random(seed);
  const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
  const count = int(1, 90);
  const groups = ["A", "B", "C", "D", "E"].slice(0, int(1, 5));
  const guests: Parameters<typeof seatPeople>[0][number][] = [];
  const relations: { from_guest: string; to_guest: string; kind: string }[] = [];
  while (guests.length < count) {
    const group = rnd() < 0.15 ? null : pick(groups);
    const add = (age: number) => {
      const id = `g${guests.length}`;
      guests.push({ id, first_name: id, guest_group: group, groups: rnd() < 0.2 ? [{ name: pick(groups) }] : [], age_years: age, rsvps: { status: rnd() < 0.8 ? "attending" : pick(["maybe", "declined", "pending"] as const) } });
      return id;
    };
    const a = add(30);
    if (rnd() < 0.5) continue;
    const b = add(30);
    relations.push({ from_guest: a, to_guest: b, kind: "partner_of" }, { from_guest: b, to_guest: a, kind: "partner_of" });
    if (rnd() < 0.3) relations.push({ from_guest: a, to_guest: add(6), kind: "parent_of" });
  }
  const people = seatPeople(guests, relations, ["Maya", "Daniel"]);

  const plan: SeatingPlan = { tables: [], wishes: [], elements: [], maxPerTable: int(6, 14) };
  const ids = guests.map((g) => g.id);
  for (let i = int(0, 8); i > 0; i--) {
    const [a, b] = [pick(ids), pick(ids)];
    const known = plan.wishes.some((w) => [w.a, w.b].includes(a) && [w.a, w.b].includes(b));
    if (people.get(a)!.household !== people.get(b)!.household && !known) plan.wishes.push({ a, b, kind: rnd() < 0.5 ? "apart" : "near" });
  }
  // Some people already have a chair, a few of them locked.
  const loose = toSeat(plan, people).sort(() => rnd() - 0.5);
  for (let t = int(0, 4); t > 0; t--) {
    const shape: TableShape = rnd() < 0.6 ? "round" : "rect";
    const table = createTable(plan, { id: `t${t}`, name: `T${t}`, shape, capacity: int(2, 12) });
    const seats = table.seats.map(() => (rnd() < 0.4 ? (loose.pop() ?? null) : null));
    plan.tables.push({ ...table, seats, locked: seats.map((s) => !!s && rnd() < 0.2) });
  }
  const released = plan.tables.filter(() => rnd() < 0.3).map((t) => t.id);
  return { people, plan, released, mix: rnd() < 0.5 };
}

let made = 0;
const make = (tables: readonly SeatTable[], shape: TableShape, capacity: number) =>
  createTable({ tables: [...tables], elements: [] }, { id: `new-${made++}`, name: "New", shape, capacity });

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

describe("the proposed plan, for any wedding", () => {
  it("seats everyone once, moves nobody who stays, respects 'keep apart'", () => {
    for (const seed of SEEDS) {
      const { people, plan, released, mix } = wedding(seed);
      const kept = plan.tables.flatMap((t) => keptAt(t, released).map((id) => ({ id, table: t.id, seat: t.seats.indexOf(id) })));
      const lots = fitLots(buildLots(plan, people, { mix, released }), plan, released);
      const result = applyLots(lots, plan, people, released, make);
      const label = `wedding ${seed}`;

      expect(toSeat(result, people), `${label}: nobody left out`).toEqual([]);
      const all = result.tables.flatMap(seatedAt);
      expect(new Set(all).size, `${label}: nobody twice`).toBe(all.length);
      for (const k of kept) expect(result.tables.find((t) => t.id === k.table)?.seats[k.seat], `${label}: ${k.id} did not move`).toBe(k.id);
      for (const t of result.tables) {
        expect(t.seats.length, `${label}: ${t.id} is a possible table`).toBeLessThanOrEqual(chairLimit(t.shape));
        expect(t.locked, label).toHaveLength(t.seats.length);
      }
      const stays = new Set(kept.map((k) => k.id));
      for (const w of plan.wishes) {
        // Two people the couple seated together themselves are their choice.
        if (w.kind !== "apart" || (stays.has(w.a) && stays.has(w.b))) continue;
        expect(result.tables.some((t) => t.seats.includes(w.a) && t.seats.includes(w.b)), `${label}: ${w.a} and ${w.b} apart`).toBe(false);
      }
    }
  });

  it("'Improve' never makes a table worse, loses anyone or moves a locked chair", () => {
    for (const seed of SEEDS) {
      const { people, plan } = wedding(seed);
      for (const t of plan.tables) {
        const tidy = tidyTable(t, people, plan.wishes);
        expect(seatedAt(tidy).sort(), `wedding ${seed}`).toEqual(seatedAt(t).sort());
        t.seats.forEach((id, i) => t.locked[i] && expect(tidy.seats[i], `wedding ${seed}`).toBe(id));
        expect(tableScore(tidy, people, plan.wishes), `wedding ${seed}`).toBeGreaterThanOrEqual(tableScore(t, people, plan.wishes) - 1e-6);
      }
    }
  });

  it("comes back the same from the database", () => {
    for (const seed of SEEDS) {
      const { people, plan, released, mix } = wedding(seed);
      const after = applyLots(buildLots(plan, people, { mix, released }), plan, people, released, make);
      const sent = planChange(storedFromPlan({ ...plan, tables: [] }), after);
      const back = planFromRows({
        tables: sent.tables,
        guests: sent.guests.map((g) => ({ id: g.id, seating_table_id: g.table, seat_index: g.seat, seat_locked: g.locked })),
        couple: sent.couple.map((c) => ({ partner: c.partner, seating_table_id: c.table, seat_index: c.seat!, seat_locked: c.locked })),
        wishes: [], elements: [], maxPerTable: sent.max_per_table,
      });
      expect(back.tables.map((t) => [t.id, t.seats, t.locked]), `wedding ${seed}`).toEqual(after.tables.map((t) => [t.id, t.seats, t.locked]));
      expect(sent.guests.some((g) => isCouple(g.id))).toBe(false);
    }
  });
});
