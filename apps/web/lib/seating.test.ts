import { describe, expect, it } from "vitest";
import {
  COUPLE_IDS, applyLots, arrangeHead, buildLots, ceremonyRows, chairRows, chairsOf, closeness, coupleTie, createTable,
  facingChair, findSeat, fitLots, freeChairs, groupHints, keptAt, lotPool, moveInLots, nextChair, planChange,
  planFromRows, previousChair, reshapeLot, resizeTable, roomIssue, seatAt, seatReason, seatGroups, seatPeople, seatedAt,
  storedFromPlan, storedFromRows, tableIssues, tidyTable, toSeat, vacate,
  type SeatTable, type SeatingPlan, type SeatingRows,
} from "@union/shared";

type G = Parameters<typeof seatPeople>[0][number];
const g = (id: string, group: string | null, extra: Partial<G> = {}): G => ({
  id, first_name: id[0].toUpperCase() + id.slice(1), guest_group: group, rsvps: { status: "attending" }, ...extra,
});
const partners = (a: string, b: string) => [
  { from_guest: a, to_guest: b, kind: "partner_of" },
  { from_guest: b, to_guest: a, kind: "partner_of" },
];
const parent = (a: string, b: string) => ({ from_guest: a, to_guest: b, kind: "parent_of" });
const empty: SeatingPlan = { tables: [], wishes: [], elements: [], maxPerTable: 8 };
const table = (id: string, seats: (string | null)[], extra: Partial<SeatTable> = {}): SeatTable => ({
  ...createTable(empty, { id, name: id, capacity: seats.length, x: 50, y: 50 }), seats, ...extra,
});
const planOf = (tables: SeatTable[], extra: Partial<SeatingPlan> = {}): SeatingPlan => ({ ...empty, tables, ...extra });

const people = seatPeople(
  [
    g("ana", "Family"), g("ben", "Family"), g("kid", null, { age_years: 6 }),
    g("mum", "Family", { role: "Mother of Inès" }), g("dad", "Family", { role: "Père d’Inès" }),
    g("wit", "Friends", { role: "Témoin de Samuel" }),
    g("cleo", "Friends"), g("dan", "Friends"), g("eve", "Friends"), g("fay", "Work"), g("gus", "Work"),
    g("lou", null), g("may", "Work", { rsvps: { status: "maybe" } }), g("noe", "Work", { rsvps: { status: "declined" } }),
    g("pat", null, { rsvps: null }),
  ],
  [...partners("ana", "ben"), parent("ana", "kid"), parent("ben", "kid"), parent("mum", "ana"), ...partners("cleo", "dan"), ...partners("mum", "dad")],
  ["Inès", "Samuel"],
);
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const crowd = (n: number, group: (i: number) => string | null) => seatPeople(ids(n).map((id, i) => g(id, group(i))), [], [null, null]);

