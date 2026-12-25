import { describe, expect, it } from "vitest";
import {
  budgetForecast, budgetNotes, budgetTotals, duePayments, hasBudgetData, hasTaskIdea, isLatePayment, offerPayments, offersToPay, paymentSubject, supplierDeals, paymentsByPayer, paymentSchedule, paymentStatusOf, paymentTotals, uncountedPayments, vendorPayments,
  type Budget, type BudgetLine, type BudgetPayment, type BudgetQuote,
} from "@union/shared";

const at = "2026-12-20T10:00:00Z";
const SIGNED = { chosen_at: at, signed_at: at };
const line = (id: string, over: Partial<BudgetLine> = {}): BudgetLine => ({
  id, name: id, category: null, service: "decor", quantity: 1, planned_amount: null, handled_by: null, moment_ids: [], created_at: at, ...over,
});
const quote = (id: string, line_id: string, supplier_id: string | null, unit_price: number | null, over: Partial<BudgetQuote> = {}): BudgetQuote => ({
  id, line_ids: [line_id], supplier_id, name: null, unit_price, is_flat: true, to_confirm: false, note: null, included: [], options: [],
  chosen_at: null, signed_at: null, home_made: supplier_id === null, made_by: null, progress: "todo", sourcing: null, price_excl_tax: null, tax_rate: null, supply: {}, ...over,
});
const vendor = (id: string, delivery_fee: number | null = 0) => ({ id, name: id, delivery_fee, services: [], place: null, website: null, note: null, contacts: [] });
let age = 0;
const pay = (id: string, amount: number, over: Partial<BudgetPayment> = {}): BudgetPayment => ({
  id, supplier_id: null, quote_id: null, line_id: null, label: id, amount, due_on: null, status: "due", paid_on: null, payer_name: null, note: null,
  created_at: new Date(Date.UTC(2026, 11, 1) + age++ * 1000).toISOString(), ...over,
});
const PAID = { status: "paid" } as const;

/** Lilac signed at 1000 with 50 of delivery; Fern chosen, not signed, delivery
 *  unknown; an arch made at home. */
const budget = (payments: BudgetPayment[] = [], over: Partial<Budget> = {}): Budget => ({
  lines: [line("chairs"), line("lights"), line("arch")],
  suppliers: [vendor("lilac", 50), vendor("fern", null)],
  quotes: [quote("q1", "chairs", "lilac", 1000, SIGNED), quote("q2", "lights", "fern", 300, { chosen_at: at }), quote("q3", "arch", null, 80, { chosen_at: at })],
  categories: [], moments: [], target: null, payments, ...over,
});
const ids = (list: BudgetPayment[]) => list.map((p) => p.id);

describe("payments against what is committed", () => {
  it("never add to the committed amount nor to the forecast", () => {
    const paid = budget([pay("a", 400, { ...PAID, supplier_id: "lilac" }), pay("b", 5000, PAID)]);
    expect(budgetTotals(paid)).toEqual(budgetTotals(budget()));
    expect(budgetForecast(paid)).toEqual(budgetForecast(budget()));
  });
  it("split it into paid and left, delivery included, to the cent", () => {
    expect(paymentTotals(budget([pay("a", 400.1, { ...PAID, supplier_id: "lilac" }), pay("b", 200, { supplier_id: "lilac" })])))
      .toEqual({ committedCents: 105000, paidCents: 40010, leftCents: 64990, outsideCents: 0 });
  });
  it("say apart what was paid for anything else: nobody, nothing signed, or too much", () => {
    const totals = paymentTotals(budget([
      pay("over", 1100, { ...PAID, supplier_id: "lilac" }), pay("unsigned", 30, { ...PAID, supplier_id: "fern" }), pay("shop", 7, { ...PAID, line_id: "arch" }),
    ]));
    expect(totals).toEqual({ committedCents: 105000, paidCents: 105000, leftCents: 0, outsideCents: 5000 + 3000 + 700 });
  });
  it("do not count one to check as paid", () => {
    expect(vendorPayments(budget([pay("a", 400, { status: "check", supplier_id: "lilac" })]), "lilac"))
      .toMatchObject({ paidCents: 0, toComeCents: 40000, committedCents: 105000, leftCents: 105000 });
  });
  it("say the gap when the schedule does not add up, either way", () => {
    const gap = (...amounts: number[]) => vendorPayments(budget(amounts.map((a, i) => pay(`p${i}`, a, { supplier_id: "lilac", ...(i ? {} : PAID) }))), "lilac").gapCents;
    expect(gap(300, 700)).toBe(5000);
    expect(gap(300, 750)).toBe(0);
    expect(gap(300, 800)).toBe(-5000);
    // Nothing to compare: no payment, or nothing signed.
    expect(gap()).toBeNull();
    expect(vendorPayments(budget([pay("a", 10, { supplier_id: "fern" })]), "fern").gapCents).toBeNull();
    expect(vendorPayments(budget(), "nobody")).toMatchObject({ payments: [], committedCents: 0, gapCents: null });
  });
  it("find those nothing in the forecast counts", () => {
    const b = budget([pay("loose", 5), pay("arch", 5, { line_id: "arch" }), pay("dress", 5, { line_id: "dress" }), pay("vendor", 5, { supplier_id: "fern" })]);
    b.lines.push(line("dress"));
    expect(ids(uncountedPayments(b))).toEqual(["loose", "dress"]);
    b.lines[3] = line("dress", { planned_amount: 900 });
    expect(ids(uncountedPayments(b))).toEqual(["loose"]);
  });
});

