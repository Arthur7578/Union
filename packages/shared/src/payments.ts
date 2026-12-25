import type { Tables } from "./database.types";
import { budgetForecast, budgetTotals, cents, supplierDeals, type Budget, type BudgetOffer } from "./budget";
import { nextDays } from "./tasks";

/**
 * What is paid and to pay. A payment never adds to what is committed nor to
 * the forecast: it says how much of it has left the couple's account.
 *
 * It goes to a vendor, for one of their offers (`quote_id`; null when it is not
 * said, or for several), or, with no vendor, to a line
 * (a dress bought in a shop, materials for something home-made), or to
 * neither. Who pays is a name as typed. Days are "YYYY-MM-DD" and `today` is
 * always given. Union pays nobody and sends nothing.
 */
export const PAYMENT_STATUSES = ["due", "check", "paid"] as const;
/** to pay; to check (is it paid, is it the right amount?): not counted as
 *  paid; paid. */
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export const paymentStatusOf = (stored: string): PaymentStatus => PAYMENT_STATUSES.find((s) => s === stored) ?? "check";

export type BudgetPayment = Pick<
  Tables<"budget_payments">,
  "id" | "supplier_id" | "quote_id" | "line_id" | "label" | "amount" | "due_on" | "paid_on" | "payer_name" | "note" | "created_at"
> & { status: PaymentStatus };

export const PAYMENT_LABEL_MAX = 80;
export const PAYMENT_NOTE_MAX = 500;

export const isPaid = (p: BudgetPayment) => p.status === "paid";
export const isLatePayment = (p: BudgetPayment, today: string) => !isPaid(p) && p.due_on !== null && p.due_on < today;
const sum = (payments: readonly BudgetPayment[]) => payments.reduce((total, p) => total + cents(p.amount), 0);
const byAge = (a: BudgetPayment, b: BudgetPayment) => Date.parse(a.created_at) - Date.parse(b.created_at);
const byDay = (a: BudgetPayment, b: BudgetPayment) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") || byAge(a, b);

/** The schedule: to pay by day (the late ones are first by nature), then
 *  without a day, then paid, the last one first. */
export function paymentSchedule(payments: readonly BudgetPayment[]): { dated: BudgetPayment[]; undated: BudgetPayment[]; paid: BudgetPayment[] } {
  const open = payments.filter((p) => !isPaid(p)).sort(byDay);
  const day = (p: BudgetPayment) => p.paid_on ?? p.due_on ?? "";
  return {
    dated: open.filter((p) => p.due_on !== null),
    undated: open.filter((p) => p.due_on === null),
    paid: payments.filter(isPaid).sort((a, b) => day(b).localeCompare(day(a)) || byAge(b, a)),
  };
}

/** Late, or to pay within the days Today looks ahead for tasks too. */
export function duePayments(payments: readonly BudgetPayment[], today: string): BudgetPayment[] {
  const until = nextDays(today);
  return paymentSchedule(payments).dated.filter((p) => p.due_on! <= until);
}

export type VendorPayments = {
  payments: BudgetPayment[];
  paidCents: number;
  /** The part of it that pays for what is signed. */
  paidOnSignedCents: number;
  /** Written down and not paid yet, those to check included. */
  toComeCents: number;
  /** What is signed with them, delivery included when it is known. */
  committedCents: number;
  /** Signed and not paid. What was paid for an offer not signed is not in
   *  there: it pays for something else. */
  leftCents: number;
  /** What is signed minus every payment written down: above zero is missing
   *  from the schedule, below is too much. Null when there is nothing to
   *  compare: nothing signed, or no payment. */
  gapCents: number | null;
};

/** A vendor's payments against what is signed with them. */
export function vendorPayments(budget: Budget, supplierId: string): VendorPayments {
  const payments = budget.payments.filter((p) => p.supplier_id === supplierId);
  const deal = supplierDeals(budget).find((d) => d.supplier.id === supplierId);
  const committedCents = deal?.signedCents ?? 0;
  const unsigned = new Set(deal?.offers.filter((o) => !o.quote.signed_at).map((o) => o.quote.id));
  const onSigned = payments.filter((p) => p.quote_id === null || !unsigned.has(p.quote_id));
  const paidCents = sum(payments.filter(isPaid));
  const paidOnSignedCents = Math.min(sum(onSigned.filter(isPaid)), committedCents);
  return {
    payments,
    paidCents,
    paidOnSignedCents,
    toComeCents: sum(payments) - paidCents,
    committedCents,
    leftCents: committedCents - paidOnSignedCents,
    gapCents: committedCents > 0 && onSigned.length ? committedCents - sum(onSigned) : null,
  };
}

