import type { Tables } from "./database.types";

/**
 * The wedding's budget: lines ("Ceremony chairs"), the offers received, and
 * the suppliers behind them.
 *
 * An offer has one price, for one line or several (a package). A package is
 * taken whole: its price is never split between its lines. The same supplier
 * can make several offers; two offers that share a line exclude each other,
 * two that share none add up.
 *
 * Only signed money is committed; a chosen offer is a plan; the forecast adds
 * what the lines still open could cost. A supplier's delivery is paid once,
 * however many lines they get. Amounts are computed in cents.
 */
export type BudgetLine = Pick<Tables<"budget_lines">, "id" | "name" | "category" | "service" | "quantity" | "created_at">;
export type BudgetSupplier = Pick<Tables<"budget_suppliers">, "id" | "name" | "delivery_fee" | "services">;
export type BudgetQuote = Pick<
  Tables<"budget_quotes">,
  | "id" | "supplier_id" | "name" | "unit_price" | "is_flat" | "to_confirm" | "note"
  | "included" | "options" | "chosen_at" | "signed_at"
> & {
  /** The lines its price covers, at least one. */
  line_ids: string[];
};
export type Budget = { lines: BudgetLine[]; suppliers: BudgetSupplier[]; quotes: BudgetQuote[] };

/** What a line is for, and what a supplier does. Stored as is. */
export const SERVICES = [
  "venue", "catering", "drinks", "cake", "flowers", "decor", "rental", "music", "photo", "video", "entertainment",
  "stationery", "outfits", "beauty", "rings", "officiant", "transport", "lodging", "gifts", "planner", "other",
] as const;
export type Service = (typeof SERVICES)[number];

/** A stored service; one this version does not know reads as "other". */
export function serviceOf(stored: string | null): Service | null {
  if (!stored) return null;
  return (SERVICES as readonly string[]).includes(stored) ? (stored as Service) : "other";
}

/** to price: no price yet; to choose: at least one. */
export type BudgetStage = "unpriced" | "open" | "chosen" | "signed";

/** `cents` is the price of the whole offer, every line it covers included. */
export type BudgetOffer = { quote: BudgetQuote; supplier: BudgetSupplier; lines: BudgetLine[]; cents: number | null };

export type SupplierDeal = {
  supplier: BudgetSupplier;
  /** Their own services and those of the lines they made an offer for. */
  services: Service[];
  /** Everything they offered: signed, chosen, then the others. */
  offers: BudgetOffer[];
  chosen: BudgetOffer[];
  /** Chosen and not signed yet. */
  unsigned: BudgetOffer[];
  /** Lines covered by what was chosen, in the budget's order. */
  lines: BudgetLine[];
  /** Null when the couple does not know the delivery fee yet. */
  deliveryCents: number | null;
  /** Chosen and signed offers, delivery included when it is known. */
  totalCents: number;
  signedCents: number;
};

const cents = (amount: number) => Math.round(amount * 100);
const covers = (quote: BudgetQuote, lineId: string) => quote.line_ids.includes(lineId);
export const isPackage = (quote: Pick<BudgetQuote, "line_ids">) => quote.line_ids.length > 1;

/** What an offer costs in all, or null without a price. The quantity only
 *  counts for one line priced each. */
export function quoteCents(quote: Pick<BudgetQuote, "unit_price" | "is_flat" | "line_ids">, quantity: number): number | null {
  if (quote.unit_price === null) return null;
  return cents(quote.unit_price) * (quote.is_flat || isPackage(quote) ? 1 : quantity);
}

function allOffers(budget: Budget): BudgetOffer[] {
  const suppliers = new Map(budget.suppliers.map((s) => [s.id, s]));
  return budget.quotes.flatMap((quote) => {
    const supplier = suppliers.get(quote.supplier_id);
    const lines = budget.lines.filter((l) => covers(quote, l.id));
    return supplier && lines.length ? [{ quote, supplier, lines, cents: quoteCents(quote, lines[0].quantity) }] : [];
  });
}

/** The line's offers. A package costs more because it covers more, so packages
 *  come after; each part is cheapest first, those without a price last. */
