"use client";

import type { Budget, BudgetLine, BudgetQuote, BudgetSupplier } from "@union/shared";
import { getBrowserSupabase } from "./supabaseClient";

/** The database turned a change down: someone changed or signed the same thing
 *  first. Trying again would not help. */
export class BudgetRefusedError extends Error {}

type Failure = { code?: string; message: string } | null;

/** Constraint, trigger and access refusals; anything else may pass later. */
export function throwIfFailed(error: Failure): void {
  if (!error) return;
  if (/^(22|23)|^42501$/.test(error.code ?? "")) throw new BudgetRefusedError(error.message);
  throw new Error(error.message);
}

export async function fetchBudget(weddingId: string): Promise<Budget> {
  const supabase = getBrowserSupabase();
  const [lines, suppliers, quotes] = await Promise.all([
    supabase.from("budget_lines").select("*").eq("wedding_id", weddingId).order("created_at").order("id"),
    supabase.from("budget_suppliers").select("*").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("budget_quotes").select("*").eq("wedding_id", weddingId).order("created_at"),
  ]);
  for (const res of [lines, suppliers, quotes]) if (res.error) throw new Error(res.error.message);
  return { lines: lines.data ?? [], suppliers: suppliers.data ?? [], quotes: quotes.data ?? [] };
}

// Ids are made in the browser and rows are upserted, so a save whose answer
// was lost can be sent again without adding a second line or quote.

export async function insertLine(weddingId: string, line: BudgetLine): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").upsert({ ...line, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function updateLine(id: string, patch: Partial<Pick<BudgetLine, "name" | "category" | "quantity" | "chosen_quote_id">>): Promise<void> {
  const { data, error } = await getBrowserSupabase().from("budget_lines").update(patch).eq("id", id).select("id");
  throwIfFailed(error);
  if (!data?.length) throw new BudgetRefusedError("line is gone");
}

export async function deleteLine(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").delete().eq("id", id);
  throwIfFailed(error);
}

/** Signs exactly the quotes the couple was looking at: a line that chose
 *  another one in the meantime is left alone, and the save is refused. */
export async function signQuotes(quoteIds: string[], at: string): Promise<void> {
  const { data, error } = await getBrowserSupabase().from("budget_lines").update({ signed_at: at }).in("chosen_quote_id", quoteIds).select("id");
  throwIfFailed(error);
  if ((data?.length ?? 0) < quoteIds.length) throw new BudgetRefusedError("a choice changed");
}

export async function unsignLines(lineIds: string[]): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_lines").update({ signed_at: null }).in("id", lineIds);
  throwIfFailed(error);
}

export async function upsertSupplier(weddingId: string, supplier: BudgetSupplier): Promise<void> {
  const { id, name, delivery_fee } = supplier;
  const { error } = await getBrowserSupabase().from("budget_suppliers").upsert({ id, name, delivery_fee, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function upsertQuote(weddingId: string, quote: BudgetQuote): Promise<void> {
  const { id, line_id, supplier_id, unit_price, is_flat, to_confirm, note } = quote;
  const { error } = await getBrowserSupabase()
    .from("budget_quotes")
    .upsert({ id, line_id, supplier_id, unit_price, is_flat, to_confirm, note, wedding_id: weddingId }, { onConflict: "id" });
  throwIfFailed(error);
}

export async function deleteQuote(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("budget_quotes").delete().eq("id", id);
  throwIfFailed(error);
}
