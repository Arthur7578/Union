import { describe, expect, it } from "vitest";
import {
  addTax,
  budgetForecast,
  budgetTotals,
  dealsByService,
  findSupplier,
  groupLines,
  lineOffers,
  lineStage,
  momentChoices,
  nextOpenLine,
  overPlanned,
  parsePrice,
  parseRate,
  priceWithTax,
  usualTaxRate,
  quoteCents,
  rivalChoices,
  serviceOf,
  progressOf,
  supplierDeals,
  targetStatus,
  themeStatus,
  type Budget,
  type BudgetLine,
  type BudgetQuote,
} from "@union/shared";
import { percent, price } from "./format";

const at = "2026-12-20T10:00:00Z";
const CHOSEN = { chosen_at: at };
const SIGNED = { chosen_at: at, signed_at: at };
const line = (id: string, over: Partial<BudgetLine> = {}): BudgetLine => ({
  id, name: id, category: null, service: null, quantity: 1, planned_amount: null, handled_by: null, moment_ids: [], created_at: "2026-12-01T10:00:00Z", ...over,
});
const quote = (id: string, lines: string | string[], supplier_id: string, unit_price: number | null, over: Partial<BudgetQuote> = {}): BudgetQuote => ({
  id, line_ids: [lines].flat(), supplier_id, name: null, unit_price, is_flat: true, to_confirm: false, note: null,
  included: [], options: [], chosen_at: null, signed_at: null, home_made: false, made_by: null, progress: "todo", sourcing: null, price_excl_tax: null, tax_rate: null, supply: {}, ...over,
});
const none = { categories: [], moments: [], target: null, payments: [] };
const supplier = (id: string, delivery_fee: number | null = 0, services: string[] = []) => ({ id, name: id[0].toUpperCase() + id.slice(1), delivery_fee, services, place: null, website: null, note: null, contacts: [] });

/** Chairs and tables from Lilac (delivery 90) or Fern (delivery unknown). The
 *  arguments change the four offers, by id. */
const budget = (over: Record<string, Partial<BudgetQuote>> = {}): Budget => ({
  lines: [
    line("chairs", { quantity: 100, category: "Hire", service: "rental" }),
    line("tables", { quantity: 12, category: "Hire", service: "rental" }),
    line("cake", { service: "cake" }),
  ],
  ...none,
  suppliers: [supplier("lilac", 90), supplier("fern", null), supplier("idle", 5, ["music", "photo"])],
  quotes: [
    quote("chairs-lilac", "chairs", "lilac", 2.35, { is_flat: false }),
    quote("chairs-fern", "chairs", "fern", 1.9, { is_flat: false }),
    quote("tables-lilac", "tables", "lilac", 150),
    quote("tables-fern", "tables", "fern", null),
  ].map((q) => ({ ...q, ...over[q.id] })),
});

describe("an offer's amount", () => {
  const one = { line_ids: ["a"] };
  it("multiplies a price each by the quantity, without rounding drift", () => {
    expect(quoteCents({ ...one, unit_price: 2.35, is_flat: false }, 100)).toBe(23500);
    expect(quoteCents({ ...one, unit_price: 0.1, is_flat: false }, 3)).toBe(30);
  });
  it("counts a whole price once, and has no amount without a price", () => {
    expect(quoteCents({ ...one, unit_price: 150, is_flat: true }, 12)).toBe(15000);
    expect(quoteCents({ ...one, unit_price: null, is_flat: false }, 12)).toBeNull();
  });
  it("counts a package once, whatever the quantities it covers", () => {
    expect(quoteCents({ line_ids: ["a", "b"], unit_price: 900, is_flat: false }, 100)).toBe(90000);
  });
});

