/**
 * The seating plan's rules: chairs around a table, who sits well next to
 * whom, how Union groups people into tables, and what is worth warning about.
 * Pure and deterministic, so the screens stay thin and the native app can
 * reuse it. Spec: docs/specs/175 (prototype.html is the reference).
 *
 * Nothing here returns text: `SeatIssue` and `SeatReason` say what and who,
 * the screens put it in words in the couple's language.
 */

export type SeatStatus = "attending" | "maybe" | "pending" | "declined";
export type TableShape = "round" | "rect";

/** The couple are not guests: they sit under these two ids. */
export const COUPLE_IDS = ["couple-1", "couple-2"] as const;
export const isCouple = (id: string) => (COUPLE_IDS as readonly string[]).includes(id);

export const ROUND_MAX = 12;
export const RECT_MAX = 20;
export const chairLimit = (shape: TableShape) => (shape === "round" ? ROUND_MAX : RECT_MAX);

export type SeatPerson = {
  id: string;
  /** Short and unique in this wedding: what a chair shows. */
  name: string;
  fullName: string;
  status: SeatStatus;
  /** Whether they are to be seated: coming, or a reply the couple counts. */
  counted: boolean;
  partnerId: string | null;
  /** Partners and their children under 18 share one: they stay together. */
  household: string;
  isChild: boolean;
  /** Parents, or children, outside the household (grown-up children). */
  relatives: string[];
  /** Their main group, and all of them (the main one first). */
  group: string | null;
  groups: string[];
  /** What they do at the wedding, free text on their record ("Witness"). */
  role: string | null;
  /** Their family tie to the couple, and to whom. Not a role: a sister can
   *  also be a witness. */
  tie: CoupleTie | null;
};
export const COUPLE_TIES = ["parent", "sibling", "grandparent", "child", "family"] as const;
export type CoupleTie = { kind: (typeof COUPLE_TIES)[number]; to: "one" | "two" | "both" };

/** The tie on a guest's record, or null when there is none. */
export function coupleTie(g: { couple_tie?: string | null; couple_tie_to?: string | null }): CoupleTie | null {
  const kind = COUPLE_TIES.find((k) => k === g.couple_tie);
  const to = (["one", "two", "both"] as const).find((x) => x === g.couple_tie_to);
  return kind && to ? { kind, to } : null;
}
/** Which open replies count as "to seat", besides those coming. */
export type SeatCounts = { maybe: boolean; pending: boolean };
export type People = ReadonlyMap<string, SeatPerson>;

export type SeatTable = {
  id: string;
  name: string;
  shape: TableShape;
  /** Rectangular tables: a chair at both ends; chairs on one side only. */
  ends: boolean;
  oneSide: boolean;
  isHead: boolean;
  x: number;
  y: number;
  rotation: number;
  note: string;
  /** One entry per chair, clockwise; `locked` runs alongside. */
  seats: (string | null)[];
  locked: boolean[];
};

export type WishKind = "near" | "apart" | "split";
/** 'split' silences the warning about partners the couple chose to separate. */
export type SeatWish = { a: string; b: string; kind: WishKind };

export type RoomElementKind =
  | "dance" | "bar" | "dj" | "buffet" | "toilets" | "entrance" | "exit" | "smoking" | "kitchen";
export type RoomElement = { id: string; kind: RoomElementKind; x: number; y: number; rotation: number };

export type SeatingPlan = {
  tables: SeatTable[];
  wishes: SeatWish[];
  elements: RoomElement[];
  /** The most people Union puts at one table. */
  maxPerTable: number;
};

// ---------- people ----------

type GuestLike = {
  id: string;
  first_name: string;
  last_name?: string | null;
  age_years?: number | null;
  guest_group?: string | null;
  role?: string | null;
  couple_tie?: string | null;
  couple_tie_to?: string | null;
  groups?: { name: string }[];
  rsvps?: { status?: string | null } | null;
};
type RelationLike = { from_guest: string; to_guest: string; kind: string };

const CHILD_AGE = 18;

