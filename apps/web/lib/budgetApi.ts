"use client";

import type { Budget, BudgetCategory, BudgetLine, BudgetPayment, BudgetQuote, BudgetSupplier, Progress, SupplyStatus, VendorContact } from "@union/shared";
import { readBudget } from "./budgetRead";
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

export const fetchBudget = (weddingId: string): Promise<Budget> => readBudget(getBrowserSupabase(), weddingId);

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