describe("a price typed without tax", () => {
  const each = { line_ids: ["a"], is_flat: false };
  it("becomes tax included, rounded to the cent", () => {
    expect(priceWithTax(100, 20)).toBe(120);
    expect(priceWithTax(9.99, 5.5)).toBe(10.54);
    expect(priceWithTax(0, 20)).toBe(0);
    expect(addTax(1005, 10)).toBe(1106); // 1105.5 goes up
  });
  it("rounds the tax once, on the total, not on each piece", () => {
    const typed = { ...each, unit_price: priceWithTax(0.99, 20), price_excl_tax: 0.99, tax_rate: 20 };
    expect(typed.unit_price).toBe(1.19);
    expect(quoteCents(typed, 100)).toBe(11880); // not 100 × 1.19 = 119.00
    expect(quoteCents({ ...typed, is_flat: true }, 100)).toBe(119);
  });
  it("leaves an offer typed tax included as it was", () => {
    expect(quoteCents({ ...each, unit_price: 1.19, price_excl_tax: null, tax_rate: null }, 100)).toBe(11900);
  });
  it("reads a rate as people type it", () => {
    expect(["20", "5,5", "5.5 %", "0", "100"].map(parseRate)).toEqual([20, 5.5, 5.5, 0, 100]);
    expect(["", "abc", "101", "-5", "5.555"].map(parseRate)).toEqual(Array(5).fill(undefined));
    expect([percent(5.5), percent(20)]).toEqual(["5.5%", "20%"]);
  });
  it("follows the vendor's last priced offer, and nothing otherwise", () => {
    const b = budget({ "chairs-lilac": { price_excl_tax: 2, tax_rate: 10 }, "tables-fern": { price_excl_tax: null } });
    expect(usualTaxRate(b, "lilac")).toBeNull(); // their last one was tax included
    b.quotes.push(quote("vases", "cake", "lilac", 12, { price_excl_tax: 10, tax_rate: 20 }), quote("later", "cake", "lilac", null));
    expect(usualTaxRate(b, "lilac")).toBe(20);
    expect([usualTaxRate(b, "fern"), usualTaxRate(b, undefined)]).toEqual([null, null]);
  });
});

describe("a line", () => {
  it("lists its offers cheapest first, those without a price then the packages last", () => {
    const b = budget();
    b.quotes.unshift(quote("set", ["chairs", "tables"], "lilac", 1));
    expect(lineOffers(b, b.lines[0]).map((o) => o.quote.id)).toEqual(["chairs-fern", "chairs-lilac", "set"]);
    expect(lineOffers(b, b.lines[1]).map((o) => o.cents)).toEqual([15000, null, 100]);
  });
  it("goes from to price, to choose, to chosen, to signed", () => {
    const stage = (over: Record<string, Partial<BudgetQuote>> = {}, i = 0) => {
      const b = budget(over);
      return lineStage(lineOffers(b, b.lines[i]));
    };
    expect(stage({}, 2)).toBe("unpriced");
    expect(stage({ "tables-lilac": { unit_price: null } }, 1)).toBe("unpriced");
    expect(stage()).toBe("open");
    expect(stage({ "chairs-fern": CHOSEN })).toBe("chosen");
    expect(stage({ "chairs-fern": SIGNED })).toBe("signed");
  });
  it("points to the next line to choose, going round, never to itself", () => {
    expect(nextOpenLine(budget(), "chairs")?.id).toBe("tables");
    expect(nextOpenLine(budget(), "cake")?.id).toBe("chairs");
    expect(nextOpenLine(budget({ "chairs-fern": CHOSEN }), "tables")).toBeNull();
  });
});

describe("grouping the lines", () => {
  const keys = (by: Parameters<typeof groupLines>[1], b = budget({ "chairs-fern": CHOSEN })) =>
    groupLines(b, by).map((g) => [g.key, g.lines.map((l) => l.id)]);
  it("goes by service in a fixed order, those without one last", () => {
    const b = budget();
    b.lines.unshift(line("misc"));
    expect(keys("service", b)).toEqual([["cake", ["cake"]], ["rental", ["chairs", "tables"]], [null, ["misc"]]]);
  });
  it("goes by the couple's category, by chosen supplier and by stage", () => {
    expect(keys("category")).toEqual([["Hire", ["chairs", "tables"]], [null, ["cake"]]]);
    expect(keys("supplier")).toEqual([["fern", ["chairs"]], [null, ["tables", "cake"]]]);
    expect(keys("stage")).toEqual([["unpriced", ["cake"]], ["open", ["tables"]], ["chosen", ["chairs"]]]);
  });
  it("reads a service it does not know as other", () => {
    expect([serviceOf(null), serviceOf("cake"), serviceOf("juggling")]).toEqual([null, "cake", "other"]);
  });
});