/** Everyone who can hold a chair: the couple first, then the guests. */
export function seatPeople(
  guests: readonly GuestLike[],
  relations: readonly RelationLike[],
  couple: readonly [string | null | undefined, string | null | undefined],
  counts: SeatCounts = { maybe: false, pending: false },
): Map<string, SeatPerson> {
  const byId = new Map(guests.map((g) => [g.id, g]));
  const partner = new Map<string, string>();
  const home = new Map(guests.map((g) => [g.id, g.id]));
  const root = (id: string): string => {
    const up = home.get(id)!;
    return up === id ? id : root(up);
  };
  const relatives = new Map<string, Set<string>>();
  const isChild = (id: string) => {
    const age = byId.get(id)?.age_years;
    return age != null && age < CHILD_AGE;
  };
  for (const r of relations) {
    if (!byId.has(r.from_guest) || !byId.has(r.to_guest)) continue;
    if (r.kind === "partner_of") {
      if (partner.has(r.from_guest) || partner.has(r.to_guest)) continue;
      partner.set(r.from_guest, r.to_guest);
      partner.set(r.to_guest, r.from_guest);
      home.set(root(r.from_guest), root(r.to_guest));
    }
  }
  for (const r of relations) {
    if (r.kind !== "parent_of" || !byId.has(r.from_guest) || !byId.has(r.to_guest)) continue;
    if (isChild(r.to_guest)) home.set(root(r.to_guest), root(r.from_guest));
    for (const [a, b] of [[r.from_guest, r.to_guest], [r.to_guest, r.from_guest]]) {
      if (!relatives.has(a)) relatives.set(a, new Set());
      relatives.get(a)!.add(b);
    }
  }

  const people = new Map<string, SeatPerson>();
  COUPLE_IDS.forEach((id, i) => {
    const name = couple[i]?.trim();
    if (!name) return;
    const other = COUPLE_IDS[1 - i];
    people.set(id, {
      id, name, fullName: name, status: "attending", counted: true, household: "couple", isChild: false,
      partnerId: couple[1 - i]?.trim() ? other : null, relatives: [], group: null, groups: [], role: null, tie: null,
    });
  });

  // "Camille", or "Camille D." when two guests share the first name, or the
  // whole name when that is still not enough.
  const count = (names: string[]) => {
    const m = new Map<string, number>();
    names.forEach((n) => m.set(n.toLowerCase(), (m.get(n.toLowerCase()) ?? 0) + 1));
    return m;
  };
  const first = (g: GuestLike) => g.first_name.trim();
  const initial = (g: GuestLike) => {
    const last = g.last_name?.trim();
    return last ? `${first(g)} ${last[0].toUpperCase()}.` : first(g);
  };
  const full = (g: GuestLike) => [first(g), g.last_name?.trim()].filter(Boolean).join(" ");
  const firsts = count(guests.map(first).concat([...people.values()].map((p) => p.name)));
  const initials = count(guests.map(initial));
  for (const g of guests) {
    const name =
      firsts.get(first(g).toLowerCase()) === 1 ? first(g)
      : initials.get(initial(g).toLowerCase()) === 1 ? initial(g)
      : full(g);
    const reply = g.rsvps?.status;
    const status: SeatStatus = reply === "attending" || reply === "maybe" || reply === "declined" ? reply : "pending";
    const groups = [...new Set([g.guest_group, ...(g.groups ?? []).map((x) => x.name)])].filter((x) => !!x) as string[];
    people.set(g.id, {
      id: g.id,
      name,
      fullName: full(g),
      status,
      counted: status === "attending" || (status !== "declined" && counts[status]),
      partnerId: partner.get(g.id) ?? null,
      household: root(g.id),
      isChild: isChild(g.id),
      relatives: [...(relatives.get(g.id) ?? [])].filter((r) => root(r) !== root(g.id)),
      group: groups[0] ?? null,
      groups,
      role: g.role?.trim() || null,
      tie: coupleTie(g),
    });
  }
  return people;
}

/** People of the same household side by side in one list. */
export function households(people: People, ids: readonly string[]): string[][] {
  const by = new Map<string, string[]>();
  for (const id of ids) {
    const p = people.get(id);
    if (!p) continue;
    if (!by.has(p.household)) by.set(p.household, []);
    by.get(p.household)!.push(id);
  }
  return [...by.values()];
}

/**
 * How close someone is to the couple, from their family tie and their role:
 * -1 the couple, 0 parents, 1 witnesses, 2 family, 3 another role, 4 neither.
 * The closest of the two wins. Family words typed as a role still count.
 */
export function closeness(p: SeatPerson): number {
  if (isCouple(p.id)) return -1;
  const tie = !p.tie ? 4 : p.tie.kind === "parent" ? 0 : 2;
  return Math.min(tie, roleRank(p));
}

function roleRank(p: SeatPerson): number {
  const role = p.role?.toLowerCase();
  if (!role) return 4;
  if (/grand/.test(role)) return 2;
  if (/m[èe]re|p[èe]re|parent|mother|father|\b(mum|mom|dad|maman|papa)\b/.test(role)) return 0;
  if (/t[ée]moin|witness|best man|best woman|maid|matron/.test(role)) return 1;
  if (/fr[èe]re|s(œ|oe)ur|brother|sister|sibling/.test(role)) return 2;
  return 3;
}

/** Whose side they are on, from their tie or a role that names a partner
 *  ("Witness of Inès"): 0, 1, or null. */
function sideOf(p: SeatPerson, people: People): 0 | 1 | null {
  if (p.tie && p.tie.to !== "both") return p.tie.to === "one" ? 0 : 1;
  const role = p.role?.toLowerCase() ?? "";
  for (const i of [0, 1] as const) {
    const name = people.get(COUPLE_IDS[i])?.name.toLowerCase();
    if (name && role.includes(name)) return i;
  }
  return null;
}

/** People without a group whose partner or family already has one. */
export function groupHints(
  people: People,
): { id: string; group: string; from: string; partner: boolean }[] {
  const out: { id: string; group: string; from: string; partner: boolean }[] = [];
  const all = [...people.values()];
  for (const p of all) {
    if (p.group || isCouple(p.id) || !p.counted) continue;
    const from =
      (p.partnerId ? people.get(p.partnerId) : undefined)?.group
        ? people.get(p.partnerId!)
        : all.find((o) => o.id !== p.id && o.group && (o.household === p.household || p.relatives.includes(o.id)));
    if (from?.group) out.push({ id: p.id, group: from.group, from: from.id, partner: from.id === p.partnerId });
  }
  return out;
}

// ---------- the chairs of a table ----------

export type Chair = { side: "round" | "top" | "right" | "bottom" | "left"; row: number };

/** Chairs clockwise from the top, so the next chair is on a guest's left. */
export function chairsOf(t: Pick<SeatTable, "shape" | "ends" | "oneSide" | "seats">): Chair[] {
  const cap = t.seats.length;
  if (t.shape === "round") return t.seats.map((_, row) => ({ side: "round", row }));
  const ends = t.ends && !t.oneSide && cap > 3;
  const along = cap - (ends ? 2 : 0);
  const right = t.oneSide ? along : Math.ceil(along / 2);
  const out: Chair[] = [];
  if (ends) out.push({ side: "top", row: 0 });
  for (let row = 0; row < right; row++) out.push({ side: "right", row });
  if (ends) out.push({ side: "bottom", row: 0 });
  for (let row = along - right - 1; row >= 0; row--) out.push({ side: "left", row });
  return out;
}