describe("what a payment is for", () => {
  /** A venue with several offers: the place, without a price, and furniture. */
  const venue = (payments: BudgetPayment[], place: Partial<BudgetQuote> = {}, delivery: number | null = 0) =>
    budget(payments, {
      suppliers: [vendor("barn", delivery)],
      lines: [line("place", { service: "venue" }), line("sofas")],
      quotes: [quote("q-place", "place", "barn", null, place), quote("q-sofas", "sofas", "barn", 370)],
    });
  const of = (b: Budget, id: string) => offerPayments(b, supplierDeals(b).flatMap((d) => d.offers).find((o) => o.quote.id === id)!);
  const deposit = pay("deposit", 1500, { ...PAID, supplier_id: "barn", quote_id: "q-place" });
  const second = pay("second", 1000, { supplier_id: "barn", quote_id: "q-place", due_on: "2027-01-10" });

  it("cannot say what is left without a price, and points at the price", () => {
    const b = venue([deposit, second]);
    expect(of(b, "q-place")).toMatchObject({ paidCents: 150000, totalCents: null, leftCents: null, unplannedCents: null, next: { id: "second" } });
    expect(of(b, "q-sofas")).toMatchObject({ payments: [], paidCents: 0, next: null });
    expect(budgetNotes(b)).toMatchObject([{ kind: "paid_open", missing: "price", cents: 150000, offer: { quote: { id: "q-place" } } }]);
  });
  it("says what is paid, left and not planned once priced, then points at the signature", () => {
    const b = venue([deposit, second], { unit_price: 5000 });
    expect(of(b, "q-place")).toMatchObject({ leftCents: 350000, unplannedCents: 250000 });
    expect(budgetNotes(b)).toContainEqual(expect.objectContaining({ kind: "paid_open", missing: "signature" }));
    expect(budgetNotes(venue([deposit], { unit_price: 5000, ...SIGNED })).map((n) => n.kind)).not.toContain("paid_open");
  });
  it("counts the delivery with the only offer chosen, and never cries over for it otherwise", () => {
    const all = (amount: number) => [pay("all", amount, { supplier_id: "barn", quote_id: "q-place" })];
    expect(of(venue(all(5090), { unit_price: 5000, ...SIGNED }, 90), "q-place")).toMatchObject({ totalCents: 509000, deliveryCents: 9000, unplannedCents: 0 });
    // Not chosen: the delivery may be in the payment, so only what goes past it is too much.
    expect(of(venue(all(5090), { unit_price: 5000 }, 90), "q-place")).toMatchObject({ totalCents: 500000, deliveryCents: null, unplannedCents: 0 });
    expect(of(venue(all(5100), { unit_price: 5000 }, 90), "q-place").unplannedCents).toBe(-1000);
  });
  it("does not set money paid for one offer against another that is signed", () => {
    const b = venue([deposit]);
    b.quotes[1] = quote("q-sofas", "sofas", "barn", 370, SIGNED);
    expect(vendorPayments(b, "barn")).toMatchObject({ paidCents: 150000, paidOnSignedCents: 0, committedCents: 37000, leftCents: 37000, gapCents: null });
    expect(paymentTotals(b)).toEqual({ committedCents: 37000, paidCents: 0, leftCents: 37000, outsideCents: 150000 });
  });
  it("lists the offers money goes to: next payment first, the settled ones last", () => {
    const b = venue([pay("sofas", 370, { ...PAID, supplier_id: "barn", quote_id: "q-sofas" }), second], { unit_price: 5000 });
    expect(offersToPay(b).map((o) => o.offer.quote.id)).toEqual(["q-place", "q-sofas"]);
    expect(offersToPay(venue([])).length).toBe(0);
    // Signed, nothing paid yet: it is owed all the same.
    expect(offersToPay(venue([], { unit_price: 5000, ...SIGNED }))).toMatchObject([{ paidCents: 0, leftCents: 500000 }]);
  });
  it("names what it pays for: the offer, its lines, or the line itself", () => {
    const b = venue([], { name: "Whole weekend" });
    expect(paymentSubject(b, { quote_id: "q-place", line_id: null })).toBe("Whole weekend");
    expect(paymentSubject(b, { quote_id: "q-sofas", line_id: null })).toBe("sofas");
    expect(paymentSubject(b, { quote_id: null, line_id: "place" })).toBe("place");
    expect(paymentSubject(b, { quote_id: null, line_id: null })).toBeNull();
  });
});