describe("the totals", () => {
  it("commits nothing before a signature: a choice is only planned", () => {
    expect(budgetTotals(budget({ "chairs-lilac": CHOSEN }))).toEqual({
      committedCents: 0, committedDeliveryCents: 0, chosenCents: 32500, homeCents: 0, deliveryUnknown: [],
    });
  });
  it("counts a supplier's delivery once for all their lines", () => {
    expect(budgetTotals(budget({ "chairs-lilac": SIGNED, "tables-lilac": SIGNED }))).toEqual({
      committedCents: 47500, committedDeliveryCents: 9000, chosenCents: 0, homeCents: 0, deliveryUnknown: [],
    });
  });
  it("does not count delivery again for a line added after the signature", () => {
    expect(budgetTotals(budget({ "chairs-lilac": SIGNED, "tables-lilac": CHOSEN }))).toMatchObject({ committedCents: 32500, chosenCents: 15000 });
  });
  it("counts a signed package once for all its lines", () => {
    const b = budget();
    b.quotes.push(quote("set", ["chairs", "tables", "cake"], "lilac", 700, SIGNED));
    expect(budgetTotals(b).committedCents).toBe(79000);
  });
  it("says whose delivery is missing from the committed amount", () => {
    expect(budgetTotals(budget({ "chairs-fern": SIGNED }))).toEqual({
      committedCents: 19000, committedDeliveryCents: 0, chosenCents: 0, homeCents: 0, deliveryUnknown: ["Fern"],
    });
  });
  it("is zero for an empty budget", () => {
    const empty = { ...none, lines: [], suppliers: [], quotes: [] };
    expect(budgetTotals(empty)).toEqual({ committedCents: 0, committedDeliveryCents: 0, chosenCents: 0, homeCents: 0, deliveryUnknown: [] });
    expect(budgetForecast(empty)).toEqual({
      lowCents: 0, highCents: 0, settledCents: 0, open: [], planned: [], unpriced: [], leftLowCents: 0, leftHighCents: 0,
    });
  });
});

describe("the forecast", () => {
  const range = (b: Budget) => {
    const f = budgetForecast(b);
    return [f.lowCents / 100, f.highCents / 100, f.open.map((l) => l.id).join(), f.unpriced.map((l) => l.id).join()];
  };
  const of = (lines: string[], quotes: BudgetQuote[]): Budget => ({ ...none, lines: lines.map((l) => line(l)), suppliers: [supplier("s"), supplier("t")], quotes });

  it("takes one offer per open line, never the sum of rivals, and says which lines have no price", () => {
    expect(range(budget())).toEqual([340, 385, "chairs,tables", "cake"]);
  });
  it("adds the open lines to what is signed and chosen", () => {
    expect(range(budget({ "chairs-lilac": SIGNED }))).toEqual([475, 475, "tables", "cake"]);
    expect(range(budget({ "chairs-lilac": SIGNED, "tables-lilac": CHOSEN }))).toEqual([475, 475, "", "cake"]);
  });
  it("puts a package against the offers for the lines it covers", () => {
    const b = of(["a", "b", "c"], [quote("1", "a", "s", 100), quote("2", "b", "t", 50), quote("3", ["a", "b"], "s", 120), quote("4", "c", "s", 10)]);
    expect(range(b)).toEqual([130, 160, "a,b,c", ""]);
  });
  it("handles packages that overlap in part: they exclude each other", () => {
    const b = of(["a", "b", "c"], [quote("1", ["a", "b"], "s", 100), quote("2", ["b", "c"], "t", 80), quote("3", "a", "s", 30), quote("4", "c", "s", 40)]);
    // a+b then c: 140. a then b+c: 110.
    expect(range(b)).toEqual([110, 140, "a,b,c", ""]);
  });
  it("adds up two offers of one supplier that share no line", () => {
    expect(range(of(["a", "b"], [quote("1", "a", "s", 100), quote("2", "b", "s", 50)]))).toEqual([150, 150, "a,b", ""]);
  });
  it("does not price a line by a package that a choice already rules out", () => {
    const b = of(["a", "b"], [quote("1", "a", "s", 100, CHOSEN), quote("2", ["a", "b"], "t", 120)]);
    expect(range(b)).toEqual([100, 100, "", "b"]);
  });
  it("stays quick with many lines and packages", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `l${i}`);
    const packs = ids.slice(0, -2).map((_, i) => quote(`p${i}`, ids.slice(i, i + 3), "t", 25));
    const [low, high] = range(of(ids, [...ids.map((l) => quote(l, l, "s", 10)), ...packs]));
    expect([low, high]).toEqual([500, 600]);
  });
});