/** Rows of chairs along a rectangular table. */
export const chairRows = (t: Pick<SeatTable, "shape" | "ends" | "oneSide" | "seats">) =>
  Math.max(0, ...chairsOf(t).filter((c) => c.side === "right" || c.side === "left").map((c) => c.row)) + 1;

export function nextChair(t: SeatTable, i: number): number | null {
  const cap = t.seats.length;
  if (cap < 2) return null;
  const j = (i + 1) % cap;
  if (t.shape === "round") return j;
  const chairs = chairsOf(t);
  const [a, b] = [chairs[i], chairs[j]];
  if (a.side === b.side) return j === i + 1 ? j : null;
  const corner = (c: Chair) => c.side === "top" || c.side === "bottom";
  return corner(a) || corner(b) ? j : null;
}
export function previousChair(t: SeatTable, i: number): number | null {
  const j = (i + t.seats.length - 1) % t.seats.length;
  return nextChair(t, j) === i ? j : null;
}
/** The chair across a rectangular table. */
export function facingChair(t: SeatTable, i: number): number | null {
  const chairs = chairsOf(t);
  const { side, row } = chairs[i];
  const across = side === "left" ? "right" : side === "right" ? "left" : null;
  const j = across ? chairs.findIndex((c) => c.side === across && c.row === row) : -1;
  return j < 0 ? null : j;
}
const besides = (t: SeatTable, i: number) =>
  [...new Set([previousChair(t, i), nextChair(t, i)])].filter((j): j is number => j != null);
const sitter = (t: SeatTable, i: number | null) => (i == null ? null : t.seats[i]);

export const seatedAt = (t: SeatTable) => t.seats.filter((s): s is string => s != null);
export const freeChairs = (t: SeatTable) => t.seats.length - seatedAt(t).length;

export function findSeat(tables: readonly SeatTable[], id: string): { table: SeatTable; seat: number } | null {
  for (const table of tables) {
    const seat = table.seats.indexOf(id);
    if (seat >= 0) return { table, seat };
  }
  return null;
}

/** Coming and without a chair: the couple first, then in list order. */
export function toSeat(plan: SeatingPlan, people: People): string[] {
  const seated = new Set(plan.tables.flatMap(seatedAt));
  return [...people.values()].filter((p) => p.counted && !seated.has(p.id)).map((p) => p.id);
}

/** Adds or removes chairs; an occupied chair is never removed. */
export function resizeTable(t: SeatTable, capacity: number): SeatTable {
  const seats = [...t.seats];
  const locked = [...t.locked];
  while (seats.length < capacity) {
    seats.push(null);
    locked.push(false);
  }
  while (seats.length > capacity) {
    const i = seats.lastIndexOf(null);
    if (i < 0) break;
    seats.splice(i, 1);
    locked.splice(i, 1);
  }
  return { ...t, seats, locked };
}

export function vacate(tables: readonly SeatTable[], ids: readonly string[]): SeatTable[] {
  return tables.map((t) => {
    if (!t.seats.some((s) => s && ids.includes(s))) return t;
    const gone = t.seats.map((s) => s != null && ids.includes(s));
    return {
      ...t,
      seats: t.seats.map((s, i) => (gone[i] ? null : s)),
      locked: t.locked.map((l, i) => l && !gone[i]),
    };
  });
}

// ---------- who sits well next to whom ----------

export const hasWish = (wishes: readonly SeatWish[], kind: WishKind, a: string, b: string) =>
  a !== b && wishes.some((w) => w.kind === kind && ((w.a === a && w.b === b) || (w.a === b && w.b === a)));

/** Every group with who is in it, whatever they replied: who knows whom does
 *  not depend on it. Only those who declined are left out. The groups with the
 *  most people to seat come first. */
export function seatGroups(people: People): { name: string; ids: string[]; counted: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const p of people.values()) {
    if (isCouple(p.id) || p.status === "declined") continue;
    for (const g of p.groups) groups.set(g, [...(groups.get(g) ?? []), p.id]);
  }
  return [...groups]
    .map(([name, ids]) => ({ name, ids, counted: ids.filter((id) => people.get(id)!.counted) }))
    .sort((a, b) => b.counted.length - a.counted.length || b.ids.length - a.ids.length || a.name.localeCompare(b.name));
}

/** They know each other: at least one group in common, main or not. */
export const sameGroup = (a: SeatPerson, b: SeatPerson) => a.groups.some((g) => b.groups.includes(g));

function pairScore(people: People, wishes: readonly SeatWish[], a: string | null, b: string | null): number {
  const A = a ? people.get(a) : undefined;
  const B = b ? people.get(b) : undefined;
  if (!A || !B) return 0;
  let s = 0;
  if (A.partnerId === B.id) s += 12;
  else if (A.household === B.household) s += A.isChild !== B.isChild ? 7 : 3;
  else if (A.relatives.includes(B.id)) s += 3;
  if (hasWish(wishes, "near", A.id, B.id)) s += 9;
  if (hasWish(wishes, "apart", A.id, B.id)) s -= 30;
  if (sameGroup(A, B)) s += 1.5;
  return s;
}

/** Neighbours count fully, the person across the table a fifth. */
export function tableScore(t: SeatTable, people: People, wishes: readonly SeatWish[]): number {
  return t.seats.reduce<number>(
    (sum, id, i) =>
      sum +
      pairScore(people, wishes, id, sitter(t, nextChair(t, i))) +
      pairScore(people, wishes, id, sitter(t, facingChair(t, i))) * 0.2,
    0,
  );
}

/**
 * Swaps chairs while the table gets better. Locked chairs never move; with
 * `only`, neither does anyone who is not in it.
 */