describe("people", () => {
  it("puts the couple first, as people to seat without being guests", () => {
    expect(toSeat(empty, people).slice(0, 2)).toEqual([...COUPLE_IDS]);
    expect(people.get("couple-1")?.partnerId).toBe("couple-2");
  });
  it("counts only those coming; no reply is pending", () => {
    expect(toSeat(empty, people)).not.toEqual(expect.arrayContaining(["may"]));
    expect(people.get("pat")?.status).toBe("pending");
  });
  it("keeps parents and a young child in one household, a grown-up child as a relative", () => {
    expect(people.get("kid")!.household).toBe(people.get("ana")!.household);
    expect(people.get("mum")!.household).not.toBe(people.get("ana")!.household);
    expect(people.get("mum")!.relatives).toEqual(["ana"]);
  });
  it("tells two guests with the same first name apart", () => {
    const two = seatPeople([
      { id: "1", first_name: "Camille", last_name: "Durand" }, { id: "2", first_name: "Camille", last_name: "Petit" },
      { id: "3", first_name: "Léo", last_name: "Roy" }, { id: "4", first_name: "Léo", last_name: "Rey" }, { id: "5", first_name: "Zoé" },
    ], [], [null, null]);
    expect([...two.values()].map((p) => p.name)).toEqual(["Camille D.", "Camille P.", "Léo Roy", "Léo Rey", "Zoé"]);
  });
  it("ranks closeness from the role, in both languages", () => {
    const rank = (role: string | null) => closeness({ ...people.get("ana")!, role });
    expect(["Mère d’Inès", "Father of the groom", "Témoin", "Best man", "Grand-mère", "Sœur", "DJ", null].map(rank)).toEqual([0, 0, 1, 1, 2, 2, 3, 4]);
    expect(closeness(people.get("couple-1")!)).toBe(-1);
  });
  it("ranks closeness from the family tie too, the closest of tie and role winning", () => {
    const rank = (tie: Parameters<typeof coupleTie>[0], role: string | null = null) => closeness({ ...people.get("ana")!, role, tie: coupleTie(tie) });
    const to = { couple_tie_to: "one" };
    expect(["parent", "sibling", "grandparent", "child", "family"].map((couple_tie) => rank({ couple_tie, ...to }))).toEqual([0, 2, 2, 2, 2]);
    expect(rank({ couple_tie: "sibling", ...to }, "Witness")).toBe(1);
    expect(rank({ couple_tie: "sibling", ...to }, "Flower girl")).toBe(2);
  });
  it("reads a tie only when it is whole and known", () => {
    expect(coupleTie({ couple_tie: "child", couple_tie_to: "both" })).toEqual({ kind: "child", to: "both" });
    for (const g of [{}, { couple_tie: "parent" }, { couple_tie_to: "one" }, { couple_tie: "boss", couple_tie_to: "one" }]) expect(coupleTie(g)).toBeNull();
    const [mum] = [...seatPeople([{ id: "m", first_name: "Mum", couple_tie: "parent", couple_tie_to: "two" }], [], [null, null]).values()];
    expect(mum.tie).toEqual({ kind: "parent", to: "two" });
  });
  it("puts someone at the couple's table on the side their tie names", () => {
    const at = (couple_tie_to: string) => {
      const ps = seatPeople([{ id: "m", first_name: "Mum", couple_tie: "parent", couple_tie_to }], [], ["Alex", "Sam"]);
      const { seats } = arrangeHead(table("h", ["m", ...COUPLE_IDS, null, null, null], { shape: "rect", oneSide: true, isHead: true }), ps);
      return Math.sign(seats.indexOf("m") - seats.indexOf(COUPLE_IDS[0]));
    };
    expect([at("one"), at("two")]).toEqual([-1, 1]);
  });
  it("suggests a group only from a partner or family link on record", () => {
    expect(groupHints(people)).toEqual([{ id: "kid", group: "Family", from: "ana", partner: false }]);
  });
});

describe("chairs", () => {
  const rect = table("r", Array(8).fill(null), { shape: "rect", ends: true });
  it("numbers them clockwise, ends included", () => {
    expect(chairsOf(rect).map((c) => c.side[0] + c.row)).toEqual(["t0", "r0", "r1", "r2", "b0", "l2", "l1", "l0"]);
    expect(chairRows(rect)).toBe(3);
  });
  it("knows neighbours and who sits across", () => {
    expect([nextChair(rect, 7), previousChair(rect, 0), facingChair(rect, 1), facingChair(rect, 0)]).toEqual([0, 7, 7, null]);
    const plain = { ...rect, ends: false };
    expect([nextChair(plain, 3), previousChair(plain, 0)]).toEqual([null, null]);
    const round = table("o", Array(4).fill(null));
    expect([nextChair(round, 3), previousChair(round, 0), facingChair(round, 0)]).toEqual([0, 3, null]);
  });
  it("on one side only, nobody faces anybody", () => {
    const one = { ...rect, oneSide: true };
    expect(chairsOf(one).every((c) => c.side === "right")).toBe(true);
    expect(facingChair(one, 2)).toBeNull();
  });
  it("never removes a taken chair when shrinking", () => {
    const t = resizeTable(table("t", ["ana", null, "ben", null]), 1);
    expect(t.seats).toEqual(["ana", "ben"]);
    expect(resizeTable(t, 4).locked).toHaveLength(4);
  });
  it("frees a chair and its lock", () => {
    const [t] = vacate([table("t", ["ana", "ben"], { locked: [true, true] })], ["ana"]);
    expect([t.seats, t.locked]).toEqual([[null, "ben"], [false, true]]);
  });
});