/** Lines by theme ("a:Decor"), envelopes by theme ("Decor": 500, complete with "!"). */
const themed = (lines: string[], envelopes: Record<string, number | null>, quotes: BudgetQuote[] = [], planned: Record<string, number> = {}): Budget => ({
  ...none,
  lines: lines.map((l) => {
    const [id, category] = l.split(":");
    return line(id, { category: category ?? null, planned_amount: planned[id] ?? null });
  }),
  suppliers: [supplier("s"), supplier("t")],
  quotes,
  categories: Object.entries(envelopes).map(([name, planned_amount]) => ({ name: name.replace("!", ""), planned_amount, complete: name.endsWith("!") })),
});

describe("each level replaces the one before", () => {
  const range = (b: Budget) => {
    const f = budgetForecast(b);
    return [f.lowCents / 100, f.highCents / 100];
  };
  it("counts an envelope alone, then its lines and what is left of it", () => {
    expect(range(themed([], { D: 500 }))).toEqual([500, 500]);
    expect(range(themed(["a:D"], { D: 500 }, [], { a: 200 }))).toEqual([500, 500]);
    expect(budgetForecast(themed(["a:D"], { D: 500 }, [], { a: 200 }))).toMatchObject({ leftLowCents: 30000, leftHighCents: 30000 });
  });
  it("counts the lines when they go over the envelope, in part of the range or all of it", () => {
    expect(range(themed(["a:D"], { D: 500 }, [], { a: 700 }))).toEqual([700, 700]);
    expect(range(themed(["a:D"], { D: 500 }, [quote("1", "a", "s", 300), quote("2", "a", "t", 800)]))).toEqual([500, 800]);
  });
  it("stops counting what is left once everything is in", () => {
    expect(range(themed(["a:D"], { "D!": 500 }, [], { a: 200 }))).toEqual([200, 200]);
    expect(range(themed([], { "D!": 500 }))).toEqual([0, 0]);
  });
  it("counts a planned amount only until there is a priced offer", () => {
    expect(range(themed(["a"], {}, [quote("1", "a", "s", null)], { a: 200 }))).toEqual([200, 200]);
    expect(range(themed(["a"], {}, [quote("1", "a", "s", 240), quote("2", "a", "t", 90)], { a: 200 }))).toEqual([90, 240]);
    expect(range(themed(["a"], {}, [quote("1", "a", "s", 240, CHOSEN), quote("2", "a", "t", 90)], { a: 200 }))).toEqual([240, 240]);
  });
  it("says which lines nothing counts for: not those an envelope covers, nor those planned at zero", () => {
    const f = budgetForecast(themed(["a:D", "b:E", "c", "d"], { D: 100, "E!": 100 }, [], { d: 0 }));
    expect(f.unpriced.map((l) => l.id)).toEqual(["b", "c"]);
    expect(f.planned.map((l) => l.id)).toEqual(["d"]);
  });
  it("keeps delivery out of the envelopes, and counts it once", () => {
    const b = themed(["a:D"], { D: 500 }, [quote("1", "a", "s", 200, SIGNED)]);
    b.suppliers[0].delivery_fee = 40;
    expect(range(b)).toEqual([540, 540]);
    expect(budgetForecast(b).settledCents).toBe(24000);
  });
});