export function tidyTable(
  table: SeatTable,
  people: People,
  wishes: readonly SeatWish[],
  only?: ReadonlySet<string>,
): SeatTable {
  const t = { ...table, seats: [...table.seats] };
  const free = (i: number) => {
    const id = t.seats[i];
    return !t.locked[i] && (!only || id == null || only.has(id));
  };
  const swap = (i: number, j: number) => {
    [t.seats[i], t.seats[j]] = [t.seats[j], t.seats[i]];
  };
  let best = tableScore(t, people, wishes);
  for (let pass = 0, moved = true; moved && pass < 14; pass++) {
    moved = false;
    for (let i = 0; i < t.seats.length; i++)
      for (let j = i + 1; j < t.seats.length; j++) {
        if (t.seats[i] === t.seats[j] || !free(i) || !free(j)) continue;
        swap(i, j);
        const score = tableScore(t, people, wishes);
        if (score > best + 0.01) {
          best = score;
          moved = true;
        } else swap(i, j);
      }
  }
  return t;
}

/** Seats people on the free chairs, best neighbours first; nobody already
 *  there moves. The caller makes sure there is room. */
export function seatAt(t: SeatTable, ids: readonly string[], people: People, wishes: readonly SeatWish[]): SeatTable {
  const seats = [...t.seats];
  for (const id of ids) {
    const i = seats.indexOf(null);
    if (i < 0) break;
    seats[i] = id;
  }
  return tidyTable({ ...t, seats }, people, wishes, new Set(ids));
}

// ---------- what to tell the couple ----------

export type SeatIssue =
  | { kind: "apart"; a: string; b: string }
  | { kind: "childAlone"; a: string }
  | { kind: "coupleTables"; a: string; b: string }
  /** `b` has no chair at all. */
  | { kind: "partnerUnseated"; a: string; b: string }
  | { kind: "coupleNotSideBySide"; a: string; b: string };

