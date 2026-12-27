import {
  momentVisibility, paymentStatusOf, progressOf, sourcingOf, supplyStatusOf,
  type Budget, type BudgetMoment, type SupplyStatus, type UnionClient,
} from "@union/shared";

/** One wedding's whole budget, with the rights of whoever `supabase` is signed
 *  in as: the pages (lib/budgetApi.ts) and an assistant (lib/assistant). */
export async function readBudget(supabase: UnionClient, weddingId: string): Promise<Budget> {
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
