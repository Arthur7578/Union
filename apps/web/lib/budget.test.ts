import { describe, expect, it } from "vitest";
import {
  budgetTotals,
  findSupplier,
  lineOffers,
  linesByCategory,
  lineStage,
  nextOpenLine,
  parsePrice,
  quoteCents,
  supplierDeals,
  type Budget,
  type BudgetLine,
  type BudgetQuote,
} from "@union/shared";
import { price } from "./format";

const line = (id: string, over: Partial<BudgetLine> = {}): BudgetLine => ({
  id, name: id, category: null, quantity: 1, chosen_quote_id: null, signed_at: null, created_at: "2026-12-01T10:00:00Z", ...over,
});
const quote = (id: string, line_id: string, supplier_id: string, unit_price: number | null, over: Partial<BudgetQuote> = {}): BudgetQuote => ({
  id, line_id, supplier_id, unit_price, is_flat: false, to_confirm: false, note: null, ...over,
});

/** Chairs and tables from Lilac (delivery 90) or Fern (delivery unknown). */
const budget = (chairs: Partial<BudgetLine> = {}, tables: Partial<BudgetLine> = {}): Budget => ({
  lines: [line("chairs", { quantity: 100, category: "Hire", ...chairs }), line("tables", { quantity: 12, category: "Hire", ...tables }), line("cake")],
  suppliers: [{ id: "lilac", name: "Lilac", delivery_fee: 90 }, { id: "fern", name: "Fern", delivery_fee: null }, { id: "idle", name: "Idle", delivery_fee: 5 }],
  quotes: [
    quote("chairs-lilac", "chairs", "lilac", 2.35),
    quote("chairs-fern", "chairs", "fern", 1.9),
    quote("tables-lilac", "tables", "lilac", 150, { is_flat: true }),
    quote("tables-fern", "tables", "fern", null),
  ],
});
const at = "2026-12-20T10:00:00Z";

describe("a quote's amount", () => {
  it("multiplies the price by the quantity, without rounding drift", () => {
    expect(quoteCents({ unit_price: 2.35, is_flat: false }, 100)).toBe(23500);
    expect(quoteCents({ unit_price: 0.1, is_flat: false }, 3)).toBe(30);
  });
  it("counts a whole price once, and has no amount without a price", () => {
    expect(quoteCents({ unit_price: 150, is_flat: true }, 12)).toBe(15000);
    expect(quoteCents({ unit_price: null, is_flat: false }, 12)).toBeNull();
  });
});

describe("a line", () => {
  it("lists its quotes cheapest first, those without a price last", () => {
    const b = budget();
    expect(lineOffers(b, b.lines[0]).map((o) => o.supplier.id)).toEqual(["fern", "lilac"]);
    expect(lineOffers(b, b.lines[1]).map((o) => o.cents)).toEqual([15000, null]);
  });
  it("goes from to price, to choose, to chosen, to signed", () => {
    const b = budget();
    expect(lineStage(b.lines[2], [])).toBe("unpriced");
    expect(lineStage(b.lines[1], lineOffers({ ...b, quotes: [b.quotes[3]] }, b.lines[1]))).toBe("unpriced");
    expect(lineStage(b.lines[0], lineOffers(b, b.lines[0]))).toBe("open");
    expect(lineStage(line("x", { chosen_quote_id: "q" }), [])).toBe("chosen");
    expect(lineStage(line("x", { chosen_quote_id: "q", signed_at: at }), [])).toBe("signed");
  });
  it("points to the next line to choose, going round, never to itself", () => {
    const b = budget();
    expect(nextOpenLine(b, "chairs")?.id).toBe("tables");
    expect(nextOpenLine(b, "cake")?.id).toBe("chairs");
    expect(nextOpenLine(budget({ chosen_quote_id: "chairs-fern" }), "tables")).toBeNull();
  });
  it("sits under its category, lines without one last", () => {
    expect(linesByCategory([line("a"), line("b", { category: "Food" }), line("c", { category: "Food" })])).toMatchObject([
      { category: "Food", lines: [{ id: "b" }, { id: "c" }] },
      { category: null, lines: [{ id: "a" }] },
    ]);
  });
});

describe("the totals", () => {
  it("commits nothing before a signature: a choice is only planned", () => {
    expect(budgetTotals(budget({ chosen_quote_id: "chairs-lilac" }))).toEqual({
      committedCents: 0, committedDeliveryCents: 0, chosenCents: 32500, deliveryUnknown: [],
    });
  });
  it("counts a supplier's delivery once for all their lines", () => {
    const both = budget({ chosen_quote_id: "chairs-lilac", signed_at: at }, { chosen_quote_id: "tables-lilac", signed_at: at });
    expect(budgetTotals(both)).toEqual({ committedCents: 47500, committedDeliveryCents: 9000, chosenCents: 0, deliveryUnknown: [] });
  });
  it("does not count delivery again for a line added after the signature", () => {
    const later = budget({ chosen_quote_id: "chairs-lilac", signed_at: at }, { chosen_quote_id: "tables-lilac" });
    expect(budgetTotals(later)).toMatchObject({ committedCents: 32500, chosenCents: 15000 });
  });
  it("says whose delivery is missing from the committed amount", () => {
    expect(budgetTotals(budget({ chosen_quote_id: "chairs-fern", signed_at: at }))).toEqual({
      committedCents: 19000, committedDeliveryCents: 0, chosenCents: 0, deliveryUnknown: ["Fern"],
    });
  });
  it("is zero for an empty budget", () => {
    expect(budgetTotals({ lines: [], suppliers: [], quotes: [] })).toEqual({
      committedCents: 0, committedDeliveryCents: 0, chosenCents: 0, deliveryUnknown: [],
    });
  });
});

describe("suppliers", () => {
  it("puts the chosen ones first and leaves out those without a quote", () => {
    const deals = supplierDeals(budget({ chosen_quote_id: "chairs-fern" }));
    expect(deals.map((d) => [d.supplier.id, d.lines.length, d.priced])).toEqual([["fern", 1, 1], ["lilac", 0, 2]]);
    expect(deals[1].totalCents).toBe(0);
    expect(deals[0].deliveryCents).toBeNull();
    expect(deals[0].unsigned.map((l) => l.id)).toEqual(["chairs"]);
  });
  it("are found by name whatever the capitals and spaces around", () => {
    expect(findSupplier(budget().suppliers, " LILAC ")?.id).toBe("lilac");
    expect(findSupplier(budget().suppliers, "Lila")).toBeUndefined();
  });
});

describe("parsePrice", () => {
  it.each([
    ["12,50", 12.5], ["12.5", 12.5], ["1 234,56 €", 1234.56], ["1\u202f234", 1234], ["1,234.50", 1234.5], ["1.234,50", 1234.5],
    ["1.500", 1500], ["1,234,567", 1234567], ["0", 0], ["", null], ["  ", null],
  ])("reads %j as %s", (text, value) => expect(parsePrice(text)).toBe(value));
  it.each(["abc", "-5", "12,345,6,7", "1,5,0", "12.5678", "999999999"])("refuses %j", (text) => expect(parsePrice(text)).toBeUndefined());
});

describe("price", () => {
  it("stays in euros in both languages, with cents only when there are some", () => {
    expect(price(23500, "en")).toBe("€235");
    expect(price(1990, "en")).toBe("€19.90");
    expect(price(123450, "fr").replace(/\s/g, " ")).toBe("1 234,50 €");
  });
});
