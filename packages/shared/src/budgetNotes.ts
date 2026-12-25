import { budgetForecast, cents, lineOffers, supplierDeals, themeStatus, type Budget, type BudgetLine, type BudgetOffer, type BudgetSupplier } from "./budget";
import { offersToPay, uncountedPayments, vendorPayments } from "./payments";
import { hasTaskIdea } from "./taskIdeas";

/**
 * What Union points out in the budget: facts worked out from what the couple
 * wrote, each with one place to fix it. Never a saving, never a guess. What the
 * suggested tasks (taskIdeas.ts) already speak of is left to them, and a line
 * the couple makes themselves lacks nothing.
 */
export type BudgetNote =
  /** Even the cheapest forecast is over the target. */
  | { kind: "target_over"; cents: number }
  /** Even the cheapest way is over the envelope; `pooled` share it. */
  | { kind: "envelope_over"; theme: string; pooled: string[]; cents: number }
  /** Signed, against every payment written down: above zero is missing. */
  | { kind: "payments_gap"; supplier: BudgetSupplier; cents: number }
  /** Something is paid for an offer, but its price is missing (nobody can say
   *  what is left), or it is not marked signed (it is not committed). */
  | { kind: "paid_open"; offer: BudgetOffer; missing: "price" | "signature"; cents: number }
  /** Payments nothing in the forecast counts. */
  | { kind: "payments_uncounted"; count: number; cents: number }
  /** Chosen, and nobody asked what the delivery costs. */
  | { kind: "delivery_unknown"; suppliers: BudgetSupplier[] }
  /** Lines nobody made an offer for, that no suggested task covers. */
  | { kind: "no_offer"; lines: BudgetLine[] };

/** The most costly to miss first. */
export function budgetNotes(budget: Budget): BudgetNote[] {
  const notes: BudgetNote[] = [];
  const { lowCents } = budgetForecast(budget);
  if (budget.target !== null && lowCents > cents(budget.target)) notes.push({ kind: "target_over", cents: lowCents - cents(budget.target) });

  const seen = new Set<string>();
  for (const { name } of budget.categories) {
    if (seen.has(name)) continue;
    const status = themeStatus(budget, name);
    // Envelopes counted together are over together: said once.
    for (const theme of status.pooled) seen.add(theme);
    if (status.envelopeCents !== null && status.lowCents > status.envelopeCents) {
      notes.push({ kind: "envelope_over", theme: name, pooled: status.pooled, cents: status.lowCents - status.envelopeCents });
    }
  }

  const deals = supplierDeals(budget);
  for (const { supplier } of deals) {
    const { gapCents } = vendorPayments(budget, supplier.id);
    if (gapCents) notes.push({ kind: "payments_gap", supplier, cents: gapCents });
  }
  for (const { offer, paidCents } of offersToPay(budget)) {
    if (paidCents > 0 && !offer.quote.signed_at) notes.push({ kind: "paid_open", offer, missing: offer.cents === null ? "price" : "signature", cents: paidCents });
  }
  const uncounted = uncountedPayments(budget);
  if (uncounted.length) notes.push({ kind: "payments_uncounted", count: uncounted.length, cents: uncounted.reduce((sum, p) => sum + cents(p.amount), 0) });
  const toAsk = deals.filter((d) => d.chosen.length && d.deliveryCents === null).map((d) => d.supplier);
  if (toAsk.length) notes.push({ kind: "delivery_unknown", suppliers: toAsk });
  const bare = budget.lines.filter((line) => !lineOffers(budget, line).length && !hasTaskIdea(line));
  if (bare.length) notes.push({ kind: "no_offer", lines: bare });
  return notes;
}

/** Whether there is enough for notes to mean something: a price or a payment. */
export const hasBudgetData = (budget: Budget) => budget.payments.length > 0 || budget.quotes.some((q) => q.unit_price !== null);