describe("a package across themes", () => {
  const range = (b: Budget) => {
    const f = budgetForecast(b);
    return [f.lowCents / 100, f.highCents / 100];
  };
  it("is set once against both envelopes taken together", () => {
    const b = themed(["a:D", "b:E"], { D: 500, E: 1000 }, [quote("p", ["a", "b"], "s", 900, CHOSEN)]);
    expect(range(b)).toEqual([1500, 1500]);
    expect(themeStatus(b, "D")).toMatchObject({ envelopeCents: 150000, lowCents: 90000, pooled: ["E"] });
    expect(themeStatus(b, "E")).toMatchObject({ envelopeCents: 150000, lowCents: 90000, pooled: ["D"] });
  });
  it("goes over the two only past their sum", () => {
    expect(range(themed(["a:D", "b:E"], { D: 500, E: 1000 }, [quote("p", ["a", "b"], "s", 1700, CHOSEN)]))).toEqual([1700, 1700]);
  });
  it("counts whole against the one envelope there is, whose neighbours stay apart", () => {
    const b = themed(["a:D", "b", "c"], { D: 500 }, [quote("p", ["a", "b"], "s", 200, CHOSEN)], { c: 2000 });
    expect(range(b)).toEqual([2500, 2500]);
    expect(themeStatus(b, "D")).toMatchObject({ envelopeCents: 50000, lowCents: 20000, pooled: [] });
    expect(themeStatus(b, "D").packages.map((o) => o.quote.id)).toEqual(["p"]);
  });
  it("does not tie the envelopes while it is only an offer", () => {
    // D is over by 200, E has 800 left. Taking the package instead: 900, within 1500.
    const own = [quote("1", "a", "s", 700), quote("2", "b", "t", 200)];
    expect(range(themed(["a:D", "b:E"], { D: 500, E: 1000 }, own))).toEqual([1700, 1700]);
    expect(range(themed(["a:D", "b:E"], { D: 500, E: 1000 }, [...own, quote("p", ["a", "b"], "s", 900)]))).toEqual([1500, 1700]);
  });
  it("leaves a complete theme out of the shared envelope", () => {
    const b = themed(["a:D", "b:E"], { D: 500, "E!": 1000 }, [quote("p", ["a", "b"], "s", 900, CHOSEN)]);
    expect(range(b)).toEqual([900, 900]);
    expect(themeStatus(b, "D").pooled).toEqual([]);
    expect(themeStatus(b, "E")).toMatchObject({ envelopeCents: 100000, lowCents: 90000, complete: true });
  });
  it("ties three themes through two packages, and excludes packages that share a line", () => {
    const three = ["a:D", "b:E", "c:E", "d:F"];
    const chosen = themed(three, { D: 100, E: 100, F: 100 }, [quote("p", ["a", "b"], "s", 150, CHOSEN), quote("q", ["c", "d"], "t", 100, CHOSEN)]);
    expect(themeStatus(chosen, "D")).toMatchObject({ envelopeCents: 30000, lowCents: 25000, pooled: ["E", "F"] });
    const rivals = themed(["a:D", "b:E"], { D: 0, E: 0 }, [quote("p", ["a", "b"], "s", 150), quote("q", ["a", "b"], "t", 100), quote("r", ["a", "b"], "t", 120)]);
    expect(range(rivals)).toEqual([100, 150]);
  });
  it("has nothing to say of a theme without an envelope", () => {
    expect(themeStatus(themed(["a:D"], { D: null }, [], { a: 10 }), "D")).toEqual({
      envelopeCents: null, complete: false, lowCents: 1000, highCents: 1000, packages: [], pooled: [],
    });
  });
});

describe("the target", () => {
  it("is optional", () => expect(targetStatus(budget())).toBeNull());
  it("shows its margin over the forecast's range, and what is not planned for yet", () => {
    const b = { ...themed(["a:D", "b", "c"], { D: 500 }, [quote("1", "c", "s", 100), quote("2", "c", "t", 300)], { b: 200 }), target: 1000 };
    // Forecast 800 to 1000; the offers for c are no plan yet.
    expect(targetStatus(b)).toEqual({ targetCents: 100000, marginLowCents: 0, marginHighCents: 20000, unallottedCents: 30000 });
  });
  it("goes below zero when passed", () => {
    expect(targetStatus({ ...themed(["a"], {}, [], { a: 700 }), target: 500 })).toMatchObject({ marginLowCents: -20000, unallottedCents: -20000 });
  });
});

describe("home-made", () => {
  const HOME = { home_made: true, made_by: "Robin" };
  const home = (over: Partial<BudgetQuote> = {}) => ({ ...quote("h", "a", "", 0, { ...HOME, ...over }), supplier_id: null });
  const rivals = (over: Partial<BudgetQuote> = {}) => themed(["a"], {}, [quote("1", "a", "s", 80), home(over)], { a: 50 });
  it("is compared with the vendors' offers, zero being a price", () => {
    const b = rivals();
    expect(lineOffers(b, b.lines[0]).map((o) => [o.quote.id, o.supplier?.name ?? null, overPlanned(b.lines[0], o)])).toEqual([["h", null, -5000], ["1", "S", 3000]]);
    expect(budgetForecast(b)).toMatchObject({ lowCents: 0, highCents: 8000 });
  });
  it("covers the line once chosen: nothing to sign, no vendor", () => {
    const b = rivals({ ...CHOSEN, unit_price: 12 });
    expect(lineStage(lineOffers(b, b.lines[0]))).toBe("home");
    expect(budgetTotals(b)).toEqual({ committedCents: 0, committedDeliveryCents: 0, chosenCents: 0, homeCents: 1200, deliveryUnknown: [] });
    expect(budgetForecast(b)).toMatchObject({ lowCents: 1200, highCents: 1200, settledCents: 1200, unpriced: [] });
    expect(supplierDeals(b).flatMap((d) => d.chosen)).toEqual([]);
    expect(groupLines(b, "supplier").map((g) => g.key)).toEqual(["home"]);
  });
  it("reads a step it does not know as to do", () => expect(["ready", "late"].map(progressOf)).toEqual(["ready", "todo"]));
  it("has nothing to compare without a price, a plan, or for a package", () => {
    const [a] = themed(["a"], {}, [], { a: 5 }).lines;
    const of = (q: BudgetQuote, cents: number | null) => ({ quote: q, supplier: null, lines: [a], cents });
    expect(overPlanned(a, of(home(), null))).toBeNull();
    expect(overPlanned(a, of(quote("p", ["a", "b"], "s", 9), 900))).toBeNull();
    expect(overPlanned({ ...a, planned_amount: null }, of(home(), 0))).toBeNull();
  });
});