export function tableIssues(t: SeatTable, plan: SeatingPlan, people: People): SeatIssue[] {
  const out: SeatIssue[] = [];
  const here = new Set(seatedAt(t));
  t.seats.forEach((id, i) => {
    const p = id ? people.get(id) : undefined;
    if (!p || p.status === "declined") return;
    const q = p.partnerId ? people.get(p.partnerId) : undefined;
    if (q && q.status !== "declined" && !hasWish(plan.wishes, "split", p.id, q.id)) {
      if (!here.has(q.id)) {
        if (!findSeat(plan.tables, q.id)) {
          if (q.counted) out.push({ kind: "partnerUnseated", a: p.id, b: q.id });
        } else if (p.id < q.id) out.push({ kind: "coupleTables", a: p.id, b: q.id });
      } else if (p.id < q.id) {
        // Parents around their child is fine; so is facing each other.
        const kid = [...here].some((x) => people.get(x)?.isChild && people.get(x)?.household === p.household);
        const near = besides(t, i).some((j) => t.seats[j] === q.id) || sitter(t, facingChair(t, i)) === q.id;
        if (!near && !kid) out.push({ kind: "coupleNotSideBySide", a: p.id, b: q.id });
      }
    }
    if (p.isChild) {
      const parents = [...people.values()].filter((x) => x.household === p.household && !x.isChild && x.status !== "declined");
      if (parents.length && !parents.some((x) => here.has(x.id))) out.push({ kind: "childAlone", a: p.id });
    }
  });
  for (const w of plan.wishes) if (w.kind === "apart" && here.has(w.a) && here.has(w.b)) out.push({ kind: "apart", a: w.a, b: w.b });
  const order: SeatIssue["kind"][] = ["apart", "childAlone", "coupleTables", "partnerUnseated", "coupleNotSideBySide"];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

export type SeatReason =
  | { kind: "apart" | "partner" | "near" | "child" | "parent" | "family" | "group"; who: string; place: "beside" | "facing" | null }
  | { kind: "ownTable" }
  | { kind: "role" };

/**
 * Why someone fits (or not) at a table, or on one chair of it: the strongest
 * fact on record, with its weight. Negative means "keep apart".
 */
export function seatReason(
  id: string,
  t: SeatTable,
  seat: number | null,
  people: People,
  wishes: readonly SeatWish[],
): { reason: SeatReason | null; weight: number } {
  const p = people.get(id);
  let best: { reason: SeatReason | null; weight: number } = { reason: null, weight: 0 };
  if (!p) return best;
  const offer = (reason: SeatReason, weight: number) => {
    if (weight > best.weight) best = { reason, weight };
  };
  if (t.isHead) {
    const rank = closeness(p);
    if (rank < 0) offer({ kind: "ownTable" }, 60);
    else if (rank < 4) offer({ kind: "role" }, [26, 24, 17, 10][rank]);
  }
  const beside = seat == null ? [] : besides(t, seat).map((j) => t.seats[j]);
  const facing = seat == null ? null : sitter(t, facingChair(t, seat));
  for (const other of seatedAt(t)) {
    const o = people.get(other);
    if (!o || other === id) continue;
    if (hasWish(wishes, "apart", id, other)) return { reason: { kind: "apart", who: other, place: null }, weight: -50 };
    const place = beside.includes(other) ? "beside" : facing === other ? "facing" : null;
    const near = place === "beside";
    if (p.partnerId === other) offer({ kind: "partner", who: other, place }, near ? 30 : 20);
    else if (hasWish(wishes, "near", id, other)) offer({ kind: "near", who: other, place }, near ? 28 : 18);
    else if (p.household === o.household)
      offer({ kind: p.isChild && !o.isChild ? "child" : o.isChild && !p.isChild ? "parent" : "family", who: other, place }, near ? 16 : 14);
    else if (p.relatives.includes(other)) offer({ kind: "family", who: other, place }, near ? 15 : 13);
    else if (sameGroup(p, o)) offer({ kind: "group", who: other, place }, near ? 8 : 5);
  }
  return best;
}

// ---------- who with whom, before any table exists ----------

/** People who will share a table. `tableId` when that table already has
 *  people Union must leave there. */
export type SeatLot = {
  ids: string[];
  tableId: string | null;
  /** Set by fitLots: an empty table of the plan it will take. */
  emptyTableId?: string | null;
  shape?: TableShape;
  capacity?: number;
};

export type LotOptions = {
  /** Groups mixed at each table rather than kept together. */
  mix: boolean;
  /** Tables the couple released: only their locked chairs stay. */
  released: readonly string[];
};

/** Who stays put at a table while Union recomposes the rest. */
export function keptAt(t: SeatTable, released: readonly string[]): string[] {
  return t.seats.filter((id, i): id is string => id != null && (t.isHead || !released.includes(t.id) || t.locked[i]));
}
export const startedTables = (plan: SeatingPlan) => plan.tables.filter((t) => !t.isHead && seatedAt(t).length > 0);

/** Everyone Union may place: those without a chair, and those at a released table. */
export function lotPool(plan: SeatingPlan, people: People, released: readonly string[]): string[] {
  const loose = startedTables(plan).flatMap((t) => {
    const kept = keptAt(t, released);
    return seatedAt(t).filter((id) => !kept.includes(id) && people.get(id)?.status !== "declined");
  });
  return [...toSeat(plan, people), ...loose];
}

/** This many people or fewer do not make a table of their own. */
const SMALL_LOT = 4;

export const lotClash = (a: readonly string[], b: readonly string[], wishes: readonly SeatWish[]) =>
  a.some((x) => b.some((y) => hasWish(wishes, "apart", x, y)));
export const lotWishes = (a: readonly string[], b: readonly string[], wishes: readonly SeatWish[]) =>
  a.reduce((n, x) => n + b.filter((y) => hasWish(wishes, "near", x, y)).length, 0);

/**
 * Puts everyone still to seat into lots of at most `maxPerTable`: households
 * whole, groups together (or mixed), wishes respected, guests without a group
 * last. Someone in several groups goes with their main one, unless it is too
 * small for a table; their other groups then decide between tables. It never
 * proposes a table for people it had to keep apart.
 */
export function buildLots(plan: SeatingPlan, people: People, { mix, released }: LotOptions): SeatLot[] {
  const { wishes, maxPerTable: max } = plan;
  const lots: SeatLot[] = startedTables(plan)
    .map((t) => ({ tableId: t.id, ids: keptAt(t, released) }))
    .filter((l) => l.ids.length > 0);
  const capOf = (l: SeatLot) => (l.tableId ? plan.tables.find((t) => t.id === l.tableId)!.seats.length : max);
  const room = (l: SeatLot) => capOf(l) - l.ids.length;
  const groupsOf = (u: readonly string[]) => [
    ...new Set([...u.flatMap((id) => people.get(id)?.group ?? []), ...u.flatMap((id) => people.get(id)?.groups ?? [])]),
  ];
  /** How many people there share one of these groups. */
  const inGroups = (groups: readonly string[], l: SeatLot) =>
    l.ids.filter((id) => people.get(id)?.groups.some((g) => groups.includes(g))).length;
  const add = (u: readonly string[], l?: SeatLot) => {
    if (l) l.ids.push(...u);
    else lots.push({ tableId: null, ids: [...u] });
  };
  const best = (u: readonly string[], among: SeatLot[], score: (l: SeatLot) => number) =>
    among
      .filter((l) => room(l) >= u.length && !lotClash(u, l.ids, wishes))
      .map((l) => [score(l), l] as const)
      .sort((a, b) => b[0] - a[0])[0]?.[1];

  const units = households(people, lotPool(plan, people, released))
    // A family larger than any table has to be cut somewhere.
    .flatMap((u) => (u.length <= RECT_MAX ? [u] : Array.from({ length: Math.ceil(u.length / max) }, (_, i) => u.slice(i * max, (i + 1) * max))))
    .sort((a, b) => b.length - a.length);
  const known = units.filter((u) => groupsOf(u).length);
  const lost = units.filter((u) => !groupsOf(u).length);

  if (mix) {
    const spare = lots.reduce((n, l) => n + Math.max(0, room(l)), 0);
    const extra = Math.ceil(Math.max(0, units.flat().length - spare) / max);
    for (let i = 0; i < extra; i++) lots.push({ tableId: null, ids: [] });
    // Two to four of a group at a table: nobody alone, nobody in a clan.
    for (const u of known)
      add(u, best(u, lots, (l) => {
        const n = inGroups(groupsOf(u), l) + u.length;
        return lotWishes(u, l.ids, wishes) * 25 + (n < 2 ? 0 : n < 4 ? 6 : 4 - 3 * n) + room(l) * 0.8;
      }));
  } else {
    const byGroup = new Map<string, string[][]>();
    const size = new Map<string, number>();
    for (const u of [...known, ...lots.map((l) => l.ids)])
      for (const id of u) {
        const g = people.get(id)?.group;
        if (g) size.set(g, (size.get(g) ?? 0) + 1);
      }
    const sizeOf = (g: string) => size.get(g) ?? 0;
    for (const u of known) {
      const groups = groupsOf(u);
      const g = sizeOf(groups[0]) > SMALL_LOT ? groups[0] : groups.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a));
      byGroup.set(g, [...(byGroup.get(g) ?? []), u]);
    }
    for (const [g, us] of [...byGroup].sort((a, b) => b[1].flat().length - a[1].flat().length)) {
      // First the chairs left where the group already sits.
      const rest = us.filter((u) => {
        const l = best(u, lots.filter((x) => x.tableId && inGroups([g], x)), (x) => inGroups(groupsOf(u), x) + lotWishes(u, x.ids, wishes) * 9);
        if (l) add(u, l);
        return !l;
      });
      if (!rest.length) continue;
      const others = (u: readonly string[]) => groupsOf(u).filter((x) => x !== g);
      const spread = (order: string[][]) => {
        const mine: SeatLot[] = Array.from({ length: Math.ceil(rest.flat().length / max) }, () => ({ tableId: null, ids: [] }));
        const alone: SeatLot[] = [];
        for (const u of order) {
          const l = best(u, mine, (x) => lotWishes(u, x.ids, wishes) * 25 + inGroups(others(u), x) * 3 + room(x));
          if (l) add(u, l);
          else alone.push({ tableId: null, ids: [...u] });
        }
        return { lots: [...mine, ...alone], fits: !alone.length };
      };
      // Those who share a second group first, so that they end up together;
      // the largest households first when that leaves someone out.
      const linked = spread([...rest].sort((a, b) => Number(others(b).length > 0) - Number(others(a).length > 0)));
      lots.push(...(linked.fits ? linked : spread(rest)).lots);
    }
    // Four people or fewer do not make a table: join them to another lot,
    // where someone knows them if there is one.
    for (;;) {
      let join: { value: number; from: SeatLot; to: SeatLot } | null = null;
      for (const from of lots)
        for (const to of lots) {
          if (from === to || from.tableId || !from.ids.length || from.ids.length > SMALL_LOT || from.ids.length > room(to) || lotClash(from.ids, to.ids, wishes)) continue;
          const known = from.ids.filter((id) => inGroups(people.get(id)?.groups ?? [], to)).length;
          const value = lotWishes(from.ids, to.ids, wishes) * 25 + known * 20 - to.ids.length - (to.tableId ? 3 : 0);
          if (!join || value > join.value) join = { value, from, to };
        }
      if (!join) break;
      join.to.ids.push(...join.from.ids);
      lots.splice(lots.indexOf(join.from), 1);
    }
  }
  // The couple without a chair of their own sit with their closest people;
  // the others where there is most room.
  const intimate = (l: SeatLot) => l.ids.filter((id) => closeness(people.get(id)!) < 3).length;
  for (const u of lost)
    add(u, best(u, lots, (l) => lotWishes(u, l.ids, wishes) * 25 + (u.some(isCouple) ? intimate(l) * 10 : 0) + room(l)));
  return lots.filter((l) => l.ids.length > 0);
}

