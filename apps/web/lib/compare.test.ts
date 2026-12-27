import { describe, expect, it } from "vitest";
import {
  budgetForecast, canCompare, compareScopes, compareVendors, HOME_CONTENDER, likeForLike, quoteCents, scopeId,
  type Budget, type BudgetLine, type BudgetQuote,
} from "@union/shared";

const at = "2026-12-20T10:00:00Z";
const line = (id: string, over: Partial<BudgetLine> = {}): BudgetLine => ({
  id, name: id, category: "Decor", service: "decor", quantity: 1, planned_amount: null, handled_by: null, moment_ids: [], created_at: at, ...over,
});
const quote = (lines: string | string[], supplier_id: string | null, unit_price: number | null, over: Partial<BudgetQuote> = {}): BudgetQuote => ({
  id: `${supplier_id ?? "home"}:${[lines].flat().join("+")}:${unit_price}`, line_ids: [lines].flat(), supplier_id, name: null, unit_price, is_flat: true, to_confirm: false, note: null,
  included: [], options: [], chosen_at: null, signed_at: null, home_made: supplier_id === null, made_by: null, progress: "todo", sourcing: null,
  price_excl_tax: null, tax_rate: null, supply: {}, ...over,
});
const budgetOf = (lines: BudgetLine[], fees: Record<string, number | null>, quotes: BudgetQuote[]): Budget => ({
  lines, quotes, categories: [], moments: [], target: null, payments: [],
  suppliers: Object.entries(fees).map(([id, delivery_fee]) => ({ id, name: id, delivery_fee, services: [], place: null, website: null, note: null, contacts: [] })),
});
const compare = (b: Budget) => compareVendors(b, b.lines);
const standing = (b: Budget, id: string) => compare(b).standings.find((s) => s.contender.id === id)!;
const ids = (lines: BudgetLine[]) => lines.map((l) => l.id);

describe("everything with one vendor", () => {
  const b = budgetOf([line("a"), line("b"), line("c")], { few: 0, many: 30 }, [
    quote("a", "few", 50), quote("a", "many", 40), quote("b", "many", 60), quote("c", "many", null),
  ]);
  it("says how many lines a total covers, and puts the one covering most first", () => {
    expect(compare(b).standings.map((s) => [s.contender.id, s.all.lines.length, s.all.totalCents])).toEqual([["many", 2, 13000], ["few", 1, 5000]]);
  });
  it("sets each total against the same lines anywhere", () => {
    // Line a alone: 50 at few, 40 + 30 of delivery at many.
    expect(standing(b, "few").best.totalCents).toBe(5000);
    expect(standing(b, "many").best).toMatchObject({ totalCents: 13000 });
    expect(standing(b, "many").contested).toBe(1);
  });
  it("tells a price to ask for from no offer", () => {
    expect(ids(standing(b, "many").toAsk)).toEqual(["c"]);
    expect(compare(b).cells.many.c).toMatchObject({ cents: null, alone: [{ cents: null }] });
    expect(compare(b).cells.few.c).toEqual({ alone: [], packages: [], cents: null });
    expect(ids(compare(b).bare)).toEqual([]);
  });
  it("counts one of a vendor's two offers for a line, never both", () => {
    const two = budgetOf([line("a")], { v: 0 }, [quote("a", "v", 80), quote("a", "v", 50)]);
    expect(standing(two, "v").all).toMatchObject({ totalCents: 5000, offers: [{ cents: 5000 }] });
    expect(compare(two).cells.v.a.alone).toHaveLength(2);
  });
  it("names a delivery nobody knows, and counts prices to confirm", () => {
    const u = budgetOf([line("a"), line("b")], { v: null }, [quote("a", "v", 80, { to_confirm: true }), quote("b", "v", 5)]);
    expect(standing(u, "v").all).toMatchObject({ totalCents: 8500, deliveryUnknown: [{ id: "v" }], toConfirm: 1 });
  });
  it("adds no delivery that another chosen line already carries", () => {
    const b2 = budgetOf([line("a"), line("elsewhere")], { v: 90 }, [quote("a", "v", 10), quote("elsewhere", "v", 20, { chosen_at: at })]);
    expect(compareVendors(b2, [b2.lines[0]]).standings[0].all).toMatchObject({ totalCents: 1000, deliveryCents: 0, deliveryCounted: [{ id: "v" }] });
    // Chosen within what is compared, it is still in question.
    expect(compare(b2).standings[0].all.totalCents).toBe(12000);
  });
  it("lets what the couple makes compete, with no delivery", () => {
    const h = budgetOf([line("a")], { v: 20 }, [quote("a", "v", 30), quote("a", null, 45)]);
    expect(standing(h, HOME_CONTENDER).all.totalCents).toBe(4500);
    expect(compare(h).best.offers[0].quote.home_made).toBe(true);
  });
  it("leaves signed lines out, and the packages that touch them", () => {
    const s = budgetOf([line("a"), line("b")], { v: 0, w: 0 }, [quote("a", "v", 10, { chosen_at: at, signed_at: at }), quote("b", "w", 20), quote(["a", "b"], "w", 25)]);
    expect(compare(s)).toMatchObject({ lines: [{ id: "b" }], settled: [{ id: "a" }], leftOut: [{ cents: 2500 }] });
    expect(standing(s, "w").all.totalCents).toBe(2000);
  });
});