describe("themes and moments", () => {
  it("lists a theme with no line yet", () => {
    expect(groupLines(themed(["a", "b:D"], { E: 10, D: null }), "category").map((g) => [g.key, g.lines.length])).toEqual([["E", 0], ["D", 1], [null, 1]]);
  });
  it("puts a line under each of its moments, in the programme's order", () => {
    const b = themed(["a", "b", "c"], {});
    const moment = (id: string, day: string, starts_at: string | null, day_part: string | null = null) => ({ id, day, starts_at, day_part, title: { en: id }, place: null, visibility: "guests" as const, is_step: null });
    b.moments = [moment("brunch", "2027-06-20", null, "morning"), moment("dinner", "2027-06-19", null, "evening"), moment("ceremony", "2027-06-19", "16:00:00")];
    b.lines[0].moment_ids = ["brunch", "ceremony"];
    b.lines[1].moment_ids = ["dinner", "gone"];
    expect(groupLines(b, "moment").map((g) => [g.key, g.lines.map((l) => l.id).join()])).toEqual([["ceremony", "a"], ["dinner", "b"], ["brunch", "a"], [null, "c"]]);
  });
});

describe("the moments offered for a line", () => {
  it("are the big steps, in order, and any already picked", () => {
    const b = themed(["a"], {});
    const moment = (id: string, starts_at: string, visibility: "guests" | "organisers", is_step: boolean | null) => ({
      id, day: "2027-06-19", starts_at, title: { en: id }, place: null, visibility, is_step,
    });
    b.moments = [
      moment("film", "22:00", "organisers", true), moment("ceremony", "16:00", "guests", null),
      moment("chairs", "12:00", "organisers", null), moment("aside", "18:00", "guests", false),
    ];
    expect(momentChoices(b, []).map((m) => m.id)).toEqual(["ceremony", "film"]);
    expect(momentChoices(b, ["chairs"]).map((m) => m.id)).toEqual(["chairs", "ceremony", "film"]);
  });
});

describe("rival choices", () => {
  it("are the chosen offers sharing at least a line, another supplier's or not", () => {
    const b = budget({ "chairs-lilac": CHOSEN, "tables-lilac": SIGNED });
    const set = quote("set", ["chairs", "cake"], "lilac", 700);
    expect(rivalChoices(b, set).map((o) => o.quote.id)).toEqual(["chairs-lilac"]);
    expect(rivalChoices(b, b.quotes[0])).toEqual([]);
  });
});

describe("suppliers", () => {
  it("puts the chosen ones first, and keeps those without an offer", () => {
    const deals = supplierDeals(budget({ "chairs-fern": CHOSEN }));
    expect(deals.map((d) => [d.supplier.id, d.lines.length, d.offers.length])).toEqual([["fern", 1, 2], ["lilac", 0, 2], ["idle", 0, 0]]);
    expect(deals[1].totalCents).toBe(0);
    expect(deals[0].deliveryCents).toBeNull();
    expect(deals[0].unsigned.map((o) => o.quote.id)).toEqual(["chairs-fern"]);
  });
  it("are under each of their services: their own and those of their lines", () => {
    const groups = dealsByService(supplierDeals({ ...budget(), suppliers: [...budget().suppliers, supplier("new")] }));
    expect(groups.map((g) => [g.service, g.deals.map((d) => d.supplier.id)])).toEqual([
      ["rental", ["fern", "lilac"]], ["music", ["idle"]], ["photo", ["idle"]], [null, ["new"]],
    ]);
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
