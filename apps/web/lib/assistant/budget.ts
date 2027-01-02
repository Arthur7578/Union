import {
  budgetForecast, budgetTotals, isLatePayment, lineOffers, lineOwner, lineStage, offerTitle, paymentSubject, priceWithTax, quoteCents, paymentTotals, targetStatus, vendorPayments,
  type Budget, type BudgetLine, type BudgetQuote, type BudgetSupplier, type Json,
} from "@union/shared";
import { readBudget } from "@/lib/budgetRead";
import { isMany } from "./confirm";
import { missing } from "./missing";
import type { Scope } from "./server";
import { nearNames } from "./near";
import { before, fold, given, needChange, recapOf, RefusedByUnion } from "./wedding";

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

export function lineView(budget: Budget, line: BudgetLine) {
  const offers = lineOffers(budget, line);
  return {
    id: line.id, name: line.name, category: line.category, quantity: line.quantity, planned_amount: line.planned_amount,
    handled_by: lineOwner(line, offers.find((o) => o.quote.chosen_at)),
    stage: lineStage(offers),
    offers: offers.map((o) => ({
      id: o.quote.id,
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

export function vendorView(budget: Budget, s: BudgetSupplier) {
  const paid = vendorPayments(budget, s.id);
  return {
    id: s.id, name: s.name, place: s.place, website: s.website, note: s.note, delivery_fee: s.delivery_fee,
    contacts: s.contacts.map(({ name, role, phone, email }) => ({ name, role, phone, email })),
    signed: euros(paid.committedCents), paid: euros(paid.paidCents), left_to_pay_of_signed: euros(paid.leftCents),
  };
}

export const SECTIONS = ["lines", "vendors", "payments"] as const;

/** The whole budget, or less of it: the sums always speak of all of it. */
export async function readBudgetFor({ supabase, wedding, today }: Scope, { search, sections = SECTIONS }: { search?: string; sections?: readonly (typeof SECTIONS)[number][] }) {
  const budget = await readBudget(supabase, wedding.id);
  const found = (...texts: (string | null | undefined)[]) => search === undefined || texts.some((text) => fold(text ?? "").includes(fold(search)));
  const lines = () => budget.lines.map((l) => lineView(budget, l)).filter((l) => found(l.name, l.category, l.handled_by, ...l.offers.flatMap((o) => [o.name, o.vendor])));
  const vendors = () => budget.suppliers.filter((s) => found(s.name, s.place, ...s.services, ...s.contacts.map((c) => c.name))).map((s) => vendorView(budget, s));
  const payments = () => budget.payments.map(paymentView(budget, today)).filter((p) => found(p.label, p.vendor, p.for, p.paid_by));
  return {
    summary: budgetSummary(budget),
    ...(sections.includes("lines") ? { themes: budget.categories.map((c) => ({ name: c.name, planned_amount: c.planned_amount })), lines: lines() } : {}),
    ...(sections.includes("vendors") ? { vendors: vendors() } : {}),
    ...(sections.includes("payments") ? { payments: payments() } : {}),
  };
}

type Fields = Partial<Pick<BudgetLine, "category" | "quantity" | "planned_amount" | "handled_by">>;

export async function addBudgetLines(scope: Scope, input: { lines: ({ name: string } & Fields)[] }) {
  const rows = input.lines.map((l) => ({
    wedding_id: scope.wedding.id, name: l.name, category: l.category ?? null, quantity: l.quantity ?? 1,
    planned_amount: l.planned_amount ?? null, handled_by: l.handled_by ?? null,
  }));
  if (isMany(rows)) scope.confirm({ add_budget_lines: rows.map(recapOf) });
  const { data, error } = await scope.supabase.from("budget_lines").insert(rows).select("id");
  if (error) throw error;
  return summaryAfter(scope, data.map((l) => l.id), "added");
}

export async function updateBudgetLine(scope: Scope, { line_id, ...fields }: { line_id: string; name?: string } & Fields) {
  const patch = given(fields);
  needChange(patch);
  const budget = await readBudget(scope.supabase, scope.wedding.id);
  const was = budget.lines.find((l) => l.id === line_id);
  if (!was) throw await missing(scope, line_id, "No such budget line in this wedding. get_budget gives them.");
  // Who makes a home-made thing is who handles it, and is kept on the offer.
  if (patch.handled_by !== undefined && lineOffers(budget, was).some((o) => o.quote.chosen_at && o.quote.home_made)) {
    throw new RefusedByUnion("This line is home-made: who makes it is changed in Union, on the line itself.");
  }
  const { data, error } = await scope.supabase.from("budget_lines").update(patch).eq("id", line_id).eq("wedding_id", scope.wedding.id).select("id");
  if (error) throw error;
  if (!data.length) throw new RefusedByUnion("This line was deleted in the meantime.");
  return { ...(await summaryAfter(scope, [line_id], "changed")), before: before(was, patch) };
}

type Price = { price?: number | null; price_excl_tax?: number; tax_rate?: number; price_is_per_piece?: boolean };
type Offer = Price & { vendor: string; line_ids: string[]; name?: string; price?: number; note?: string };

/** The price as stored: tax included, with what was typed when it was without. */
function priceOf(o: Price) {
  if (o.price !== undefined && o.price_excl_tax !== undefined) throw new RefusedByUnion("Give price (tax included) or price_excl_tax with tax_rate, not both.");
  if ((o.price_excl_tax === undefined) !== (o.tax_rate === undefined)) throw new RefusedByUnion("A price without tax needs its tax_rate, and the other way round. Ask the person if the offer does not say.");
  return o.price_excl_tax !== undefined && o.tax_rate !== undefined
    ? { unit_price: priceWithTax(o.price_excl_tax, o.tax_rate), price_excl_tax: o.price_excl_tax, tax_rate: o.tax_rate }
    : { unit_price: o.price ?? null, price_excl_tax: null, tax_rate: null };
}

async function linesOf(scope: Scope, budget: Budget, ids: string[]) {
  for (const id of ids) {
    if (!budget.lines.some((l) => l.id === id)) throw await missing(scope, id, "No such budget line in this wedding. get_budget gives them; add_budget_lines adds one.");
  }
  return budget.lines.filter((l) => ids.includes(l.id));
}

/** A vendor's offer as received: neither chosen nor signed, whatever it costs. */
export async function addOffer(scope: Scope, o: Offer) {
  const { supabase, wedding } = scope;
  const price = priceOf(o);
  const line_ids = [...new Set(o.line_ids)];
  if (o.price_is_per_piece && line_ids.length > 1) throw new RefusedByUnion("An offer for several lines has one price for all of them.");
  const budget = await readBudget(supabase, wedding.id);
  const lines = await linesOf(scope, budget, line_ids);

  const known = budget.suppliers.find((s) => fold(s.name) === fold(o.vendor));
  const priced = { ...price, is_flat: !o.price_is_per_piece, line_ids };
  const total = quoteCents(priced, lines[0].quantity);
  const same = budget.quotes.find(
    (q) => known && q.supplier_id === known.id && q.line_ids.length === line_ids.length && line_ids.every((id) => q.line_ids.includes(id)) &&
      quoteCents(q, lines[0].quantity) === total && fold(q.name ?? "") === fold(o.name ?? ""),
  );
  if (same) throw new RefusedByUnion(`Nothing was added: ${known!.name} already has this offer, at the same price. Give it a name to tell it apart if it is another one.`);

  const near = known ? [] : nearNames(o.vendor, budget.suppliers.map((s) => s.name));
  if (near.length) {
    scope.confirm({
      add_offer: { new_vendor: o.vendor, total_price: total === null ? null : euros(total), lines: lines.map((l) => l.name) },
      close_to: near, warning: "A vendor with a close name is already there. If it is the same one, make the call again with their name as listed, without a code.",
    });
  }

  const { data: id, error } = await supabase.rpc("assistant_add_offer", {
    p_wedding_id: wedding.id, p_supplier_id: (known?.id ?? null) as string, p_supplier_name: known?.name ?? o.vendor,
    p_offer: { ...priced, line_ids: undefined, name: o.name ?? null, note: o.note ?? null } as Json, p_line_ids: line_ids,
  });
  if (error) throw error;
  const now = await readBudget(supabase, wedding.id);
  return {
    offer: { id, vendor: known?.name ?? o.vendor, vendor_is_new: !known, total_price: total === null ? null : euros(total), chosen: false, signed: false },
    lines: now.lines.filter((l) => line_ids.includes(l.id)).map((l) => lineView(now, l)),
    summary: budgetSummary(now),
  };
}

/** An offer in the words of the tools that write it. */
const offerFields = (q: BudgetQuote) => ({
  name: q.name, note: q.note, price: q.unit_price, price_excl_tax: q.price_excl_tax, tax_rate: q.tax_rate, price_is_per_piece: !q.is_flat, line_ids: q.line_ids,
});

export function offerView(budget: Budget, q: BudgetQuote) {
  const cents = quoteCents(q, budget.lines.find((l) => l.id === q.line_ids[0])?.quantity ?? 1);
  return {
    id: q.id, vendor: budget.suppliers.find((s) => s.id === q.supplier_id)?.name ?? null, ...offerFields(q),
    total_price: cents === null ? null : euros(cents), chosen: !!q.chosen_at, signed: !!q.signed_at,
  };
}

type OfferChange = Price & { offer_id: string; name?: string | null; note?: string | null; line_ids?: string[] };

/** Corrects an offer. What is signed keeps its price and lines, and the price
 *  or lines of the offer chosen are shown before they change. */
export async function updateOffer(scope: Scope, { offer_id, ...o }: OfferChange) {
  const { supabase, wedding } = scope;
  needChange(given(o));
  const repriced = o.price !== undefined || o.price_excl_tax !== undefined || o.tax_rate !== undefined;
  const price = repriced ? priceOf(o) : null;
  const budget = await readBudget(supabase, wedding.id);
  const was = budget.quotes.find((q) => q.id === offer_id);
  if (!was) throw await missing(scope, offer_id, "No such offer in this wedding. get_budget gives them, under each line.");
  const line_ids = o.line_ids && [...new Set(o.line_ids)];
  const figures = repriced || o.price_is_per_piece !== undefined || line_ids !== undefined;
  if (was.signed_at && figures) {
    throw new RefusedByUnion("This offer is signed: only its name and note can change here. To correct its price or lines, the signature is taken back in Union first.");
  }
  if (line_ids) await linesOf(scope, budget, line_ids);
  const lines = line_ids ?? was.line_ids;
  if (lines.length > 1) {
    if (o.price_is_per_piece) throw new RefusedByUnion("An offer for several lines has one price for all of them.");
    if (!was.is_flat && was.unit_price !== null && !repriced) throw new RefusedByUnion("This offer is priced per piece. For several lines, give the price for all of them together.");
  }
  const is_flat = lines.length > 1 || (o.price_is_per_piece === undefined ? was.is_flat : !o.price_is_per_piece);
  const next: BudgetQuote = { ...was, ...given({ name: o.name, note: o.note, line_ids }), ...price, is_flat };
  const [from, to] = [offerFields(was), offerFields(next)] as Record<string, unknown>[];
  const sameLines = line_ids === undefined || (line_ids.length === was.line_ids.length && line_ids.every((id) => was.line_ids.includes(id)));
  const changed = Object.keys(to).filter((key) => (key === "line_ids" ? !sameLines : to[key] !== from[key]));
  if (!changed.length) return { offer: offerView(budget, was), before: {}, nothing_changed: true };

  if (was.chosen_at && changed.some((key) => key !== "name" && key !== "note")) {
    const total = (q: BudgetQuote) => offerView(budget, q).total_price;
    const covers = (q: BudgetQuote) => budget.lines.filter((l) => q.line_ids.includes(l.id)).map((l) => l.name);
    const told = (q: BudgetQuote, fields: Record<string, unknown>) => ({
      ...Object.fromEntries(changed.filter((key) => key !== "line_ids").map((key) => [key, fields[key]])), total_price: total(q), ...(sameLines ? {} : { covers: covers(q) }),
    });
    scope.confirm({
      change_offer: offerTitle(was, budget), from: told(was, from), to: told(next, to),
      warning: !sameLines || next.unit_price === null
        ? "This is the offer chosen. With other lines or no price it is no longer chosen: the person chooses again in Union."
        : "This is the offer chosen: the forecast changes with it.",
    });
  }

  const { error } = await supabase.rpc("assistant_update_offer", {
    p_wedding_id: wedding.id, p_offer_id: offer_id, p_chosen: !!was.chosen_at,
    p_offer: { ...given({ name: o.name, note: o.note }), ...price, ...(is_flat === was.is_flat ? {} : { is_flat }) } as Json,
    ...(sameLines ? {} : { p_line_ids: line_ids }),
  });
  if (error) throw error;
  const now = await readBudget(supabase, wedding.id);
  const stored = now.quotes.find((q) => q.id === offer_id);
  if (!stored) throw new RefusedByUnion("This offer was deleted in the meantime.", true);
  return {
    offer: offerView(now, stored), before: Object.fromEntries(changed.map((key) => [key, from[key]])),
    ...(was.chosen_at && !stored.chosen_at ? { no_longer_chosen: true } : {}),
    summary: budgetSummary(now),
  };
}

type VendorChange = { vendor_id: string; name?: string } & Partial<Pick<BudgetSupplier, "place" | "website" | "note" | "delivery_fee">>;

export async function updateVendor(scope: Scope, { vendor_id, ...fields }: VendorChange) {
  const patch = given(fields);
  needChange(patch);
  const budget = await readBudget(scope.supabase, scope.wedding.id);
  const was = budget.suppliers.find((s) => s.id === vendor_id);
  if (!was) throw await missing(scope, vendor_id, "No such vendor in this wedding. get_budget gives them.");
  if (patch.name !== undefined && budget.suppliers.some((s) => s.id !== vendor_id && fold(s.name) === fold(patch.name!))) {
    throw new RefusedByUnion("Nothing was changed: another vendor already has this name.");
  }
  const previous = before(was, patch);
  // Their delivery is part of what is chosen or signed with them.
  if (patch.delivery_fee !== undefined && patch.delivery_fee !== was.delivery_fee && budget.quotes.some((q) => q.supplier_id === vendor_id && q.chosen_at)) {
    scope.confirm({ change_vendor: was.name, from: previous, to: patch, warning: "One of their offers is chosen or signed: the delivery fee counts in the budget with it." });
  }
  const { data, error } = await scope.supabase.from("budget_suppliers").update(patch).eq("id", vendor_id).eq("wedding_id", scope.wedding.id).select("id");
  if (error) throw error;
  if (!data.length) throw new RefusedByUnion("This vendor was deleted in the meantime.");
  const now = await readBudget(scope.supabase, scope.wedding.id);
  const stored = now.suppliers.find((s) => s.id === vendor_id);
  return { vendor: stored ? vendorView(now, stored) : null, before: previous };
}

/** The lines as stored and what the budget comes to now, so the assistant has
 *  no sum to make. */
async function summaryAfter({ supabase, wedding }: Scope, ids: string[], key: "added" | "changed") {
  const budget = await readBudget(supabase, wedding.id);
  return { [key]: budget.lines.filter((l) => ids.includes(l.id)).map((l) => lineView(budget, l)), summary: budgetSummary(budget) };
}
