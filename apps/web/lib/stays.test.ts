import { describe, expect, it } from "vitest";
import {
  BED_KINDS, BED_SLEEPS, BED_SLEEPS_MAX, bedKind, bedNumbers, bedsCapacity, coupleLodgers, nextRoomName, partnersApart, roomNames, roomPlan, seatPeople, stayCapacity, stayPlan, stayRoom, staySpots, stayStatus,
} from "@union/shared";
import { stays as en } from "./i18n/dictionaries/stays.en";
import { stays as fr } from "./i18n/dictionaries/stays.fr";

const g = (id: string, extra: Record<string, unknown> = {}) => ({
  id, first_name: id, room_block_id: null as string | null, own_lodging: false, rsvps: { status: "attending" }, ...extra,
});
const planOf = (guests: ReturnType<typeof g>[], relations: { from_guest: string; to_guest: string; kind: string }[] = []) =>
  stayPlan(seatPeople(guests, relations, [null, null]), guests, ["inn", "home"]);

const family = [
  { from_guest: "ana", to_guest: "ben", kind: "partner_of" },
  { from_guest: "ana", to_guest: "kid", kind: "parent_of" },
  { from_guest: "ana", to_guest: "grown", kind: "parent_of" },
];

describe("partners who do not sleep together", () => {
  const apart = (ana: Record<string, unknown>, ben: Record<string, unknown>) => {
    const guests = [g("ben", ben), g("ana", ana), g("zoe")];
    return partnersApart(seatPeople(guests, family.slice(0, 1), [null, null]), guests).map((p) => [p.a, p.b, p.kind].join(" "));
  };
  const inn = { room_block_id: "inn" };

  it("tells two places, two rooms, or a bed of their own from one still to place", () => {
    expect(apart(inn, { room_block_id: "home" })).toEqual(["ben ana apart"]);
    expect(apart({ ...inn, stay_room_id: "r1" }, { ...inn, stay_room_id: "r2" })).toEqual(["ben ana apart"]);
    expect(apart(inn, { own_lodging: true })).toEqual(["ben ana apart"]);
    expect(apart(inn, {})).toEqual(["ben ana to_place"]);
    expect(apart({}, { own_lodging: true })).toEqual(["ben ana to_place"]);
    expect(apart({ ...inn, stay_room_id: "r1" }, inn)).toEqual(["ben ana to_place"]);
  });

  it("says nothing of two beds in one room, of nobody placed, or of someone who declined", () => {
    expect(apart({ ...inn, stay_room_id: "r1", stay_bed_id: "b1" }, { ...inn, stay_room_id: "r1", stay_bed_id: "b2" })).toEqual([]);
    expect([apart({}, {}), apart(inn, inn), apart({ own_lodging: true }, { own_lodging: true })]).toEqual([[], [], []]);
    expect(apart(inn, { rsvps: { status: "declined" } })).toEqual([]);
  });

  it("sees the couple as partners too", () => {
    const people = seatPeople([], [], ["Margot", "Arthur"]);
    const rows = [{ partner: 1, room_block_id: "inn", stay_room_id: "r1", stay_bed_id: null, own_lodging: false }];
    expect(partnersApart(people, coupleLodgers(rows))).toEqual([{ a: "couple-1", b: "couple-2", kind: "to_place" }]);
  });
});