describe("the schedule", () => {
  const list = [
    pay("none", 1), pay("may", 1, { due_on: "2027-05-01" }), pay("jan", 1, { due_on: "2027-01-10" }), pay("old", 1, { ...PAID, paid_on: "2026-11-01" }),
    pay("check", 1, { due_on: "2027-01-01", status: "check" }), pay("recent", 1, { ...PAID, due_on: "2026-12-01" }), pay("someday", 1, PAID),
  ];
  it("puts the next first, then those without a day, then the paid ones, last paid first", () => {
    const { dated, undated, paid } = paymentSchedule(list);
    expect([ids(dated), ids(undated), ids(paid)]).toEqual([["check", "jan", "may"], ["none"], ["recent", "old", "someday"]]);
  });
  it("is late the day after, and never once paid", () => {
    const jan = list[2];
    expect(isLatePayment(jan, "2027-01-10")).toBe(false);
    expect(isLatePayment(jan, "2027-01-11")).toBe(true);
    expect(isLatePayment({ ...jan, status: "paid" }, "2027-01-11")).toBe(false);
    expect(isLatePayment(list[0], "2027-01-11")).toBe(false);
  });
  it("gives Today the late ones and those within a week, not the rest", () => {
    expect(ids(duePayments(list, "2027-01-03"))).toEqual(["check", "jan"]);
    expect(ids(duePayments(list, "2027-01-02"))).toEqual(["check"]);
    expect(ids(duePayments(list, "2027-01-20"))).toEqual(["check", "jan"]);
  });
  it("reads a status it does not know as one to check, not as paid", () => {
    expect([paymentStatusOf("paid"), paymentStatusOf("refunded")]).toEqual(["paid", "check"]);
  });
  it("adds up by who pays, whatever the capitals, those with no name last", () => {
    expect(paymentsByPayer([pay("a", 10), pay("b", 20, { ...PAID, payer_name: "Robin" }), pay("c", 5.5, { payer_name: "robin " })])).toEqual([
      { payer: "Robin", paidCents: 2000, toComeCents: 550 }, { payer: null, paidCents: 0, toComeCents: 1000 },
    ]);
  });
});

describe("what Union points out", () => {
  const kinds = (b: Budget) => budgetNotes(b).map((n) => n.kind);
  it("names a chosen vendor whose delivery nobody asked for, and nothing else here", () => {
    expect(budgetNotes(budget())).toMatchObject([{ kind: "delivery_unknown", suppliers: [{ id: "fern" }] }]);
  });
  it("never flags a home-made line, nor what a suggested task speaks of", () => {
    const b = budget([], { suppliers: [vendor("lilac", 0)], quotes: [quote("q3", "arch", null, 0, { chosen_at: at })] });
    b.lines = [line("arch"), line("photos", { service: "photo" }), line("Bouquet", { service: null }), line("lights")];
    expect(b.lines.map(hasTaskIdea)).toEqual([false, true, true, false]);
    expect(budgetNotes(b)).toMatchObject([{ kind: "no_offer", lines: [{ id: "lights" }] }]);
  });
  it("says the target is exceeded only when even the cheapest way is over", () => {
    // 1000 + 50 of delivery, 300, 80 of materials.
    expect(kinds(budget([], { target: 1430 }))).not.toContain("target_over");
    expect(budgetNotes(budget([], { target: 1400 }))[0]).toEqual({ kind: "target_over", cents: 3000 });
  });
  it("says an exceeded envelope once, even when two are counted together", () => {
    const category = (name: string, planned_amount: number) => ({ name, planned_amount, complete: false });
    const b = budget([], { categories: [category("Decor", 400), category("Hire", 500), category("Free", 10)] });
    b.lines = [line("chairs", { category: "Decor" }), line("lights", { category: "Hire" })];
    b.quotes = [{ ...quote("set", "chairs", "lilac", 1000, SIGNED), line_ids: ["chairs", "lights"] }];
    expect(budgetNotes(b).filter((n) => n.kind === "envelope_over")).toEqual([{ kind: "envelope_over", theme: "Decor", pooled: ["Hire"], cents: 10000 }]);
  });
  it("says which payments do not add up, and those outside the forecast", () => {
    const b = budget([pay("a", 900, { supplier_id: "lilac" }), pay("shop", 12, PAID)]);
    expect(budgetNotes(b)).toMatchObject([
      { kind: "payments_gap", supplier: { id: "lilac" }, cents: 15000 }, { kind: "payments_uncounted", count: 1, cents: 1200 }, { kind: "delivery_unknown" },
    ]);
  });
  it("needs a price or a payment before it has much to say", () => {
    expect(hasBudgetData(budget([], { quotes: [] }))).toBe(false);
    expect(hasBudgetData(budget([], { quotes: [quote("q", "chairs", "lilac", null)] }))).toBe(false);
    expect(hasBudgetData(budget())).toBe(true);
    expect(hasBudgetData(budget([pay("a", 1)], { quotes: [] }))).toBe(true);
  });
});
