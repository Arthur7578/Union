import type { FakeSupabase, Row } from "./fakeSupabase";

const at = (n: number) => `2026-12-01T10:00:0${n}Z`;
const line = (n: number, id: string, name: string, quantity: number, category: string | null): Row => ({
  id, wedding_id: "wedding-1", name, quantity, category, chosen_quote_id: null, signed_at: null, created_at: at(n),
});
const quote = (n: number, id: string, line_id: string, supplier_id: string, unit_price: number | null, extra: Row = {}): Row => ({
  id, wedding_id: "wedding-1", line_id, supplier_id, unit_price, is_flat: false, to_confirm: false, note: null, created_at: at(n), ...extra,
});

/** Chairs and tables priced by two suppliers, and a cake with no quote.
 *  Lilac delivers for €90, Fern has not said. `signed`: chairs from Lilac. */
export function seedBudget(supabase: FakeSupabase, { signed = false } = {}): void {
  const chairs = line(1, "line-chairs", "Chairs", 100, "Hire");
  if (signed) Object.assign(chairs, { chosen_quote_id: "q-chairs-lilac", signed_at: at(9) });
  supabase.tables.budget_lines = [chairs, line(2, "line-tables", "Tables", 12, "Hire"), line(3, "line-cake", "Cake", 1, null)];
  supabase.tables.budget_suppliers = [
    { id: "lilac", wedding_id: "wedding-1", name: "Lilac Hire", delivery_fee: 90, created_at: at(1) },
    { id: "fern", wedding_id: "wedding-1", name: "Fern & Co", delivery_fee: null, created_at: at(2) },
  ];
  supabase.tables.budget_quotes = [
    quote(1, "q-chairs-lilac", "line-chairs", "lilac", 2.35),
    quote(2, "q-chairs-fern", "line-chairs", "fern", 1.9, { to_confirm: true }),
    quote(3, "q-tables-lilac", "line-tables", "lilac", 150, { is_flat: true }),
    quote(4, "q-tables-fern", "line-tables", "fern", null),
  ];
}
