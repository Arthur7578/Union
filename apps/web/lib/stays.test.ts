import { describe, expect, it } from "vitest";
import { seatPeople, stayPlan, stayRoom, stayStatus } from "@union/shared";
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
  });
});
