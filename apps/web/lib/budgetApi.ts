"use client";

import type { Budget, BudgetLine, BudgetQuote, BudgetSupplier } from "@union/shared";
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
  const [lines, suppliers, quotes, covered] = await Promise.all([
    supabase.from("budget_lines").select("*").eq("wedding_id", weddingId).order("created_at").order("id"),
    supabase.from("budget_suppliers").select("*").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("budget_quotes").select("*").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("budget_quote_lines").select("quote_id,line_id").eq("wedding_id", weddingId).order("line_id"),
  ]);
  for (const res of [lines, suppliers, quotes, covered]) if (res.error) throw new Error(res.error.message);
  const lineIds = new Map<string, string[]>();
  for (const { quote_id, line_id } of covered.data ?? []) lineIds.set(quote_id, [...(lineIds.get(quote_id) ?? []), line_id]);
  return {
    lines: lines.data ?? [],
    suppliers: suppliers.data ?? [],
    quotes: (quotes.data ?? []).map((q) => ({ ...q, line_ids: lineIds.get(q.id) ?? [] })),
  };
}

// Ids are made in the browser and rows are upserted, so a save whose answer
// was lost can be sent again without adding a second line or offer.

export async function insertLine(weddingId: string, line: BudgetLine): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").upsert({ ...line, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function updateLine(id: string, patch: Partial<Pick<BudgetLine, "name" | "category" | "service" | "quantity">>): Promise<void> {
  const { data, error } = await getBrowserSupabase().from("budget_lines").update(patch).eq("id", id).select("id");
  throwIfFailed(error);
  if (!data?.length) throw new BudgetRefusedError("line is gone");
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
  const { id, name, delivery_fee, services } = supplier;
  const { error } = await getBrowserSupabase()
    .from("budget_suppliers")
    .upsert({ id, name, delivery_fee, services, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function deleteSupplier(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_suppliers").delete().eq("id", id);
  throwIfFailed(error);
}

/** An offer and the lines it covers, stored together. */
export async function saveQuote(weddingId: string, quote: BudgetQuote): Promise<void> {
  const { id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options, line_ids } = quote;
  const { error } = await getBrowserSupabase().rpc("save_budget_quote", {
    p_wedding_id: weddingId,
    p_quote: { id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options },
    p_line_ids: line_ids,
  });
  throwIfFailed(error);
}

export async function deleteQuote(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_quotes").delete().eq("id", id);
  throwIfFailed(error);
}