/** Moves people to another lot (`to` null: a new one). */
export function moveInLots(lots: readonly SeatLot[], ids: readonly string[], from: number, to: number | null): SeatLot[] {
  const next = lots.map((l, i) => ({
    ...l,
    ids: i === from ? l.ids.filter((id) => !ids.includes(id)) : i === to ? [...l.ids, ...ids] : l.ids,
  }));
  if (to == null) next.push({ tableId: null, ids: [...ids] });
  return next.filter((l) => l.ids.length > 0);
}

/** Gives each lot its table: the one it is at, an empty one that fits, or a
 *  new one, with enough chairs. */
export function fitLots(lots: readonly SeatLot[], plan: SeatingPlan, released: readonly string[]): SeatLot[] {
  const taken = new Set(lots.map((l) => l.emptyTableId).filter(Boolean));
  return lots.map((l) => {
    const n = l.ids.length;
    if (l.capacity != null && l.capacity >= n) return l;
    let emptyTableId = l.emptyTableId ?? null;
    if (!l.tableId && !emptyTableId) {
      const free = plan.tables
        .filter((t) => !t.isHead && !keptAt(t, released).length && !taken.has(t.id) && t.seats.length >= n)
        .sort((a, b) => a.seats.length - b.seats.length)[0];
      emptyTableId = free?.id ?? null;
      if (free) taken.add(free.id);
    }
    const t = plan.tables.find((x) => x.id === (l.tableId ?? emptyTableId));
    const shape: TableShape = n > ROUND_MAX ? "rect" : (t?.shape ?? "round");
    const wanted = Math.max(t?.seats.length ?? plan.maxPerTable, n);
    return { ...l, emptyTableId, shape, capacity: Math.max(n, Math.min(chairLimit(shape), wanted)) };
  });
}

export function reshapeLot(l: SeatLot, shape: TableShape): SeatLot {
  if (shape === "round" && l.ids.length > ROUND_MAX) return l;
  return { ...l, shape, capacity: Math.min(chairLimit(shape), l.capacity ?? l.ids.length) };
}

/** Turns the lots into tables with everyone on a chair. */
export function applyLots(
  lots: readonly SeatLot[],
  plan: SeatingPlan,
  people: People,
  released: readonly string[],
  newTable: (tables: readonly SeatTable[], shape: TableShape, capacity: number) => SeatTable,
): SeatingPlan {
  let tables = plan.tables.map((t) => {
    if (t.isHead) return t;
    const kept = keptAt(t, released);
    return vacate([t], seatedAt(t).filter((id) => !kept.includes(id)))[0];
  });
  for (const l of fitLots(lots, plan, released)) {
    let t = tables.find((x) => x.id === (l.tableId ?? l.emptyTableId));
    if (!t) {
      t = newTable(tables, l.shape!, l.capacity!);
      tables = [...tables, t];
    }
    const already = seatedAt(t);
    const ids = l.ids.filter((id) => !already.includes(id));
    // A declined guest can still hold a chair here: make room beside them.
    const sized = resizeTable({ ...t, shape: l.shape! }, Math.max(l.capacity!, already.length + ids.length));
    const filled = seatAt(sized, ids, people, plan.wishes);
    tables = tables.map((x) => (x.id === filled.id ? filled : x));
  }
  return { ...plan, tables };
}