describe("placement", () => {
  it("brings a couple side by side", () => {
    const t = tidyTable(table("t", ["ana", "cleo", "ben", "dan", null, null]), people, []);
    expect(tableIssues(t, planOf([t]), people)).toEqual([]);
  });
  it("leaves locked chairs and the people already there alone", () => {
    const t = table("t", ["ana", "cleo", "eve", "ben", null], { locked: [true, false, false, true, false] });
    const tidy = tidyTable(t, people, []);
    expect([tidy.seats[0], tidy.seats[3]]).toEqual(["ana", "ben"]);
    const more = seatAt(table("t", ["ana", "cleo", null, null]), ["ben"], people, []);
    expect(more.seats).toEqual(["ana", "cleo", null, "ben"]);
  });
  it("follows 'near' wishes and pushes 'apart' ones away", () => {
    const base = table("t", ["eve", "fay", "gus", "lou", null, null]);
    const near = tidyTable(base, people, [{ a: "eve", b: "gus", kind: "near" }]);
    expect(Math.abs(near.seats.indexOf("eve") - near.seats.indexOf("gus")) % 4).toBe(1);
  });
  it("gives the strongest reason, and the wish to keep apart above all", () => {
    const t = table("t", ["ana", "mum", null, null]);
    expect(seatReason("ben", t, 3, people, [])).toMatchObject({ reason: { kind: "partner", who: "ana", place: "beside" }, weight: 30 });
    expect(seatReason("kid", t, null, people, []).reason).toMatchObject({ kind: "child", who: "ana" });
    expect(seatReason("ben", t, 3, people, [{ a: "mum", b: "ben", kind: "apart" }]).weight).toBe(-50);
    expect(seatReason("lou", t, null, people, [])).toEqual({ reason: null, weight: 0 });
    expect(seatReason("dad", { ...table("h", [null, null]), isHead: true }, null, people, []).reason).toEqual({ kind: "role" });
  });
});

describe("issues", () => {
  it("warns about separated couples, a child alone and wishes", () => {
    const a = table("a", ["ana", "cleo", "eve", "fay", null]);
    const b = table("b", ["kid", "dan"]);
    const plan = planOf([a, b], { wishes: [{ a: "eve", b: "fay", kind: "apart" }] });
    expect(tableIssues(a, plan, people).map((i) => i.kind)).toEqual(["apart", "coupleTables", "partnerUnseated"]);
    expect(tableIssues(b, plan, people).map((i) => i.kind)).toContain("childAlone");
  });
  it("is silent once a couple is split on purpose", () => {
    const a = table("a", ["cleo"]);
    const plan = planOf([a, table("b", ["dan"])], { wishes: [{ a: "dan", b: "cleo", kind: "split" }] });
    expect(tableIssues(a, plan, people)).toEqual([]);
  });
  it("accepts parents around their child, or a couple facing each other", () => {
    const t = table("t", ["ana", "kid", "ben", "eve", "fay", "gus"]);
    expect(tableIssues(t, planOf([t]), people)).toEqual([]);
    const r = table("r", ["cleo", "eve", "fay", "dan"], { shape: "rect" });
    expect(tableIssues(r, planOf([r]), people)).toEqual([]);
  });
});