export type OfferPayments = {
  offer: BudgetOffer;
  payments: BudgetPayment[];
  paidCents: number;
  /** What is owed for it: its price, and the vendor's delivery when it is the
   *  only offer chosen from them. Null while the price is not known. */
  totalCents: number | null;
  /** The delivery in that total. Null when it is counted apart: it is the
   *  vendor's, for several offers, or this one is not chosen. */
  deliveryCents: number | null;
  /** What is owed minus what is paid. Null without a price: what is left
   *  cannot be said. */
  leftCents: number | null;
  /** What is left that no payment is written down for; below zero, the
   *  payments come to more than what is owed, a delivery counted apart
   *  allowed for. Null without a price. */
  unplannedCents: number | null;
  /** The next one to pay. */
  next: BudgetPayment | null;
};

/** One offer: what was paid for it, what is left, what comes next. */
export function offerPayments(budget: Budget, offer: BudgetOffer): OfferPayments {
  const payments = budget.payments.filter((p) => p.quote_id === offer.quote.id);
  const { dated, undated } = paymentSchedule(payments);
  const paidCents = sum(payments.filter(isPaid));
  const deal = supplierDeals(budget).find((d) => d.supplier.id === offer.supplier?.id);
  const alone = deal?.chosen.length === 1 && deal.chosen[0].quote.id === offer.quote.id;
  const deliveryCents = alone ? deal.deliveryCents : null;
  const totalCents = offer.cents === null ? null : offer.cents + (deliveryCents ?? 0);
  const unplanned = totalCents === null ? null : totalCents - sum(payments);
  // A payment can hold the delivery too: only what goes past it is too much.
  const apart = alone ? 0 : (deal?.deliveryCents ?? 0);
  return {
    offer,
    payments,
    paidCents,
    totalCents,
    deliveryCents,
    leftCents: totalCents === null ? null : Math.max(0, totalCents - paidCents),
    unplannedCents: unplanned === null ? null : unplanned < 0 ? Math.min(0, unplanned + apart) : unplanned,
    next: dated[0] ?? undated[0] ?? null,
  };
}

/** The offers money goes to: signed, or with a payment. Those with the nearest
 *  payment first, then those still owing something, then the settled ones. */
export function offersToPay(budget: Budget): OfferPayments[] {
  const day = (o: OfferPayments) => o.next?.due_on ?? (o.leftCents === 0 && !o.next ? "9999-2" : "9999-1");
  return supplierDeals(budget)
    .flatMap((d) => d.offers)
    .map((offer) => offerPayments(budget, offer))
    .filter((o) => o.payments.length > 0 || o.offer.quote.signed_at)
    .sort((a, b) => day(a).localeCompare(day(b)));
}

/** What a payment pays for: its offer's name, or the lines it covers; the line
 *  when there is no vendor. Null when it is not said. */
export function paymentSubject(budget: Budget, payment: Pick<BudgetPayment, "quote_id" | "line_id">): string | null {
  const quote = budget.quotes.find((q) => q.id === payment.quote_id);
  if (quote) return offerTitle(quote, budget);
  return budget.lines.find((l) => l.id === payment.line_id)?.name ?? null;
}
export const offerTitle = (quote: { name: string | null; line_ids: string[] }, budget: Pick<Budget, "lines">) =>
  quote.name ?? budget.lines.filter((l) => quote.line_ids.includes(l.id)).map((l) => l.name).join(", ");

/** How much of the committed amount is paid. `paidCents` and `leftCents` add up
 *  to it exactly; what was paid for anything else is apart: with no vendor, to
 *  one with nothing signed, or more than what is signed with them. */
export function paymentTotals(budget: Budget): { committedCents: number; paidCents: number; leftCents: number; outsideCents: number } {
  const { committedCents } = budgetTotals(budget);
  const paidCents = budget.suppliers.reduce((total, s) => total + vendorPayments(budget, s.id).paidOnSignedCents, 0);
  return { committedCents, paidCents, leftCents: committedCents - paidCents, outsideCents: sum(budget.payments.filter(isPaid)) - paidCents };
}

/** Payments written down with no vendor that nothing in the forecast counts:
 *  no line, or one with neither a price, a planned amount nor an envelope. */
export function uncountedPayments(budget: Budget): BudgetPayment[] {
  const unpriced = new Set(budgetForecast(budget).unpriced.map((l) => l.id));
  return budget.payments.filter((p) => p.supplier_id === null && (p.line_id === null || unpriced.has(p.line_id)));
}

/** What each person paid and has to pay, in the order they were first
 *  written; what has no name comes last, under null. */
export function paymentsByPayer(payments: readonly BudgetPayment[]): { payer: string | null; paidCents: number; toComeCents: number }[] {
  const groups = new Map<string, { payer: string | null; list: BudgetPayment[] }>();
  for (const p of [...payments].sort(byAge)) {
    const payer = p.payer_name?.trim() || null;
    const key = payer?.toLowerCase() ?? "";
    const group = groups.get(key) ?? { payer, list: [] };
    group.list.push(p);
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((a, b) => Number(a.payer === null) - Number(b.payer === null))
    .map(({ payer, list }) => {
      const paidCents = sum(list.filter(isPaid));
      return { payer, paidCents, toComeCents: sum(list) - paidCents };
    });
}