// ---------- the couple's table ----------

/** The couple in the middle facing the room, the others outwards by
 *  closeness, each family on its own side. The couple's chairs are locked. */
export function arrangeHead(t: SeatTable, people: People): SeatTable {
  const chairs = chairsOf(t);
  const front = chairs.flatMap((c, i) => (c.side === "right" || c.side === "round" ? [i] : []));
  const spare = chairs.map((_, i) => i).filter((i) => !front.includes(i));
  const here = seatedAt(t);
  const couple = COUPLE_IDS.filter((id) => here.includes(id));
  const rank = (id: string) => closeness(people.get(id)!);
  const others = households(people, here.filter((id) => !isCouple(id)))
    .sort((a, b) => Math.min(...a.map(rank)) - Math.min(...b.map(rank)))
    .flatMap((u) => [...u].sort((a, b) => rank(a) - rank(b)));
  const middle = Math.max(0, Math.floor(front.length / 2) - 1);
  const seats: (string | null)[] = t.seats.map(() => null);
  const locked = t.seats.map(() => false);
  couple.forEach((id, i) => {
    const chair = front[middle + i] ?? spare.shift()!;
    seats[chair] = id;
    locked[chair] = true;
  });
  const sides = [front.slice(0, middle).reverse(), front.slice(middle + couple.length)];
  const sideOfHome = new Map<string, number>();
  for (const id of others) {
    const p = people.get(id)!;
    const side = sideOfHome.get(p.household) ?? sideOf(p, people) ?? (sides[1].length > sides[0].length ? 1 : 0);
    sideOfHome.set(p.household, side);
    const chair = sides[side].shift() ?? sides[1 - side].shift() ?? spare.shift();
    if (chair != null) seats[chair] = id;
  }
  return { ...t, seats, locked };
}

// ---------- the room ----------

/** The room is drawn on this fixed grid, then scaled to the screen. */
export const ROOM = { width: 354, height: 620 } as const;
export const ROOM_ELEMENT_SIZE: Record<RoomElementKind, readonly [number, number]> = {
  dance: [116, 82], bar: [84, 30], dj: [48, 34], buffet: [96, 30], toilets: [64, 34],
  entrance: [60, 28], exit: [56, 28], smoking: [74, 38], kitchen: [74, 34],
};
type Point = readonly [number, number];
export const roomPoint = (o: { x: number; y: number }): Point => [(o.x / 100) * ROOM.width, (o.y / 100) * ROOM.height];

/** Width and height of a table on the grid, chairs included, before rotation. */
export function tableSize(t: Pick<SeatTable, "shape" | "ends" | "oneSide" | "seats">): Point {
  if (t.shape === "round") {
    const d = 36 + t.seats.length * 4.4;
    return [d, d];
  }
  return [52, chairRows(t) * 13 + (t.ends && !t.oneSide ? 30 : 12)];
}

/** Where people walk from the dance floor. */
const DESTINATIONS: readonly RoomElementKind[] = ["bar", "toilets", "smoking", "exit", "buffet"];
export function roomPaths(elements: readonly RoomElement[]): { to: RoomElement; from: Point; end: Point }[] {
  const dance = elements.find((e) => e.kind === "dance");
  if (!dance) return [];
  return elements.filter((e) => DESTINATIONS.includes(e.kind)).map((to) => ({ to, from: roomPoint(dance), end: roomPoint(to) }));
}
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function toSegment(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return distance(p, [a[0] + u * dx, a[1] + u * dy]);
}

export type RoomIssue = { kind: "draught" | "busy" | "loud" | "path"; element: RoomElementKind };
/** What is wrong with where a table stands; an estimate from the drawing. */
export function roomIssue(t: SeatTable, elements: readonly RoomElement[]): RoomIssue | null {
  const p = roomPoint(t);
  const radius = Math.max(...tableSize(t)) / 2;
  let found: RoomIssue | null = null;
  for (const e of elements) {
    const gap = distance(p, roomPoint(e)) - radius;
    if (["entrance", "exit", "smoking"].includes(e.kind) && gap < 42) return { kind: "draught", element: e.kind };
    if (["toilets", "bar", "kitchen", "buffet"].includes(e.kind) && gap < 34) found ??= { kind: "busy", element: e.kind };
    if (e.kind === "dj" && gap < 34) found ??= { kind: "loud", element: "dj" };
  }
  for (const { to, from, end } of roomPaths(elements))
    if (toSegment(p, from, end) < radius - 4) found ??= { kind: "path", element: to.kind };
  return found;
}

/** The clearest place left in the room. */
export function freeSpot(plan: Pick<SeatingPlan, "tables" | "elements">, probe?: SeatTable): { x: number; y: number } {
  const taken = [...plan.tables, ...plan.elements].map(roomPoint);
  let best = { x: 50, y: 50 };
  let score = -Infinity;
  for (let y = 14; y < 90; y += 9)
    for (let x = 16; x < 86; x += 10) {
      const here = roomPoint({ x, y });
      const clear = Math.min(160, ...taken.map((o) => distance(o, here)));
      const value = clear - (probe && roomIssue({ ...probe, x, y }, plan.elements) ? 60 : 0);
      if (value > score) [score, best] = [value, { x, y }];
    }
  return best;
}

export function createTable(
  plan: Pick<SeatingPlan, "tables" | "elements">,
  init: Partial<SeatTable> & { id: string; name: string; capacity: number },
): SeatTable {
  const { capacity, ...rest } = init;
  const t: SeatTable = {
    shape: "round", ends: false, oneSide: false, isHead: false, x: 50, y: 50, rotation: 0, note: "",
    seats: Array<string | null>(capacity).fill(null),
    locked: Array<boolean>(capacity).fill(false),
    ...rest,
  };
  return rest.x == null ? { ...t, ...freeSpot(plan, t) } : t;
}