describe("who sleeps where", () => {
  it("keeps a couple and their young child together, not a grown-up child", () => {
    const plan = planOf([g("ana"), g("zoe"), g("ben"), g("kid", { age_years: 6 }), g("grown", { age_years: 25 })], family);
    expect(plan.waiting).toEqual([["ana", "ben", "kid"], ["zoe"], ["grown"]]);
  });

  it("shows a split household in each place, with the people it has there", () => {
    const plan = planOf([g("ana", { room_block_id: "inn" }), g("ben", { room_block_id: "home" }), g("kid", { age_years: 6 })], family);
    expect(plan.byStay.get("inn")).toEqual([["ana"]]);
    expect(plan.byStay.get("home")).toEqual([["ben"]]);
    expect(plan.waiting).toEqual([["kid"]]);
  });

  it("leaves out those who declined, but says who still holds a place", () => {
    const no = { rsvps: { status: "declined" } };
    const plan = planOf([g("a", no), g("b", { ...no, room_block_id: "inn" }), g("c", { ...no, own_lodging: true })]);
    expect(plan.waiting).toEqual([]);
    expect(plan.own).toEqual([]);
    expect(plan.byStay.get("inn")).toEqual([]);
    expect(plan.gone.get("inn")).toEqual(["b"]);
  });

  it("still asks for a bed for a maybe and for someone who has not replied", () => {
    expect(planOf([g("a", { rsvps: { status: "maybe" } }), g("b", { rsvps: null })]).waiting).toEqual([["a"], ["b"]]);
  });

  it("sets apart those who find their own bed", () => {
    const plan = planOf([g("a", { own_lodging: true }), g("b")]);
    expect(plan.own).toEqual([["a"]]);
    expect(plan.waiting).toEqual([["b"]]);
  });

  it("puts back someone whose place is unknown", () => {
    expect(planOf([g("a", { room_block_id: "deleted" })]).waiting).toEqual([["a"]]);
  });
});

describe("how full a place is", () => {
  it("says nothing without a capacity", () => {
    expect(stayRoom(null, 5)).toEqual({ free: null, full: false, over: 0 });
  });
  it("counts what is left, full, and too many", () => {
    expect(stayRoom(4, 3)).toEqual({ free: 1, full: false, over: 0 });
    expect(stayRoom(4, 4)).toEqual({ free: 0, full: true, over: 0 });
    expect(stayRoom(4, 6)).toEqual({ free: -2, full: true, over: 2 });
  });
});

const room = (id: string, stay = "home") => ({ id, room_block_id: stay });
const bed = (id: string, room_id: string, kind = "single", sleeps = 1) => ({ id, room_id, kind, sleeps });

describe("a place's total and its beds are two facts", () => {
  it("keeps the typed total while the rooms are being described", () => {
    const beds = [bed("a", "r1", "double", 2), bed("b", "r1"), bed("c", "r2", "double", 2)];
    const capacity = stayCapacity(35, [room("r1"), room("r2")], beds);
    expect(capacity).toEqual({ people: 35, from: "typed", partial: false, beds: 5, extra: 0, bare: 0 });
    // Places left and "too many" follow the total, not the five described.
    expect(stayRoom(capacity.people, 12, capacity.partial)).toEqual({ free: 23, full: false, over: 0 });
    expect(stayRoom(capacity.people, 36, capacity.partial).over).toBe(1);
  });
  it("is the typed total when no bed is described, a room without beds or not", () => {
    const typed = { people: 8, from: "typed", partial: false, beds: null, extra: 0 };
    expect(stayCapacity(8, [], [])).toEqual({ ...typed, bare: 0 });
    expect(stayCapacity(8, [room("r1")], [])).toEqual({ ...typed, bare: 1 });
    expect(stayCapacity(0, [], []).people).toBe(0);
  });
  it("is not known when nobody said", () => {
    expect(stayCapacity(null, [room("r1")], [])).toEqual({ people: null, from: null, partial: false, beds: null, extra: 0, bare: 1 });
  });
  it("says how many beds go beyond the total, and corrects neither", () => {
    expect(stayCapacity(2, [room("r1")], [bed("a", "r1", "double", 2), bed("b", "r1")])).toMatchObject({ people: 2, beds: 3, extra: 1 });
    expect(stayCapacity(3, [room("r1")], [bed("a", "r1", "double", 2), bed("b", "r1")])).toMatchObject({ people: 3, beds: 3, extra: 0 });
  });
  it("counts the beds when no total is typed", () => {
    expect(stayCapacity(null, [room("r1")], [bed("a", "r1"), bed("z", "other", "double", 2)])).toEqual({ people: 1, from: "beds", partial: false, beds: 1, extra: 0, bare: 0 });
  });
  it("is then only a minimum while a room has no beds: what is left is unknown, but not who lacks a bed", () => {
    const { people, partial, bare } = stayCapacity(null, [room("r1"), room("r2")], [bed("a", "r1")]);
    expect([people, partial, bare]).toEqual([1, true, 1]);
    expect(stayRoom(people, 5, partial)).toEqual({ free: null, full: false, over: 4 });
    expect(stayRoom(people, 1, partial)).toEqual({ free: null, full: false, over: 0 });
  });
  it("tells a room without beds from a room that sleeps nobody", () => {
    expect(bedsCapacity([])).toBeNull();
    expect(bedsCapacity([bed("a", "r1", "bunk", 3), bed("b", "r1")])).toBe(4);
  });
});

