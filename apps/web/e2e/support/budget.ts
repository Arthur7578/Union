import { RpcError, type FakeSupabase, type Row } from "./fakeSupabase";

const at = (n: number) => `2026-12-01T10:00:0${n}Z`;
const line = (n: number, id: string, name: string, quantity: number, category: string | null, service: string | null): Row => ({
  id, wedding_id: "wedding-1", name, quantity, category, service, planned_amount: null, handled_by: null, created_at: at(n),
});

/** Adds an offer and the lines it covers. */
export function addQuote(supabase: FakeSupabase, id: string, lineIds: string[], supplier_id: string, unit_price: number | null, extra: Row = {}): void {
  const quotes = (supabase.tables.budget_quotes ??= []);
  quotes.push({
    id, wedding_id: "wedding-1", supplier_id, name: null, unit_price, is_flat: true, to_confirm: false, note: null,
    included: [], options: [], chosen_at: null, signed_at: null, home_made: false, made_by: null, progress: "todo", sourcing: null, price_excl_tax: null, tax_rate: null, created_at: at(quotes.length), ...extra,
  });
  (supabase.tables.budget_quote_lines ??= []).push(...lineIds.map((line_id) => ({ quote_id: id, line_id, wedding_id: "wedding-1", supply_status: "todo" })));
}

/** Adds a payment: to pay, to nobody in particular, unless `extra` says more. */
export function addPayment(supabase: FakeSupabase, id: string, label: string, amount: number, extra: Row = {}): void {
  const payments = (supabase.tables.budget_payments ??= []);
  payments.push({
    id, wedding_id: "wedding-1", supplier_id: null, quote_id: null, line_id: null, label, amount, due_on: null, status: "due", paid_on: null, payer_name: null, note: null,
    created_at: at(payments.length), ...extra,
  });
}

/** What the budget functions do to the tables. Their refusals and access
 *  rules are tested in supabase/tests/database/budget_packages_services.test.sql. */
export function budgetRpcs(supabase: FakeSupabase): void {
  const { tables } = supabase;
  const linesOf = (id: unknown) => tables.budget_quote_lines.filter((l) => l.quote_id === id).map((l) => l.line_id as string);
  supabase.rpcHandlers.save_budget_quote = (args) => {
    const input = args.p_quote as Row;
    const lineIds = args.p_line_ids as string[];
    const known = tables.budget_quotes.find((q) => q.id === input.id);
    if (known) {
      const same = [...linesOf(input.id)].sort().join() === [...lineIds].sort().join();
      Object.assign(known, input, same && input.unit_price !== null ? {} : { chosen_at: null });
      const before = tables.budget_quote_lines.filter((l) => l.quote_id === input.id);
      tables.budget_quote_lines = tables.budget_quote_lines.filter((l) => l.quote_id !== input.id);
      tables.budget_quote_lines.push(...lineIds.map((line_id) =>
        before.find((l) => l.line_id === line_id) ?? { quote_id: input.id, line_id, wedding_id: args.p_wedding_id, supply_status: "todo" }));
    } else addQuote(supabase, input.id as string, lineIds, input.supplier_id as string, input.unit_price as number | null, input);
  };
  supabase.rpcHandlers.save_budget_category = (args) => {
    const themes = (tables.budget_categories ??= []);
    const values = { name: args.p_new_name, planned_amount: args.p_planned_amount, complete: args.p_complete };
    const known = themes.find((c) => c.name === args.p_name);
    if (!known) themes.push({ wedding_id: args.p_wedding_id, created_at: at(9), ...values });
    else Object.assign(known, values);
    for (const l of tables.budget_lines ?? []) if (known && l.category === args.p_name) l.category = args.p_new_name;
  };
  supabase.rpcHandlers.choose_budget_quote = (args) => {
    const quote = tables.budget_quotes.find((q) => q.id === args.p_quote_id);
    if (!quote) throw new RpcError(409, "23503", "budget_quote_gone");
    const mine = linesOf(quote.id);
    for (const q of tables.budget_quotes) if (linesOf(q.id).some((l) => mine.includes(l))) q.chosen_at = null;
    quote.chosen_at = at(8);
  };
}

/** Chairs and tables priced by two suppliers, and a cake with no offer.
 *  Lilac delivers for €90, Fern has not said. `signed`: chairs from Lilac. */