// ---------- the ceremony ----------

/** Rows needed so everyone who may come has a chair. */
export function ceremonyRows(chairs: number, perSide: number) {
  const rows = Math.ceil(chairs / (2 * perSide));
  return { rows, installed: rows * 2 * perSide, spare: rows * 2 * perSide - chairs };
}

// ---------- the database ----------

export type SeatingRows = {
  tables: readonly {
    id: string; name: string; capacity: number; shape: string; is_head: boolean;
    x_pct: number; y_pct: number; ends?: boolean; one_side?: boolean; rotation?: number; note?: string | null;
  }[];
  guests: readonly { id: string; seating_table_id?: string | null; seat_index?: number | null; seat_locked?: boolean }[];
  couple: readonly { partner: number; seating_table_id: string; seat_index: number; seat_locked: boolean }[];
  wishes: readonly { guest_a: string; guest_b: string; kind: string }[];
  elements: readonly { id: string; kind: string; x_pct: number; y_pct: number; rotation: number }[];
  maxPerTable: number | null;
};

/**
 * The plan as stored. Someone given a table on their record but no chair
 * takes a free one; a table with more guests than chairs gets the missing
 * chairs, so nobody disappears from the plan.
 */
export function planFromRows(rows: SeatingRows): SeatingPlan {
  const tables = rows.tables.map((r): SeatTable => {
    const cap = Math.max(1, r.capacity);
    const seats = Array<string | null>(cap).fill(null);
    const locked = Array<boolean>(cap).fill(false);
    const waiting: string[] = [];
    const put = (id: string, i: number | null | undefined, lock?: boolean) => {
      if (i == null || i >= seats.length || seats[i] != null) waiting.push(id);
      else {
        seats[i] = id;
        locked[i] = !!lock;
      }
    };
    for (const c of rows.couple) if (c.seating_table_id === r.id) put(COUPLE_IDS[c.partner - 1], c.seat_index, c.seat_locked);
    for (const g of rows.guests) if (g.seating_table_id === r.id) put(g.id, g.seat_index, g.seat_locked);
    for (const id of waiting) {
      const i = seats.indexOf(null);
      if (i >= 0) seats[i] = id;
      else {
        seats.push(id);
        locked.push(false);
      }
    }
    return {
      id: r.id, name: r.name, seats, locked, isHead: r.is_head,
      shape: r.shape === "rect" || seats.length > ROUND_MAX ? "rect" : "round",
      ends: !!r.ends, oneSide: !!r.one_side, note: r.note ?? "",
      x: Number(r.x_pct), y: Number(r.y_pct), rotation: r.rotation ?? 0,
    };
  });
  return {
    tables,
    wishes: rows.wishes.map((w) => ({ a: w.guest_a, b: w.guest_b, kind: w.kind as WishKind })),
    elements: rows.elements.map((e) => ({ id: e.id, kind: e.kind as RoomElementKind, x: Number(e.x_pct), y: Number(e.y_pct), rotation: e.rotation })),
    maxPerTable: rows.maxPerTable ?? 8,
  };
}

type Place = { table: string; seat: number | null; locked: boolean };
/** What the database holds, to send only what changed. */
export type StoredSeating = { seats: ReadonlyMap<string, Place>; tables: readonly string[] };

export function storedFromRows(rows: SeatingRows): StoredSeating {
  const seats = new Map<string, Place>();
  for (const g of rows.guests)
    if (g.seating_table_id) seats.set(g.id, { table: g.seating_table_id, seat: g.seat_index ?? null, locked: !!g.seat_locked });
  return { seats, tables: rows.tables.map((t) => t.id) };
}
export function storedFromPlan(plan: SeatingPlan): StoredSeating {
  const seats = new Map<string, Place>();
  for (const t of plan.tables) t.seats.forEach((id, seat) => id && seats.set(id, { table: t.id, seat, locked: t.locked[seat] }));
  return { seats, tables: plan.tables.map((t) => t.id) };
}

/** What `save_seating_plan` takes to store a plan. Guests whose seat did not
 *  change are left out, so a change made elsewhere to them is not undone. */
export function planChange(stored: StoredSeating, plan: SeatingPlan) {
  const is = storedFromPlan(plan).seats;
  const changed = [...new Set([...stored.seats.keys(), ...is.keys()])].filter((id) => {
    const [a, b] = [stored.seats.get(id), is.get(id)];
    return !isCouple(id) && (a?.table !== b?.table || a?.seat !== b?.seat || a?.locked !== b?.locked);
  });
  const left = new Set(plan.tables.map((t) => t.id));
  return {
    max_per_table: plan.maxPerTable,
    tables: plan.tables.map((t, i) => ({
      id: t.id, name: t.name, shape: t.shape, capacity: t.seats.length, ends: t.ends, one_side: t.oneSide,
      is_head: t.isHead, x_pct: t.x, y_pct: t.y, rotation: t.rotation, note: t.note, sort_order: i,
    })),
    tables_deleted: stored.tables.filter((id) => !left.has(id)),
    guests: changed.map((id) => ({ id, table: is.get(id)?.table ?? null, seat: is.get(id)?.seat ?? null, locked: is.get(id)?.locked ?? false })),
    couple: COUPLE_IDS.flatMap((id, i) => (is.has(id) ? [{ partner: i + 1, ...is.get(id)! }] : [])),
    wishes: plan.wishes,
    elements: plan.elements.map((e) => ({ id: e.id, kind: e.kind, x_pct: e.x, y_pct: e.y, rotation: e.rotation })),
  };
}