describe("who with whom", () => {
  const together = { mix: false, released: [] };
  it("seats everyone once, within the maximum, households whole", () => {
    const lots = buildLots(empty, people, together);
    expect(lots.flatMap((l) => l.ids).sort()).toEqual(toSeat(empty, people).sort());
    expect(lots.every((l) => l.ids.length <= 8)).toBe(true);
    expect(lots.find((l) => l.ids.includes("ana"))!.ids).toEqual(expect.arrayContaining(["ben", "kid"]));
  });
  it("keeps groups together, or mixes them", () => {
    const p = crowd(32, (i) => ["A", "B", "C", "D"][i % 4]);
    const groupsAt = (mix: boolean) => buildLots(empty, p, { mix, released: [] }).map((l) => new Set(l.ids.map((id) => p.get(id)!.group)).size);
    expect(groupsAt(false)).toEqual([1, 1, 1, 1]);
    expect(Math.min(...groupsAt(true))).toBeGreaterThan(1);
  });
  it("never seats together people to keep apart, even if it takes one more table", () => {
    const p = crowd(8, () => "A");
    const wishes = [{ a: "p0", b: "p1", kind: "apart" as const }];
    for (const mix of [false, true])
      expect(buildLots({ ...empty, wishes }, p, { mix, released: [] }).some((l) => l.ids.includes("p0") && l.ids.includes("p1"))).toBe(false);
  });
  it("keeps those already seated and completes their table", () => {
    const plan = planOf([table("t", ["eve", ...Array(7).fill(null)])]);
    const lots = buildLots(plan, people, together);
    const lot = lots.find((l) => l.tableId === "t")!;
    expect(lot.ids).toEqual(expect.arrayContaining(["eve", "cleo", "dan", "wit"]));
    expect(lots.filter((l) => l.ids.includes("eve"))).toHaveLength(1);
  });
  it("recomposes a released table except its locked chairs, never the couple's table", () => {
    const t = table("t", ["eve", "fay", null], { locked: [true, false, false] });
    const h = table("h", ["mum"], { isHead: true });
    expect(keptAt(t, ["t"])).toEqual(["eve"]);
    expect(keptAt(h, ["h"])).toEqual(["mum"]);
    const pool = lotPool(planOf([t, h]), people, ["t"]);
    expect(pool).toContain("fay");
    expect(pool).not.toContain("mum");
  });
  it("moves people between lots, and drops an empty one", () => {
    const lots = [{ tableId: null, ids: ["a"] }, { tableId: null, ids: ["b"] }];
    expect(moveInLots(lots, ["a"], 0, 1).map((l) => l.ids)).toEqual([["b", "a"]]);
    expect(moveInLots(lots, ["a"], 0, null).map((l) => l.ids)).toEqual([["b"], ["a"]]);
  });
  it("copes with a hundred guests", () => {
    const p = crowd(100, (i) => (i < 90 ? `G${i % 9}` : null));
    for (const mix of [false, true]) {
      const lots = buildLots({ ...empty, maxPerTable: 10 }, p, { mix, released: [] });
      expect(lots.flatMap((l) => l.ids)).toHaveLength(100);
      expect(lots.length).toBeLessThanOrEqual(13);
    }
  });
});

describe("whose reply counts", () => {
  const reply = (id: string, status: string | null) => g(id, null, { rsvps: status ? { status } : null });
  const guests = [reply("yes", "attending"), reply("maybe", "maybe"), reply("none", null), reply("no", "declined")];
  const waiting = (counts?: { maybe: boolean; pending: boolean }) => toSeat(empty, seatPeople(guests, [], [null, null], counts));

  it("is only those coming, unless the couple says otherwise; never those who declined", () => {
    expect(waiting()).toEqual(["yes"]);
    expect(waiting({ maybe: true, pending: false })).toEqual(["yes", "maybe"]);
    expect(waiting({ maybe: false, pending: true })).toEqual(["yes", "none"]);
    expect(waiting({ maybe: true, pending: true })).toEqual(["yes", "maybe", "none"]);
  });
  it("applies to the parties, the group suggestions and a partner left out", () => {
    const both = [g("ana", "Family"), g("ben", null, { rsvps: null })];
    const p = (pending: boolean) => seatPeople(both, partners("ana", "ben"), [null, null], { maybe: false, pending });
    const issues = (pending: boolean) => tableIssues(table("t", ["ana", null]), planOf([table("t", ["ana", null])]), p(pending)).map((x) => x.kind);
    expect(groupHints(p(false))).toEqual([]);
    expect(groupHints(p(true)).map((h) => h.id)).toEqual(["ben"]);
    expect(issues(false)).toEqual([]);
    expect(issues(true)).toEqual(["partnerUnseated"]);
    expect(buildLots(empty, p(true), { mix: false, released: [] })[0].ids.sort()).toEqual(["ana", "ben"]);
  });
});

describe("the list of groups", () => {
  it("shows every group whatever was replied, those with people to seat first", () => {
    const people = seatPeople([
      g("a", "Work", { rsvps: null }), g("b", "Work", { rsvps: null }), g("c", "Work", { rsvps: { status: "declined" } }),
      g("d", "Family"), g("e", "Family", { rsvps: null }), g("f", "Gone", { rsvps: { status: "declined" } }),
    ], [], ["Maya", "Daniel"]);
    expect(seatGroups(people)).toEqual([
      { name: "Family", ids: ["d", "e"], counted: ["d"] },
      { name: "Work", ids: ["a", "b"], counted: [] },
    ]);
  });
});

