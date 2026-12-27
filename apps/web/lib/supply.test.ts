import { describe, expect, it } from "vitest";
import {
  budgetNotes, budgetSupplies, canBecome, isHandledBy, isThing, lineSupply, sourcingOf, supplyStatusOf,
  type Budget, type BudgetLine, type BudgetQuote,
} from "@union/shared";

const at = "2026-12-20T10:00:00Z";
const line = (id: string, service: string | null, over: Partial<BudgetLine> = {}): BudgetLine => ({
  id, name: id, category: null, service, quantity: 1, planned_amount: null, handled_by: null, moment_ids: [], created_at: at, ...over,
});
const quote = (id: string, line_ids: string[], over: Partial<BudgetQuote> = {}): BudgetQuote => ({
  id, line_ids, supplier_id: "lilac", name: null, unit_price: 100, is_flat: true, to_confirm: false, note: null, included: [], options: [],
  chosen_at: at, signed_at: null, home_made: false, made_by: null, progress: "todo", sourcing: null, price_excl_tax: null, tax_rate: null, supply: {}, ...over,
});
const home = (id: string, line_ids: string[], over: Partial<BudgetQuote> = {}) => quote(id, line_ids, { supplier_id: null, home_made: true, ...over });
const budget = (lines: BudgetLine[], quotes: BudgetQuote[] = []): Budget => ({
  lines, quotes, categories: [], moments: [], target: null, payments: [],
  suppliers: [{ id: "lilac", name: "Lilac", delivery_fee: 0, services: [], place: null, website: null, note: null, contacts: [] }],
});
const of = (l: BudgetLine, ...quotes: BudgetQuote[]) => lineSupply(budget([l], quotes), l);

describe("what there is to follow", () => {
  it("is things, and lines whose type is not said, not services", () => {
    expect(["decor", "rental", "outfits", "other", null].map(isThing)).toEqual([true, true, true, true, true]);
    expect(["venue", "catering", "music"].map(isThing)).toEqual([false, false, false]);
    expect(budgetSupplies(budget([line("dj", "music"), line("arch", "decor")])).map((s) => s.line.id)).toEqual(["arch"]);
  });
  it("takes in a service once something is said that makes it a thing", () => {
    const sound = line("sound", "music");
    expect(of(sound, quote("q", ["sound"]))).toBeNull();
    expect(of(sound, quote("q", ["sound"], { sourcing: "rent" }))?.step).toBe("order");
    expect(of(sound, quote("q", ["sound"], { supply: { sound: "ordered" } }))?.step).toBe("receive");
    expect(of(sound, home("q", ["sound"]))?.step).toBe("make");
    expect(of(sound, home("q", ["sound"], { chosen_at: null }))).toBeNull();
    expect(of({ ...sound, handled_by: "Robin" })?.step).toBe("find");
    // A package rented as a whole does not say the venue is a thing.
    expect(of(line("venue", "venue"), quote("q", ["venue", "chairs"], { sourcing: "rent" }))).toBeNull();
  });
});

describe("where a line stands", () => {
  const arch = line("arch", "decor");
  it("goes from finding it to having it, whatever is signed", () => {
    expect(of(arch)?.step).toBe("find");
    expect(of(arch, quote("q", ["arch"], { chosen_at: null, supply: { arch: "received" } }))).toMatchObject({ step: "find", status: null });
    expect(of(arch, quote("q", ["arch"], { signed_at: at }))).toMatchObject({ step: "order", status: "todo" });
    expect((["ordered", "received", "returned"] as const).map((s) => of(arch, quote("q", ["arch"], { supply: { arch: s } }))?.step)).toEqual(["receive", "here", "here"]);
  });
  it("follows each line of a package on its own", () => {
    const lines = [arch, line("candles", "decor")];
    const supplies = budgetSupplies(budget(lines, [quote("set", ["arch", "candles"], { supply: { arch: "received" } })]));
    expect(supplies.map((s) => s.step)).toEqual(["here", "order"]);
  });
  it("goes by the progress of what the couple makes", () => {
    expect((["todo", "doing", "ready"] as const).map((progress) => of(arch, home("q", ["arch"], { progress }))?.step)).toEqual(["make", "make", "here"]);
  });
});

describe("who handles it", () => {
  const arch = line("arch", "decor", { handled_by: "Robin" });
  it("is said before any choice, and is who makes it once that is the choice", () => {
    expect(of(arch)?.owner).toBe("Robin");
    expect(of(arch, quote("q", ["arch"]))?.owner).toBe("Robin");
    expect(of(arch, home("q", ["arch"], { made_by: "Camille" }))?.owner).toBe("Camille");
    expect(of(arch, home("q", ["arch"]))?.owner).toBe("Robin");
    expect(of(arch, home("q", ["arch"], { made_by: "Camille", chosen_at: null }))?.owner).toBe("Robin");
  });
  it("is found whatever the capitals, or by no one yet", () => {
    expect(isHandledBy(of(arch)!, "robin")).toBe(true);
    expect(isHandledBy(of(arch)!, "Camille")).toBe(false);
    expect(isHandledBy(of(arch)!, null)).toBe(false);
    expect(isHandledBy(of(line("arch", "decor"))!, null)).toBe(true);
  });
});

it("marks only what was chosen from a vendor, and returns only what is rented", () => {
  const arch = line("arch", "decor");
  const bought = of(arch, quote("q", ["arch"], { sourcing: "buy" }))!;
  expect(canBecome(bought, "received")).toBe(true);
  expect(canBecome(bought, "todo")).toBe(false);
  expect(canBecome(bought, "returned")).toBe(false);
  expect(canBecome(of(arch, quote("q", ["arch"], { sourcing: "rent" }))!, "returned")).toBe(true);
  expect(canBecome(of(arch, home("q", ["arch"]))!, "received")).toBe(false);
  expect(canBecome(of(arch)!, "received")).toBe(false);
});

it("reads what is stored, unknown values as not said", () => {
  expect([sourcingOf("rent"), sourcingOf(undefined), sourcingOf("lend")]).toEqual(["rent", null, null]);
  expect([supplyStatusOf("received"), supplyStatusOf(undefined), supplyStatusOf("lost")]).toEqual(["received", "todo", "todo"]);
});

it("has nothing to point out on a line the couple makes", () => {
  const arch = line("arch", "decor");
  expect(budgetNotes(budget([arch])).map((n) => n.kind)).toEqual(["no_offer"]);
  expect(budgetNotes(budget([arch], [home("q", ["arch"], { unit_price: 0 })]))).toEqual([]);
});
