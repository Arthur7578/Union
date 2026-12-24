import type { Tables } from "./database.types";

/**
 * The wedding's budget: lines ("Ceremony chairs"), the quotes received for
 * each, and the suppliers behind them.
 *
 * A line is to price, to choose, chosen or signed. Only signed money is
 * committed; a chosen quote is a plan. A supplier's delivery is paid once,
 * however many lines they get. Amounts are computed in cents.
 */
export type BudgetLine = Pick<
  Tables<"budget_lines">,
  "id" | "name" | "category" | "quantity" | "chosen_quote_id" | "signed_at" | "created_at"
>;
export type BudgetSupplier = Pick<Tables<"budget_suppliers">, "id" | "name" | "delivery_fee">;
export type BudgetQuote = Pick<
  Tables<"budget_quotes">,
  "id" | "line_id" | "supplier_id" | "unit_price" | "is_flat" | "to_confirm" | "note"
>;
export type Budget = { lines: BudgetLine[]; suppliers: BudgetSupplier[]; quotes: BudgetQuote[] };

/** to price: no usable quote yet; to choose: at least one price. */
export type BudgetStage = "unpriced" | "open" | "chosen" | "signed";

export type BudgetOffer = { quote: BudgetQuote; supplier: BudgetSupplier; cents: number | null };

export type SupplierDeal = {
  supplier: BudgetSupplier;
  /** Lines that chose this supplier, in the budget's order. */
  lines: { line: BudgetLine; cents: number }[];
  /** How many lines this supplier gave a price for. */
  priced: number;
  /** Null when the couple does not know the delivery fee yet. */
  deliveryCents: number | null;
  /** Chosen and signed lines, delivery included when it is known. */
  totalCents: number;
  signedCents: number;
  /** Lines chosen and not signed yet. */
  unsigned: BudgetLine[];
};

const cents = (amount: number) => Math.round(amount * 100);

/** What a quote costs for the whole line, or null without a price. */
export function quoteCents(quote: Pick<BudgetQuote, "unit_price" | "is_flat">, quantity: number): number | null {
  if (quote.unit_price === null) return null;
  return cents(quote.unit_price) * (quote.is_flat ? 1 : quantity);
}

/** The line's offers, cheapest first, those without a price last. */
export function lineOffers(budget: Budget, line: BudgetLine): BudgetOffer[] {
  const suppliers = new Map(budget.suppliers.map((s) => [s.id, s]));
  return budget.quotes
    .flatMap((quote) => {
      const supplier = suppliers.get(quote.supplier_id);
      return quote.line_id === line.id && supplier ? [{ quote, supplier, cents: quoteCents(quote, line.quantity) }] : [];
    })
    .sort((a, b) => (a.cents ?? Infinity) - (b.cents ?? Infinity) || a.supplier.name.localeCompare(b.supplier.name));
}

export function lineStage(line: BudgetLine, offers: readonly BudgetOffer[]): BudgetStage {
  if (line.signed_at) return "signed";
  if (line.chosen_quote_id) return "chosen";
  return offers.some((o) => o.cents !== null) ? "open" : "unpriced";
}

/** Every supplier with a quote: those with chosen lines first, then those who
 *  priced the most lines. */
export function supplierDeals(budget: Budget): SupplierDeal[] {
  const quotes = new Map(budget.quotes.map((q) => [q.id, q]));
  return budget.suppliers
    .filter((s) => budget.quotes.some((q) => q.supplier_id === s.id))
    .map((supplier) => {
      const lines = budget.lines.flatMap((line) => {
        const quote = line.chosen_quote_id ? quotes.get(line.chosen_quote_id) : undefined;
        return quote?.supplier_id === supplier.id ? [{ line, cents: quoteCents(quote, line.quantity) ?? 0 }] : [];
      });
      const deliveryCents = supplier.delivery_fee === null ? null : cents(supplier.delivery_fee);
      const withDelivery = (chosen: typeof lines) =>
        chosen.length ? chosen.reduce((sum, l) => sum + l.cents, deliveryCents ?? 0) : 0;
      return {
        supplier,
        lines,
        priced: new Set(budget.quotes.filter((q) => q.supplier_id === supplier.id && q.unit_price !== null).map((q) => q.line_id)).size,
        deliveryCents,
        totalCents: withDelivery(lines),
        signedCents: withDelivery(lines.filter((l) => l.line.signed_at)),
        unsigned: lines.filter((l) => !l.line.signed_at).map((l) => l.line),
      };
    })
    .sort(
      (a, b) =>
        Number(b.lines.length > 0) - Number(a.lines.length > 0) ||
        b.priced - a.priced ||
        a.supplier.name.localeCompare(b.supplier.name),
    );
}

/** Signed money (with the part of it that is delivery), and what the choices
 *  not signed yet would add. A delivery fee still unknown is not in there:
 *  `deliveryUnknown` names the signed suppliers it is missing for. */
export function budgetTotals(budget: Budget): {
  committedCents: number;
  committedDeliveryCents: number;
  chosenCents: number;
  deliveryUnknown: string[];
} {
  const deals = supplierDeals(budget);
  const signed = deals.filter((d) => d.lines.length > d.unsigned.length);
  const committedCents = deals.reduce((sum, d) => sum + d.signedCents, 0);
  return {
    committedCents,
    committedDeliveryCents: signed.reduce((sum, d) => sum + (d.deliveryCents ?? 0), 0),
    chosenCents: deals.reduce((sum, d) => sum + d.totalCents, 0) - committedCents,
    deliveryUnknown: signed.filter((d) => d.deliveryCents === null).map((d) => d.supplier.name),
  };
}

/** Lines under their category, in the order categories first appeared; lines
 *  without one come last, under null. */
export function linesByCategory(lines: readonly BudgetLine[]): { category: string | null; lines: BudgetLine[] }[] {
  const groups = new Map<string | null, BudgetLine[]>();
  for (const line of lines) groups.set(line.category, [...(groups.get(line.category) ?? []), line]);
  return [...groups]
    .map(([category, list]) => ({ category, lines: list }))
    .sort((a, b) => Number(a.category === null) - Number(b.category === null));
}

/** The next line waiting for a choice, looking after this one first. */
export function nextOpenLine(budget: Budget, lineId: string): BudgetLine | null {
  const ordered = linesByCategory(budget.lines).flatMap((g) => g.lines);
  const at = ordered.findIndex((l) => l.id === lineId);
  return (
    [...ordered.slice(at + 1), ...ordered.slice(0, Math.max(at, 0))].find(
      (l) => lineStage(l, lineOffers(budget, l)) === "open",
    ) ?? null
  );
}

/** The supplier already known under this name, whatever its capitals. */
export function findSupplier(suppliers: readonly BudgetSupplier[], name: string): BudgetSupplier | undefined {
  const key = name.trim().toLowerCase();
  return suppliers.find((s) => s.name.trim().toLowerCase() === key);
}

/**
 * A price as people type it: "12,50", "1 234.5 €", "1,234.50". Null when left
 * empty (no price yet), undefined when it is not a price. A lone separator
 * followed by three digits groups thousands: a price has two decimals at most.
 */
export function parsePrice(text: string): number | null | undefined {
  const raw = text.replace(/[\s€]/g, "");
  if (!raw) return null;
  const match = raw.match(/^(\d{1,3}(?:([.,])\d{3})+|\d+)(?:([.,])(\d{1,2}))?$/);
  if (!match || (match[2] && match[2] === match[3])) return undefined;
  const value = Number(`${match[1].replace(/[.,]/g, "")}.${match[4] ?? "0"}`);
  return value < 100_000_000 ? value : undefined;
}