describe("a package", () => {
  const b = budgetOf([line("a"), line("b"), line("c")], { v: 0, w: 0 }, [
    quote(["a", "b"], "v", 100), quote("a", "v", 70), quote("b", "v", 60), quote("a", "w", 40), quote("b", "w", 55), quote("c", "w", 5),
  ]);
  it("is taken whole when it is the cheaper way, and never beside its parts", () => {
    expect(standing(b, "v").all).toMatchObject({ totalCents: 10000, offers: [{ lines: [{ id: "a" }, { id: "b" }] }] });
    expect(standing(b, "v").best.totalCents).toBe(9500);
  });
  it("shows apart from the prices of a line alone", () => {
    expect(compare(b).cells.v.a).toMatchObject({ cents: 7000, packages: [{ cents: 10000 }] });
  });
  it("that reaches other lines is left out and said", () => {
    const part = compareVendors(b, [b.lines[0]]);
    expect(part.leftOut.map((o) => o.cents)).toEqual([10000]);
    expect(part.standings.find((s) => s.contender.id === "v")!.all.totalCents).toBe(7000);
  });
});

describe("the cheapest way, line by line", () => {
  it("gives up lower prices once their deliveries are added", () => {
    const b = budgetOf([line("a"), line("b")], { near: 20, far: 100 }, [quote("a", "near", 50), quote("b", "near", 50), quote("b", "far", 30)]);
    const { best, lowestPrices } = compare(b);
    expect(best).toMatchObject({ totalCents: 12000, deliveryCents: 2000 });
    expect(lowestPrices).toMatchObject({ totalCents: 20000, goodsCents: 8000 });
  });
  it("covers the most lines first, even with a dear delivery", () => {
    const b = budgetOf([line("a"), line("b")], { near: 0, far: 500 }, [quote("a", "near", 50), quote("b", "far", 30)]);
    expect(compare(b).best.totalCents).toBe(58000);
  });

  it("is never beaten by any other way to cover as much (every way tried)", () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 150; round++) {
      const lines = ["a", "b", "c", "d"].map((id) => line(id));
      const vendors = ["u", "v", "w", "x"];
      const fees = Object.fromEntries(vendors.map((v) => [v, [0, 15, 40, null][random(4)]]));
      const quotes = Array.from({ length: 9 }, (_, i) => {
        const first = random(4);
        const covered = random(3) ? [first] : [...new Set([first, random(4)])];
        return quote(covered.map((l) => lines[l].id), vendors[random(4)], 5 + random(60), { id: `q${i}` });
      });
      const b = budgetOf(lines, fees, quotes);
      let count = 0;
      let least = 0;
      for (let set = 0; set < 1 << quotes.length; set++) {
        const taken = quotes.filter((_, i) => set & (1 << i));
        const covered = taken.flatMap((q) => q.line_ids);
        if (new Set(covered).size !== covered.length) continue;
        const total = taken.reduce((sum, q) => sum + q.unit_price!, 0) + [...new Set(taken.map((q) => q.supplier_id!))].reduce((sum, v) => sum + (fees[v] ?? 0), 0);
        if (covered.length > count || (covered.length === count && total < least)) [count, least] = [covered.length, total];
      }
      const { best } = compare(b);
      expect([best.lines.length, best.totalCents], `round ${round}`).toEqual([count, least * 100]);
    }
  });
  it("answers quickly with many lines and vendors", () => {
    const lines = Array.from({ length: 40 }, (_, i) => line(`l${i}`));
    const vendors = Array.from({ length: 10 }, (_, i) => `v${i}`);
    const quotes = vendors.flatMap((v, i) => [
      ...lines.filter((_, l) => (l + i) % 2).map((l, n) => quote(l.id, v, 20 + ((n * 7 + i * 13) % 30))),
      quote([lines[i].id, lines[i + 12].id, lines[i + 25].id], v, 45),
    ]);
    const start = performance.now();
    expect(compare(budgetOf(lines, Object.fromEntries(vendors.map((v, i) => [v, 20 + i * 5])), quotes)).best.lines).toHaveLength(40);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe("like for like", () => {
  it("keeps only the lines all of them price, delivery once each", () => {
    const b = budgetOf([line("a"), line("b"), line("c")], { v: 10, w: 0 }, [
      quote("a", "v", 20), quote("b", "v", 20), quote("a", "w", 25), quote("b", "w", 30), quote("c", "w", 900),
    ]);
    const { lines, baskets } = likeForLike(b, compare(b), ["v", "w"]);
    expect(ids(lines)).toEqual(["a", "b"]);
    expect(Object.fromEntries(baskets.map((x) => [x.contender.id, x.basket.totalCents]))).toEqual({ v: 5000, w: 5500 });
  });
  it("drops the lines of a package that the other does not cover in full", () => {
    const b = budgetOf([line("a"), line("b"), line("c")], { v: 0, w: 0 }, [quote(["a", "b"], "v", 50), quote("c", "v", 5), quote("a", "w", 20), quote("c", "w", 8)]);
    expect(ids(likeForLike(b, compare(b), ["v", "w"]).lines)).toEqual(["c"]);
  });
  it("says so when they share nothing", () => {
    const b = budgetOf([line("a"), line("b")], { v: 0, w: 0 }, [quote("a", "v", 50), quote("b", "w", 5)]);
    expect(likeForLike(b, compare(b), ["v", "w"]).lines).toEqual([]);
  });
});

describe("what to compare on", () => {
  const b = budgetOf([line("hall", { category: "Place", service: "venue" }), line("a"), line("b")], { v: 0, w: 0, hall: 0 }, [
    quote("hall", "hall", 5000), quote("a", "v", 1), quote("a", "w", 2), quote("b", "v", null), quote("b", "w", 2),
  ]);
  it("opens where vendors meet, and still offers every line", () => {
    const { scopes, start } = compareScopes(b);
    expect(scopeId(start)).toBe("category:Decor");
    expect(scopes.map(scopeId)).toEqual(["category:Place", "category:Decor", "service:venue", "service:decor", "all"]);
  });
  it("falls back to every line when nobody meets", () => {
    expect(scopeId(compareScopes(budgetOf([line("a")], { v: 0 }, [quote("a", "v", 1)])).start)).toBe("all");
  });
  it("needs two of them", () => {
    expect(canCompare(b)).toBe(true);
    expect(canCompare(budgetOf([line("a")], { v: 0 }, [quote("a", "v", 1)]))).toBe(false);
    expect(compare(budgetOf([line("a")], {}, []))).toMatchObject({ standings: [], bare: [{ id: "a" }], best: { totalCents: 0 } });
  });
  it("changes no figure of the budget", () => {
    const before = JSON.stringify([b, budgetForecast(b)]);
    compare(b);
    expect(JSON.stringify([b, budgetForecast(b)])).toBe(before);
  });
  it("reads a price typed without tax as the budget does", () => {
    const q = quote("a", "v", 1.19, { is_flat: false, price_excl_tax: 0.99, tax_rate: 20 });
    const t = budgetOf([line("a", { quantity: 100 })], { v: 0 }, [q]);
    expect(standing(t, "v").all.totalCents).toBe(quoteCents(q, 100));
  });
});