export function seedBudget(supabase: FakeSupabase, { signed = false } = {}): void {
  budgetRpcs(supabase);
  supabase.tables.budget_lines = [
    line(1, "line-chairs", "Chairs", 100, "Ceremony", "rental"),
    line(2, "line-tables", "Tables", 12, "Dinner", "rental"),
    line(3, "line-cake", "Cake", 1, null, "cake"),
  ];
  supabase.tables.budget_categories = ["Ceremony", "Dinner"].map((name, i) => ({
    wedding_id: "wedding-1", name, planned_amount: null, complete: false, created_at: at(i + 1),
  }));
  supabase.tables.budget_suppliers = [
    { id: "lilac", wedding_id: "wedding-1", name: "Lilac Hire", delivery_fee: 90, services: ["flowers"], place: null, website: null, note: null, created_at: at(1) },
    { id: "fern", wedding_id: "wedding-1", name: "Fern & Co", delivery_fee: null, services: [], place: null, website: null, note: null, created_at: at(2) },
  ];
  supabase.tables.budget_quotes = [];
  supabase.tables.budget_quote_lines = [];
  addQuote(supabase, "q-chairs-lilac", ["line-chairs"], "lilac", 2.35, { is_flat: false, ...(signed ? { chosen_at: at(8), signed_at: at(9) } : {}) });
  addQuote(supabase, "q-chairs-fern", ["line-chairs"], "fern", 1.9, { is_flat: false, to_confirm: true });
  addQuote(supabase, "q-tables-lilac", ["line-tables"], "lilac", 150);
  addQuote(supabase, "q-tables-fern", ["line-tables"], "fern", null);
}

/** Six decor lines and four vendors who overlap. Lilac covers five lines with
 *  €90 of delivery; Fern three, delivery unknown; Moss four, delivery €40, two
 *  of them only as a package; Reed has not priced anything. Nobody has the
 *  arch, and the hall is another matter. */
export function seedComparison(supabase: FakeSupabase): void {
  seedBudget(supabase);
  const { tables } = supabase;
  const decor = (n: number, id: string, name: string, quantity: number) => line(n, id, name, quantity, "Decor", "decor");
  tables.budget_categories = ["Decor", "Place"].map((name, i) => ({ wedding_id: "wedding-1", name, planned_amount: null, complete: false, created_at: at(i + 1) }));
  tables.budget_lines = [
    decor(1, "line-vases", "Vases", 20), decor(2, "line-candles", "Candles", 60), decor(3, "line-lanterns", "Lanterns", 1),
    decor(4, "line-cloths", "Tablecloths", 12), decor(5, "line-runners", "Table runners", 12), decor(6, "line-arch", "Arch", 1),
    line(7, "line-hall", "Hall", 1, "Place", "venue"),
  ];
  const vendor = (id: string, name: string, delivery_fee: number | null) => ({
    id, wedding_id: "wedding-1", name, delivery_fee, services: [], place: null, website: null, note: null, created_at: at(tables.budget_suppliers.length),
  });
  tables.budget_suppliers.push(vendor("moss", "Moss Studio", 40), vendor("reed", "Reed Events", null), vendor("barn", "The Barn", 0));
  tables.budget_quotes = [];
  tables.budget_quote_lines = [];
  addQuote(supabase, "vases-lilac", ["line-vases"], "lilac", 3, { is_flat: false });
  addQuote(supabase, "candles-lilac", ["line-candles"], "lilac", 80);
  addQuote(supabase, "lanterns-lilac", ["line-lanterns"], "lilac", 50);
  addQuote(supabase, "cloths-lilac", ["line-cloths"], "lilac", 10, { is_flat: false });
  addQuote(supabase, "runners-lilac", ["line-runners"], "lilac", 60, { to_confirm: true });
  addQuote(supabase, "vases-fern", ["line-vases"], "fern", 40);
  addQuote(supabase, "vases-fern-tall", ["line-vases"], "fern", 75, { name: "Tall ones" });
  addQuote(supabase, "candles-fern", ["line-candles"], "fern", 95);
  addQuote(supabase, "cloths-fern", ["line-cloths"], "fern", 130);
  addQuote(supabase, "vases-moss", ["line-vases"], "moss", 70);
  addQuote(supabase, "candles-moss", ["line-candles"], "moss", 85);
  addQuote(supabase, "table-moss", ["line-cloths", "line-runners"], "moss", 150, { name: "Table set" });
  addQuote(supabase, "lanterns-reed", ["line-lanterns"], "reed", null);
  addQuote(supabase, "hall-barn", ["line-hall"], "barn", 4000);
}