describe("who sleeps in which room", () => {
  const rooms = [room("r1"), room("r2"), room("inn1", "inn")];
  const beds = [bed("b1", "r1"), bed("b2", "r2")];
  const at = (id: string, stay_room_id: string | null, stay_bed_id: string | null = null, room_block_id = "home") =>
    ({ ...g(id, { room_block_id }), stay_room_id, stay_bed_id });

  it("keeps a bed only inside its room, and a room only inside its place", () => {
    const spots = staySpots([at("a", "r1", "b1"), at("b", "r1", "b2"), at("c", "inn1", "b1"), at("d", "deleted"), g("e")], rooms, beds);
    expect(spots.get("a")).toEqual({ stay: "home", room: "r1", bed: "b1" });
    expect(spots.get("b")).toEqual({ stay: "home", room: "r1", bed: null });
    expect(spots.get("c")).toEqual({ stay: "home", room: null, bed: null });
    expect(spots.get("d")).toEqual({ stay: "home", room: null, bed: null });
    expect(spots.get("e")).toEqual({ stay: null, room: null, bed: null });
  });

  it("lists households by room, and those in the house without one", () => {
    const guests = [at("ana", "r1"), at("ben", "r1"), { ...at("kid", "r2"), age_years: 6 }, at("zoe", null)];
    const people = seatPeople(guests, family, [null, null]);
    const { byRoom, noRoom } = roomPlan(people, guests.map((x) => x.id), staySpots(guests, rooms, beds), [rooms[0], rooms[1]]);
    expect(byRoom.get("r1")).toEqual([["ana", "ben"]]);
    expect(byRoom.get("r2")).toEqual([["kid"]]);
    expect(noRoom).toEqual([["zoe"]]);
  });
});

describe("the couple", () => {
  const couple = (rows: Parameters<typeof coupleLodgers>[0]) => {
    const lodgers = coupleLodgers(rows);
    return stayPlan(seatPeople([], [], ["Maya", "Daniel"]), lodgers, ["home"]);
  };
  it("is to house together until someone says where", () => {
    expect(couple([]).waiting).toEqual([["couple-1", "couple-2"]]);
  });
  it("sleeps where each of the two was put", () => {
    const row = { stay_room_id: null, stay_bed_id: null };
    const plan = couple([{ ...row, partner: 2, room_block_id: "home", own_lodging: false }, { ...row, partner: 1, room_block_id: null, own_lodging: true }]);
    expect(plan.byStay.get("home")).toEqual([["couple-2"]]);
    expect(plan.own).toEqual([["couple-1"]]);
    expect(plan.waiting).toEqual([]);
  });
});

