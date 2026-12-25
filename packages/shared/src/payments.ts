import type { Tables } from "./database.types";
import { budgetForecast, budgetTotals, cents, supplierDeals, type Budget } from "./budget";
import { nextDays } from "./tasks";

/**
 * What is paid and to pay. A payment never adds to what is committed nor to
 * the forecast: it says how much of it has left the couple's account.
 *
 * It goes to a vendor (for their whole quote), or, with no vendor, to a line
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
  "id" | "supplier_id" | "line_id" | "label" | "amount" | "due_on" | "paid_on" | "payer_name" | "note" | "created_at"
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
  /** Written down and not paid yet, those to check included. */
  toComeCents: number;
  /** What is signed with them, delivery included when it is known. */
  committedCents: number;
  /** Signed and not paid. */
  leftCents: number;
  /** What is signed minus every payment written down: above zero is missing
   *  from the schedule, below is too much. Null when there is nothing to
   *  compare: nothing signed, or no payment. */
  gapCents: number | null;
};

/** A vendor's payments against what is signed with them. */
export function vendorPayments(budget: Budget, supplierId: string): VendorPayments {
  const payments = budget.payments.filter((p) => p.supplier_id === supplierId);
  const committedCents = supplierDeals(budget).find((d) => d.supplier.id === supplierId)?.signedCents ?? 0;
  const paidCents = sum(payments.filter(isPaid));
  const toComeCents = sum(payments) - paidCents;
  return {
    payments,
    paidCents,
    toComeCents,
    committedCents,
    leftCents: Math.max(0, committedCents - paidCents),
    gapCents: committedCents > 0 && payments.length ? committedCents - paidCents - toComeCents : null,
  };
}

/** How much of the committed amount is paid. `paidCents` and `leftCents` add up
 *  to it exactly; what was paid for anything else is apart: with no vendor, to
 *  one with nothing signed, or more than what is signed with them. */
export function paymentTotals(budget: Budget): { committedCents: number; paidCents: number; leftCents: number; outsideCents: number } {
  const { committedCents } = budgetTotals(budget);
  const paidCents = budget.suppliers.reduce((total, s) => {
    const own = vendorPayments(budget, s.id);
    return total + Math.min(own.paidCents, own.committedCents);
  }, 0);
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
