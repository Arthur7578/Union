"use client";

import {
  momentVisibility, paymentStatusOf, progressOf, sourcingOf, supplyStatusOf,
  type Budget, type BudgetCategory, type BudgetLine, type BudgetMoment, type BudgetPayment, type BudgetQuote, type BudgetSupplier, type Progress, type SupplyStatus, type VendorContact,
} from "@union/shared";
import { RefusedError } from "./optimisticStore";
import { getBrowserSupabase } from "./supabaseClient";

/** The database turned a change down: someone changed or signed the same thing
 *  first. Trying again would not help. */
export class BudgetRefusedError extends RefusedError {}

type Failure = { code?: string; message: string } | null;

/** Constraint, trigger and access refusals; anything else may pass later. */
export function throwIfFailed(error: Failure): void {
  if (!error) return;
  if (/^(22|23)|^42501$/.test(error.code ?? "")) throw new BudgetRefusedError(error.message);
  throw new Error(error.message);
}

export async function fetchBudget(weddingId: string): Promise<Budget> {
  const supabase = getBrowserSupabase();
  const [lines, suppliers, quotes, covered, categories, filed, moments, target, contacts, payments] = await Promise.all([
    supabase.from("budget_lines").select("*").eq("wedding_id", weddingId).order("created_at").order("id"),
    supabase.from("budget_suppliers").select("*").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("budget_quotes").select("*").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("budget_quote_lines").select("*").eq("wedding_id", weddingId).order("line_id"),
    supabase.from("budget_categories").select("*").eq("wedding_id", weddingId).order("created_at").order("name"),
    supabase.from("budget_line_moments").select("line_id,moment_id").eq("wedding_id", weddingId).order("moment_id"),
    supabase.from("guest_page_moments").select("id,day,starts_at,day_part,title,place,visibility,is_step").eq("wedding_id", weddingId),
    supabase.from("budget_targets").select("amount").eq("wedding_id", weddingId),
    supabase.from("budget_supplier_contacts").select("*").eq("wedding_id", weddingId).order("created_at").order("id"),
    supabase.from("budget_payments").select("*").eq("wedding_id", weddingId).order("created_at").order("id"),
  ]);
  for (const res of [lines, suppliers, quotes, covered, categories, filed, moments, target, contacts, payments]) if (res.error) throw new Error(res.error.message);
  const lineIds = new Map<string, string[]>();
  const supply = new Map<string, Record<string, SupplyStatus>>();
  for (const { quote_id, line_id, supply_status } of covered.data ?? []) {
    lineIds.set(quote_id, [...(lineIds.get(quote_id) ?? []), line_id]);
    supply.set(quote_id, { ...supply.get(quote_id), [line_id]: supplyStatusOf(supply_status) });
  }
  const momentIds = new Map<string, string[]>();
  for (const { line_id, moment_id } of filed.data ?? []) momentIds.set(line_id, [...(momentIds.get(line_id) ?? []), moment_id]);
  return {
    lines: (lines.data ?? []).map((l) => ({ ...l, handled_by: l.handled_by ?? null, moment_ids: momentIds.get(l.id) ?? [] })),
    suppliers: (suppliers.data ?? []).map((s) => ({ ...s, contacts: (contacts.data ?? []).filter((c) => c.supplier_id === s.id) })),
    quotes: (quotes.data ?? []).map((q) => ({ ...q, progress: progressOf(q.progress), sourcing: sourcingOf(q.sourcing), price_excl_tax: q.price_excl_tax ?? null, tax_rate: q.tax_rate ?? null, supply: supply.get(q.id) ?? {}, line_ids: lineIds.get(q.id) ?? [] })),
    categories: categories.data ?? [],
    moments: (moments.data ?? []).map((m) => ({ ...m, is_step: m.is_step ?? null, visibility: momentVisibility(m.visibility) })) as BudgetMoment[],
    target: target.data?.[0]?.amount ?? null,
    payments: (payments.data ?? []).map((p) => ({ ...p, status: paymentStatusOf(p.status) })),
  };
}

// Ids are made in the browser and rows are upserted, so a save whose answer
// was lost can be sent again without adding a second line or offer.

export async function insertLine(weddingId: string, { moment_ids, ...line }: BudgetLine): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").upsert({ ...line, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
  await addMoments(weddingId, [line.id], moment_ids);
}

/** `moment_ids` replaces the moments of the line. */
export async function updateLine(weddingId: string, id: string, { moment_ids, ...patch }: Partial<BudgetLine>): Promise<void> {
  if (Object.keys(patch).length) {
    const { data, error } = await getBrowserSupabase().from("budget_lines").update(patch).eq("id", id).select("id");
    throwIfFailed(error);
    if (!data?.length) throw new BudgetRefusedError("line is gone");
  }
  if (!moment_ids) return;
  const { data, error } = await getBrowserSupabase().from("budget_line_moments").select("moment_id").eq("line_id", id);
  throwIfFailed(error);
  const gone = (data ?? []).map((m) => m.moment_id).filter((m) => !moment_ids.includes(m));
  if (gone.length) {
    const removed = await getBrowserSupabase().from("budget_line_moments").delete().eq("line_id", id).in("moment_id", gone);
    throwIfFailed(removed.error);
  }
  await addMoments(weddingId, [id], moment_ids);
}

async function addMoments(weddingId: string, lineIds: string[], momentIds: string[]): Promise<void> {
  const rows = lineIds.flatMap((line_id) => momentIds.map((moment_id) => ({ line_id, moment_id, wedding_id: weddingId })));
  if (!rows.length) return;
  const { error } = await getBrowserSupabase().from("budget_line_moments").upsert(rows, { onConflict: "line_id,moment_id" });
  throwIfFailed(error);
}