describe("beds and rooms by name", () => {
  it("never proposes more people than a bed can hold", () => {
    expect([BED_SLEEPS_MAX.single, BED_SLEEPS_MAX.double]).toEqual([1, 2]);
    for (const kind of BED_KINDS) expect(BED_SLEEPS[kind]).toBeLessThanOrEqual(BED_SLEEPS_MAX[kind]);
  });
  it("numbers the beds of a kind only when there are several", () => {
    const n = bedNumbers([bed("a", "r"), bed("b", "r", "double"), bed("c", "r"), bed("d", "r", "hammock"), bed("e", "r", "other")]);
    expect([...n.values()]).toEqual([1, null, 2, 1, 2]);
    expect(bedKind("hammock")).toBe("other");
  });
  it("names rooms alike, going on from the number typed", () => {
    expect(roomNames(" Attic ", 1, [])).toEqual(["Attic"]);
    expect(roomNames("Attic", 2, [])).toEqual(["Attic 1", "Attic 2"]);
    expect(roomNames("Room 3", 3, ["room 4"])).toEqual(["Room 3", "Room 5", "Room 6"]);
    expect(roomNames("12", 2, [])).toEqual(["12", "13"]);
  });
  it("proposes the next free name", () => {
    const name = (n: number) => `Room ${n}`;
    expect(nextRoomName(name, [])).toBe("Room 1");
    expect(nextRoomName(name, ["Attic", "ROOM 3"])).toBe("Room 4");
  });
});

describe("a place's status", () => {
  it("reads the list's own codes and the words of older rows", () => {
    expect(stayStatus("to_contact")).toBe("to_contact");
    expect(stayStatus("Held")).toBe("option");
    expect(stayStatus(" booked ")).toBe("confirmed");
  });
  it("leaves the couple's own words alone", () => {
    expect(stayStatus("Waitlist")).toBeNull();
    expect(stayStatus(null)).toBeNull();
    expect(stayStatus("constructor")).toBeNull();
  });
});

describe("the wording counts", () => {
  it("in English", () => {
    expect([en.summary(1, 0), en.summary(3, 2)]).toEqual(["1 person housed", "3 people housed, 2 to house"]);
    expect(en.occupancy(1, 1)).toBe("1 of 1 person");
    expect(en.removeBody(0)).toMatch(/^Nobody sleeps there\./);
  });
  it("in French", () => {
    expect([fr.summary(0, 0), fr.summary(3, 2)]).toEqual(["0 personne logée", "3 personnes logées, 2 à loger"]);
    expect([fr.free(1), fr.free(2)]).toEqual(["1 place libre", "2 places libres"]);
    expect(fr.removeBody(1)).toMatch(/^La personne qui y dort repasse/);
  });  it("for rooms and beds, in both languages", () => {
    expect([en.rooms.bed("single", 2), en.rooms.bedCount("double", 1), en.rooms.bedCount("cot", 2)]).toEqual(["Single bed 2", "1 double bed", "2 baby cots"]);
    expect([fr.rooms.bed("single", null), fr.rooms.bedCount("double", 2), fr.rooms.bedCount("bunk", 1)]).toEqual(["Lit simple", "2 lits doubles", "lits superposés"]);
    expect([en.rooms.cardLine(1, 0), en.rooms.cardLine(3, 2)]).toEqual(["1 room", "3 rooms, 2 without a room yet"]);
    expect([fr.rooms.cardLine(1, 0), fr.rooms.cardLine(3, 1)]).toEqual(["1 chambre", "3 chambres, 1 personne encore sans chambre"]);
    expect(en.rooms.removeBody(2)).toMatch(/^The 2 people who sleep in it stay in this place/);
    expect(fr.rooms.removeBody(0)).toMatch(/^Personne n’y dort\./);
    expect([en.rooms.bedsFor(5, 35), en.rooms.bedsFor(1, null)]).toEqual(["Beds described for 5 of 35 people", "Beds described for 1 person"]);
    expect([fr.rooms.bedsFor(5, 35), fr.rooms.bedsFor(1, null)]).toEqual(["Lits décrits pour 5 personnes sur 35", "Lits décrits pour 1 personne"]);
    expect(en.rooms.bedsFor(37, 35)).toBe("Beds described for 37 people, 2 more than your total of 35");
    expect(fr.rooms.bedsFor(37, 35)).toBe("Lits décrits pour 37 personnes, 2 de plus que votre total de 35");
    expect([fr.rooms.capacityPartial(1), fr.rooms.capacityPartial(2)].map((x) => x.split(" n’")[1].split(" ")[0])).toEqual(["a", "ont"]);
  });
});