export function lineOffers(budget: Budget, line: BudgetLine): BudgetOffer[] {
  return allOffers(budget)
    .filter((o) => covers(o.quote, line.id))
    .sort(
      (a, b) =>
        Number(isPackage(a.quote)) - Number(isPackage(b.quote)) ||
        (a.cents ?? Infinity) - (b.cents ?? Infinity) ||
        a.supplier.name.localeCompare(b.supplier.name),
    );
}

export function lineStage(offers: readonly BudgetOffer[]): BudgetStage {
  const chosen = offers.find((o) => o.quote.chosen_at);
  if (chosen) return chosen.quote.signed_at ? "signed" : "chosen";
  return offers.some((o) => o.cents !== null) ? "open" : "unpriced";
}

/** The chosen offers that share a line with this one: it would replace them,
 *  unless one is signed. */
export function rivalChoices(budget: Budget, quote: BudgetQuote): BudgetOffer[] {
  return allOffers(budget).filter(
    (o) => o.quote.id !== quote.id && o.quote.chosen_at && o.quote.line_ids.some((id) => covers(quote, id)),
  );
}

/** Every supplier: those chosen first, then those with the most offers. */
export function supplierDeals(budget: Budget): SupplierDeal[] {
  const all = allOffers(budget);
  const rank = (o: BudgetOffer) => (o.quote.signed_at ? 0 : o.quote.chosen_at ? 1 : 2);
  return budget.suppliers
    .map((supplier) => {
      const offers = all.filter((o) => o.supplier.id === supplier.id).sort((a, b) => rank(a) - rank(b));
      const chosen = offers.filter((o) => o.quote.chosen_at);
      const theirs = new Set([...supplier.services, ...offers.flatMap((o) => o.lines.map((l) => l.service))].map(serviceOf));
      const deliveryCents = supplier.delivery_fee === null ? null : cents(supplier.delivery_fee);
      const withDelivery = (list: BudgetOffer[]) =>
        list.length ? list.reduce((sum, o) => sum + (o.cents ?? 0), deliveryCents ?? 0) : 0;
      return {
        supplier,
        services: SERVICES.filter((s) => theirs.has(s)),
        offers,
        chosen,
        unsigned: chosen.filter((o) => !o.quote.signed_at),
        lines: budget.lines.filter((l) => chosen.some((o) => covers(o.quote, l.id))),
        deliveryCents,
        totalCents: withDelivery(chosen),
        signedCents: withDelivery(chosen.filter((o) => o.quote.signed_at)),
      };
    })
    .sort(
      (a, b) =>
        Number(b.chosen.length > 0) - Number(a.chosen.length > 0) ||
        b.offers.length - a.offers.length ||
        a.supplier.name.localeCompare(b.supplier.name),
    );
}

/** Suppliers under each service they do: one with several is under each of
 *  them. Those without one come last, under null. */
export function dealsByService(deals: readonly SupplierDeal[]): { service: Service | null; deals: SupplierDeal[] }[] {
  return [...SERVICES, null]
    .map((service) => ({
      service,
      deals: deals.filter((d) => (service ? d.services.includes(service) : d.services.length === 0)),
    }))
    .filter((g) => g.deals.length);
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
  const signed = deals.filter((d) => d.chosen.length > d.unsigned.length);
  const committedCents = deals.reduce((sum, d) => sum + d.signedCents, 0);
  return {
    committedCents,
    committedDeliveryCents: signed.reduce((sum, d) => sum + (d.deliveryCents ?? 0), 0),
    chosenCents: deals.reduce((sum, d) => sum + d.totalCents, 0) - committedCents,
    deliveryUnknown: signed.filter((d) => d.deliveryCents === null).map((d) => d.supplier.name),
  };
}

type Cover = { priced: number; low: number; high: number };

/**
 * What the wedding could cost: what is signed and chosen, plus, for the lines
 * still open, from the cheapest to the dearest way to take one offer per line.
 * Offers for the same line never add up, and a package takes the place of the
 * offers for every line it covers. Delivery is not in the open part.
 */