describe("someone in several groups", () => {
  const more = (...names: string[]) => ({ groups: names.map((name) => ({ name })) });
  const lotOf = (lots: { ids: string[] }[], id: string) => lots.find((l) => l.ids.includes(id))!.ids;
  const build = (guests: G[], max = 8, mix = false) =>
    buildLots({ ...empty, maxPerTable: max }, seatPeople(guests, [], [null, null]), { mix, released: [] });
  const six = (prefix: string, group: string) => ids(6).map((id) => g(prefix + id, group));

  it("has a main group first, then the others, each once", () => {
    const p = seatPeople([g("ana", "Family", more("Friends", "Family")), g("ben", null, more("Work"))], [], [null, null]);
    expect(p.get("ana")).toMatchObject({ group: "Family", groups: ["Family", "Friends"] });
    expect(p.get("ben")).toMatchObject({ group: "Work", groups: ["Work"] });
  });
  it("sits with the main group when it makes a table", () => {
    const lots = build([...six("f", "Family"), ...six("w", "Work"), g("ana", "Work", more("Family"))]);
    expect(lotOf(lots, "ana")).toContain("wp0");
  });
  it("sits with another of their groups when the main one is too small", () => {
    const lots = build([...six("f", "Family"), ...six("w", "Work"), g("ana", "Choir", more("Choir", "Work"))]);
    expect(lotOf(lots, "ana")).toContain("wp0");
    expect(lotOf(lots, "ana")).not.toContain("fp0");
  });
  it("joins the people of another group within a large main one", () => {
    const lots = build([...ids(10).map((id) => g(id, "Family")), ...["a", "b", "c", "d"].map((id) => g(id, "Family", more("Choir")))], 8);
    expect(lots).toHaveLength(2);
    expect(lotOf(lots, "a")).toEqual(expect.arrayContaining(["b", "c", "d"]));
  });
  it("a party too small joins the one where someone knows them", () => {
    const lots = build([...ids(7).map((id) => g(id, "Family")), ...six("w", "Work"), g("a", "Choir"), g("b", "Choir", more("Work"))], 10);
    expect(lotOf(lots, "a")).toEqual(expect.arrayContaining(["b", "wp0"]));
  });
  it("counts as a neighbour who knows them", () => {
    const p = seatPeople([g("a", "Family", more("Choir")), g("b", "Work", more("Choir")), g("c", "Work"), g("d", "Family")], [], [null, null]);
    const tidy = tidyTable(table("t", ["b", "d", "c", "a"], { shape: "round" }), p, []);
    const beside = [nextChair(tidy, findSeat([tidy], "a")!.seat), previousChair(tidy, findSeat([tidy], "a")!.seat)].map((i) => (i == null ? null : tidy.seats[i]));
    expect(beside).toEqual(expect.arrayContaining(["b", "d"]));
  });
});

describe("the tables", () => {
  let n = 0;
  const make = (tables: readonly SeatTable[], shape: "round" | "rect", capacity: number) =>
    createTable({ tables: [...tables], elements: [] }, { id: `new-${n++}`, name: "New", shape, capacity });
  it("reuses an empty table that fits before adding one", () => {
    const plan = planOf([table("small", [null, null]), table("big", Array(10).fill(null)), table("fit", Array(4).fill(null))]);
    const [a, b] = fitLots([{ tableId: null, ids: ["a", "b", "c"] }, { tableId: null, ids: ids(11) }], plan, []);
    expect([a.emptyTableId, a.capacity]).toEqual(["fit", 4]);
    expect([b.emptyTableId, b.capacity, b.shape]).toEqual([null, 11, "round"]);
  });
  it("goes rectangular over twelve people, and refuses to go back", () => {
    const [l] = fitLots([{ tableId: null, ids: ids(13) }], empty, []);
    expect(l.shape).toBe("rect");
    expect(reshapeLot(l, "round").shape).toBe("rect");
    expect(reshapeLot({ tableId: null, ids: ["a"], shape: "rect", capacity: 16 }, "round").capacity).toBe(12);
  });
  it("creates the plan: everyone has one chair, the kept ones did not move", () => {
    const start = planOf([table("h", ["couple-1", "couple-2", null], { isHead: true }), table("t", [null, "eve", null, null])]);
    const plan = applyLots(buildLots(start, people, { mix: false, released: [] }), start, people, [], make);
    expect(toSeat(plan, people)).toEqual([]);
    const all = plan.tables.flatMap(seatedAt);
    expect(new Set(all).size).toBe(all.length);
    expect(findSeat(plan.tables, "eve")).toMatchObject({ seat: 1, table: { id: "t" } });
    expect(plan.tables[0].seats).toEqual(["couple-1", "couple-2", null]);
  });
  it("makes room beside a guest who is no longer coming", () => {
    const start = planOf([table("t", ["noe", "eve"])]);
    const plan = applyLots([{ tableId: "t", ids: ["noe", "eve", "fay"] }], start, people, [], make);
    expect(seatedAt(plan.tables[0])).toHaveLength(3);
  });
  it("sits the couple in the middle, each family on its side", () => {
    const h = arrangeHead(table("h", ["mum", "wit", "couple-1", "couple-2", "dad", null], { shape: "rect", oneSide: true, isHead: true }), people);
    const at = (id: string) => h.seats.indexOf(id);
    expect(at("couple-2")).toBe(at("couple-1") + 1);
    expect(at("mum")).toBeLessThan(at("couple-1"));
    expect(at("wit")).toBeGreaterThan(at("couple-2"));
    expect(h.locked[at("couple-1")]).toBe(true);
    expect(seatedAt(h)).toHaveLength(5);
  });
});

