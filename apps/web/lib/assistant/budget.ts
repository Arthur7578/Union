import {
  budgetForecast, budgetTotals, isLatePayment, lineOffers, lineOwner, lineStage, offerTitle, paymentSubject, paymentTotals, targetStatus, vendorPayments,
  type Budget, type BudgetLine,
} from "@union/shared";
import { readBudget } from "@/lib/budgetRead";
import type { Scope } from "./server";
import { before, given, needChange, recapOf, RefusedByUnion } from "./wedding";

const euros = (cents: number) => cents / 100;

/** The sums, as the Budget page gives them (packages/shared/src/budget.ts). */
export function budgetSummary(budget: Budget) {
  const totals = budgetTotals(budget);
  const forecast = budgetForecast(budget);
  const paid = paymentTotals(budget);
  const target = targetStatus(budget);
  return {
    currency: "EUR",
    forecast: { low: euros(forecast.lowCents), high: euros(forecast.highCents) },
    target: target ? euros(target.targetCents) : null,
    signed: euros(totals.committedCents),
    chosen_not_signed: euros(totals.chosenCents),
    home_made: euros(totals.homeCents),
    paid_of_signed: euros(paid.paidCents),
    left_to_pay_of_signed: euros(paid.leftCents),
    paid_for_anything_else: euros(paid.outsideCents),
    not_counted: {
      lines_without_any_amount: forecast.unpriced.map((l) => l.name),
      vendors_with_unknown_delivery_fee: totals.deliveryUnknown,
    },
  };
}

export const paymentView = (budget: Budget, today: string) => (p: Budget["payments"][number]) => ({
  label: p.label, amount: p.amount, status: p.status, due_on: p.due_on, late: isLatePayment(p, today), paid_on: p.paid_on, paid_by: p.payer_name,
  vendor: budget.suppliers.find((s) => s.id === p.supplier_id)?.name ?? null, for: paymentSubject(budget, p), note: p.note,
});

function lineView(budget: Budget, line: BudgetLine) {
  const offers = lineOffers(budget, line);
  return {
    id: line.id, name: line.name, category: line.category, quantity: line.quantity, planned_amount: line.planned_amount,
    handled_by: lineOwner(line, offers.find((o) => o.quote.chosen_at)),
    stage: lineStage(offers),
    offers: offers.map((o) => ({
      name: offerTitle(o.quote, budget),
      vendor: o.quote.home_made ? null : (o.supplier?.name ?? null),
      home_made: o.quote.home_made,
      total_price: o.cents === null ? null : euros(o.cents),
      // A package has one price for all its lines, never split between them.
      price_covers: o.lines.map((l) => l.name),
      chosen: !!o.quote.chosen_at, signed: !!o.quote.signed_at, note: o.quote.note,
    })),
  };
}

export async function readBudgetFor({ supabase, wedding, today }: Scope) {
  const budget = await readBudget(supabase, wedding.id);
  return {
    summary: budgetSummary(budget),
    themes: budget.categories.map((c) => ({ name: c.name, planned_amount: c.planned_amount })),
    lines: budget.lines.map((l) => lineView(budget, l)),
    vendors: budget.suppliers.map((s) => {
      const paid = vendorPayments(budget, s.id);
      return {
        name: s.name, place: s.place, website: s.website, note: s.note, delivery_fee: s.delivery_fee,
        contacts: s.contacts.map(({ name, role, phone, email }) => ({ name, role, phone, email })),
        signed: euros(paid.committedCents), paid: euros(paid.paidCents), left_to_pay_of_signed: euros(paid.leftCents),
      };
    }),
    payments: budget.payments.map(paymentView(budget, today)),
  };
}

type Fields = Partial<Pick<BudgetLine, "category" | "quantity" | "planned_amount" | "handled_by">>;

export async function addBudgetLines(scope: Scope, input: { lines: ({ name: string } & Fields)[] }) {
  const rows = input.lines.map((l) => ({
    wedding_id: scope.wedding.id, name: l.name, category: l.category ?? null, quantity: l.quantity ?? 1,
    planned_amount: l.planned_amount ?? null, handled_by: l.handled_by ?? null,
  }));
  scope.confirm({ add_budget_lines: rows.map(recapOf) });
  const { data, error } = await scope.supabase.from("budget_lines").insert(rows).select("id");
  if (error) throw error;
  return summaryAfter(scope, data.map((l) => l.id), "added");
}

export async function updateBudgetLine(scope: Scope, { line_id, ...fields }: { line_id: string; name?: string } & Fields) {
  const patch = given(fields);
  needChange(patch);
  const budget = await readBudget(scope.supabase, scope.wedding.id);
  const was = budget.lines.find((l) => l.id === line_id);
  if (!was) throw new RefusedByUnion("No such budget line in this wedding. get_budget gives them.");
  // Who makes a home-made thing is who handles it, and is kept on the offer.
  if (patch.handled_by !== undefined && lineOffers(budget, was).some((o) => o.quote.chosen_at && o.quote.home_made)) {
    throw new RefusedByUnion("This line is home-made: who makes it is changed in Union, on the line itself.");
  }
  scope.confirm({ change_budget_line: was.name, from: before(was, patch), to: patch });
  const { data, error } = await scope.supabase.from("budget_lines").update(patch).eq("id", line_id).eq("wedding_id", scope.wedding.id).select("id");
  if (error) throw error;
  if (!data.length) throw new RefusedByUnion("This line was deleted in the meantime.");
  return { ...(await summaryAfter(scope, [line_id], "changed")), before: before(was, patch) };
}

/** The lines as stored and what the budget comes to now, so the assistant has
 *  no sum to make. */
async function summaryAfter({ supabase, wedding }: Scope, ids: string[], key: "added" | "changed") {
  const budget = await readBudget(supabase, wedding.id);
  return { [key]: budget.lines.filter((l) => ids.includes(l.id)).map((l) => lineView(budget, l)), summary: budgetSummary(budget) };
}