export function budgetForecast(budget: Budget): {
  lowCents: number;
  highCents: number;
  /** Lines counted as a range, and lines nothing can be counted for yet. */
  open: BudgetLine[];
  unpriced: BudgetLine[];
} {
  const { committedCents, chosenCents } = budgetTotals(budget);
  const taken = new Set(budget.quotes.filter((q) => q.chosen_at).flatMap((q) => q.line_ids));
  const lines = budget.lines.filter((l) => !taken.has(l.id));
  const at = new Map(lines.map((l, i) => [l.id, i]));
  const offers = allOffers(budget)
    .filter((o) => o.cents !== null && o.lines.every((l) => at.has(l.id)))
    .map((o) => ({ cents: o.cents!, lines: o.lines.map((l) => at.get(l.id)!) }));

  // Line by line: take one of its offers, or none. The ways that price the
  // most lines win; among them, the cheapest and the dearest are kept. Only a
  // package reaches later lines, so few states differ.
  const seen = new Map<string, Cover>();
  const from = (i: number, used: readonly number[]): Cover => {
    if (i === lines.length) return { priced: 0, low: 0, high: 0 };
    if (used.includes(i)) return from(i + 1, used.filter((u) => u > i));
    const key = `${i}:${used.join()}`;
    const known = seen.get(key);
    if (known) return known;
    let best = from(i + 1, used);
    for (const offer of offers) {
      if (offer.lines[0] !== i || offer.lines.some((l) => used.includes(l))) continue;
      const rest = from(i + 1, [...used, ...offer.lines.slice(1)].sort((a, b) => a - b));
      const priced = rest.priced + offer.lines.length;
      const low = rest.low + offer.cents;
      const high = rest.high + offer.cents;
      if (priced > best.priced) best = { priced, low, high };
      else if (priced === best.priced) best = { priced, low: Math.min(best.low, low), high: Math.max(best.high, high) };
    }
    seen.set(key, best);
    return best;
  };
  const { low, high } = from(0, []);
  const priced = new Set(offers.flatMap((o) => o.lines));
  const settled = committedCents + chosenCents;
  return {
    lowCents: settled + low,
    highCents: settled + high,
    open: lines.filter((_, i) => priced.has(i)),
    unpriced: lines.filter((_, i) => !priced.has(i)),
  };
}

export const LINE_GROUPINGS = ["service", "category", "supplier", "stage"] as const;
export type LineGrouping = (typeof LINE_GROUPINGS)[number];
const STAGES: readonly BudgetStage[] = ["unpriced", "open", "chosen", "signed"];

/** Lines grouped by service, by the couple's own category, by chosen supplier
 *  or by stage. `key` is the service, category, supplier id or stage; lines
 *  that have none come last, under null. */
export function groupLines(budget: Budget, by: LineGrouping): { key: string | null; lines: BudgetLine[] }[] {
  const keyOf = (line: BudgetLine): string | null => {
    if (by === "service") return serviceOf(line.service);
    if (by === "category") return line.category;
    const offers = lineOffers(budget, line);
    return by === "stage" ? lineStage(offers) : (offers.find((o) => o.quote.chosen_at)?.supplier.id ?? null);
  };
  const groups = new Map<string | null, BudgetLine[]>();
  for (const line of budget.lines) {
    const key = keyOf(line);
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  const fixed: readonly string[] = by === "service" ? SERVICES : by === "stage" ? STAGES : [];
  const rank = (key: string | null) => (key === null ? Infinity : fixed.indexOf(key));
  return [...groups]
    .map(([key, lines]) => ({ key, lines }))
    .sort((a, b) => (rank(a.key) === rank(b.key) ? 0 : rank(a.key) - rank(b.key)));
}

/** The next line waiting for a choice, looking after this one first. */
export function nextOpenLine(budget: Budget, lineId: string): BudgetLine | null {
  const ordered = groupLines(budget, "service").flatMap((g) => g.lines);
  const at = ordered.findIndex((l) => l.id === lineId);
  return (
    [...ordered.slice(at + 1), ...ordered.slice(0, Math.max(at, 0))].find((l) => lineStage(lineOffers(budget, l)) === "open") ?? null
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