describe("room and ceremony", () => {
  it("warns about a table near a door or on the way to the bar", () => {
    const at = (x: number, y: number) => ({ ...table("t", Array(8).fill(null)), x, y });
    const el = (kind: "dance" | "bar" | "exit", x: number, y: number) => ({ id: kind, kind, x, y, rotation: 0 });
    const room = [el("dance", 50, 50), el("bar", 50, 95), el("exit", 5, 5)];
    expect(roomIssue(at(12, 12), room)).toEqual({ kind: "draught", element: "exit" });
    expect(roomIssue(at(50, 72), room)).toEqual({ kind: "path", element: "bar" });
    expect(roomIssue(at(85, 30), room)).toBeNull();
  });
  it("spreads new tables", () => {
    const one = createTable(empty, { id: "1", name: "1", capacity: 8 });
    const two = createTable(planOf([one]), { id: "2", name: "2", capacity: 8 });
    expect([two.x, two.y]).not.toEqual([one.x, one.y]);
    expect(freeChairs(two)).toBe(8);
  });
  it("counts rows and spare chairs", () => {
    expect(ceremonyRows(83, 5)).toEqual({ rows: 9, installed: 90, spare: 7 });
    expect(ceremonyRows(0, 5)).toEqual({ rows: 0, installed: 0, spare: 0 });
  });
});

describe("the database", () => {
  const row = { name: "T", capacity: 3, shape: "round", is_head: false, x_pct: 10, y_pct: 20 };
  const rows: SeatingRows = {
    tables: [{ id: "t", ...row }, { id: "u", ...row, capacity: 1 }],
    guests: [{ id: "a", seating_table_id: "t", seat_index: 2, seat_locked: true }, { id: "b", seating_table_id: "t" }, { id: "c", seating_table_id: "u" }, { id: "d", seating_table_id: "u" }, { id: "e" }],
    couple: [{ partner: 1, seating_table_id: "t", seat_index: 0, seat_locked: false }],
    wishes: [{ guest_a: "a", guest_b: "b", kind: "near" }],
    elements: [{ id: "x", kind: "bar", x_pct: 1, y_pct: 2, rotation: 0 }],
    maxPerTable: null,
  };
  it("reads chairs, and gives one to guests who only had a table", () => {
    const plan = planFromRows(rows);
    expect(plan.tables[0].seats).toEqual(["couple-1", "b", "a"]);
    expect(plan.tables[1].seats).toEqual(["c", "d"]);
    expect(plan.maxPerTable).toBe(8);
  });
  it("sends only the seats that changed", () => {
    const plan = planFromRows(rows);
    expect(planChange(storedFromRows(rows), plan).guests.map((x) => x.id)).toEqual(["b", "c", "d"]);
    const stored = storedFromPlan(plan);
    expect(planChange(stored, plan).guests).toEqual([]);
    const next = { ...plan, tables: vacate(plan.tables, ["a"]).filter((t) => t.id === "t") };
    const change = planChange(stored, next);
    expect(change.tables_deleted).toEqual(["u"]);
    expect(change.guests).toContainEqual({ id: "a", table: null, seat: null, locked: false });
    expect(change.couple).toEqual([{ partner: 1, table: "t", seat: 0, locked: false }]);
  });
});