/** Files several lines at once: under a theme (when one is given), and at
 *  moments, on top of those they already have. */
export async function fileLines(weddingId: string, lineIds: string[], category: string | null | undefined, momentIds: string[]): Promise<void> {
  if (category !== undefined) {
    const { error } = await getBrowserSupabase().from("budget_lines").update({ category }).in("id", lineIds);
    throwIfFailed(error);
  }
  await addMoments(weddingId, lineIds, momentIds);
}

export async function saveTarget(weddingId: string, amount: number | null): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_targets").upsert({ wedding_id: weddingId, amount }, { onConflict: "wedding_id" });
  throwIfFailed(error);
}

/** Adds a theme, or edits the one known as `name`: its lines follow. */
export async function saveCategory(weddingId: string, name: string | null, category: BudgetCategory): Promise<void> {
  const { error } = await getBrowserSupabase().rpc("save_budget_category", {
    p_wedding_id: weddingId, p_name: name, p_new_name: category.name, p_planned_amount: category.planned_amount, p_complete: category.complete,
  });
  throwIfFailed(error);
}

/** Its lines stay, to sort. */
export async function deleteCategory(weddingId: string, name: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_categories").delete().eq("wedding_id", weddingId).eq("name", name);
  throwIfFailed(error);
}

export async function saveProgress(quoteId: string, progress: Progress): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_quotes").update({ progress }).eq("id", quoteId);
  throwIfFailed(error);
}

/** Marks lines within the offers chosen for them. */
export async function saveSupply(quoteIds: string[], lineIds: string[], status: SupplyStatus): Promise<void> {
  const { data, error } = await getBrowserSupabase()
    .from("budget_quote_lines").update({ supply_status: status }).in("quote_id", quoteIds).in("line_id", lineIds).select("line_id");
  throwIfFailed(error);
  if ((data?.length ?? 0) < lineIds.length) throw new BudgetRefusedError("a line is gone");
}

/** Who handles these lines, and makes the home-made offers chosen for them. */
export async function saveHandler(lineIds: string[], homeQuoteIds: string[], name: string | null): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").update({ handled_by: name }).in("id", lineIds);
  throwIfFailed(error);
  if (!homeQuoteIds.length) return;
  const made = await getBrowserSupabase().from("budget_quotes").update({ made_by: name }).in("id", homeQuoteIds);
  throwIfFailed(made.error);
}

export async function deleteLine(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").delete().eq("id", id);
  throwIfFailed(error);
}

/** Chooses an offer in place of those chosen for the same lines. */
export async function chooseQuote(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().rpc("choose_budget_quote", { p_quote_id: id });
  throwIfFailed(error);
}

export async function unchooseQuote(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_quotes").update({ chosen_at: null }).eq("id", id);
  throwIfFailed(error);
}

/** Signs exactly the offers the couple was looking at: one that is no longer
 *  chosen is refused by the database, and the whole save with it. */
export async function signQuotes(quoteIds: string[], at: string): Promise<void> {
  const { data, error } = await getBrowserSupabase().from("budget_quotes").update({ signed_at: at }).in("id", quoteIds).select("id");
  throwIfFailed(error);
  if ((data?.length ?? 0) < quoteIds.length) throw new BudgetRefusedError("an offer is gone");
}

export async function unsignQuotes(quoteIds: string[]): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_quotes").update({ signed_at: null }).in("id", quoteIds);
  throwIfFailed(error);
}

export async function upsertSupplier(weddingId: string, supplier: BudgetSupplier): Promise<void> {
  const { id, name, delivery_fee, services, place, website, note } = supplier;
  const { error } = await getBrowserSupabase()
    .from("budget_suppliers")
    .upsert({ id, name, delivery_fee, services, place, website, note, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function deleteSupplier(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_suppliers").delete().eq("id", id);
  throwIfFailed(error);
}

export async function upsertContact(weddingId: string, contact: VendorContact): Promise<void> {
  const { id, supplier_id, name, role, phone, email } = contact;
  const { error } = await getBrowserSupabase()
    .from("budget_supplier_contacts")
    .upsert({ id, supplier_id, name, role, phone, email, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function deleteContact(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_supplier_contacts").delete().eq("id", id);
  throwIfFailed(error);
}

export async function insertPayment(weddingId: string, payment: BudgetPayment): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_payments").upsert({ ...payment, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

/** Sends only what changed: someone else may be editing the rest. */
export async function updatePayment(id: string, patch: Partial<BudgetPayment>): Promise<void> {
  const { data, error } = await getBrowserSupabase().from("budget_payments").update(patch).eq("id", id).select("id");
  throwIfFailed(error);
  if (!data?.length) throw new BudgetRefusedError("payment is gone");
}

export async function deletePayment(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_payments").delete().eq("id", id);
  throwIfFailed(error);
}

/** An offer and the lines it covers, stored together. */
export async function saveQuote(weddingId: string, quote: BudgetQuote): Promise<void> {
  const { line_ids, id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options, home_made, made_by, progress, sourcing, price_excl_tax, tax_rate } = quote;
  const { error } = await getBrowserSupabase().rpc("save_budget_quote", {
    p_wedding_id: weddingId,
    p_quote: { id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options, home_made, made_by, progress, sourcing, price_excl_tax, tax_rate },
    p_line_ids: line_ids,
  });
  throwIfFailed(error);
}

export async function deleteQuote(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_quotes").delete().eq("id", id);
  throwIfFailed(error);
}
