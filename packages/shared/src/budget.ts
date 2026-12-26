import type { Tables } from "./database.types";
import { compareMomentTimes, isDayPart, type DayPart } from "./guestPage";
import type { StoredText } from "./localized";
import type { BudgetPayment } from "./payments";
import type { Sourcing, SupplyStatus } from "./supply";
import { isStep, type MomentVisibility } from "./timeline";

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
 *
 * Making it themselves is an offer too: a cost of materials instead of a
 * price, no vendor, no delivery, never signed.
 *
 * What is known replaces what was planned, never adds to it: an envelope on a
 * theme, then its lines, then their planned amount, then their offers, then
 * the one chosen.
 */
export type BudgetLine = Pick<Tables<"budget_lines">, "id" | "name" | "category" | "service" | "quantity" | "planned_amount" | "handled_by" | "created_at"> & {
  /** The moments of the programme it is for: none, one or several. */
  moment_ids: string[];
};
/** One of the couple's themes ("Decor and flowers"): the only level that
 *  carries an envelope, since a line has exactly one. */
export type BudgetCategory = Pick<Tables<"budget_categories">, "name" | "planned_amount" | "complete">;
/** A moment of the programme, as far as the budget needs it. */
export type BudgetMoment = {
  id: string; day: string; starts_at: string | null; day_part?: string | null; title: StoredText; place: StoredText;
  visibility: MomentVisibility; is_step: boolean | null;
};
/** Someone to call at a vendor. For the organisers only, never a guest. */
export type VendorContact = Pick<Tables<"budget_supplier_contacts">, "id" | "supplier_id" | "name" | "role" | "phone" | "email">;
export type BudgetSupplier = Pick<Tables<"budget_suppliers">, "id" | "name" | "delivery_fee" | "services" | "place" | "website" | "note"> & {
  contacts: VendorContact[];
};
export type BudgetQuote = Pick<
  Tables<"budget_quotes">,
  | "id" | "supplier_id" | "name" | "unit_price" | "is_flat" | "to_confirm" | "note"
  | "included" | "options" | "chosen_at" | "signed_at" | "home_made" | "made_by" | "price_excl_tax" | "tax_rate"
> & {
  /** The lines its price covers, at least one. */
  line_ids: string[];
  /** How far a home-made one is. */
  progress: Progress;
  /** Rented or bought; null when not said. */
  sourcing: Sourcing | null;
  /** Ordered, received…, by line it covers (supply.ts); none is "todo". */
  supply: Record<string, SupplyStatus>;
};
export type Budget = {
  lines: BudgetLine[];
  suppliers: BudgetSupplier[];
  quotes: BudgetQuote[];
  categories: BudgetCategory[];
  moments: BudgetMoment[];
  /** What the couple wants to spend in all, in euros. */
  target: number | null;
  /** What is paid and to pay (payments.ts): never part of the sums here. */
  payments: BudgetPayment[];
};

export const PROGRESS = ["todo", "doing", "ready"] as const;
export type Progress = (typeof PROGRESS)[number];
export const progressOf = (stored: string): Progress => PROGRESS.find((p) => p === stored) ?? "todo";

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

/** to price: no price yet; to choose: at least one; home: made by the couple,
 *  covered with nothing to sign. */
export type BudgetStage = "unpriced" | "open" | "chosen" | "home" | "signed";

/** `cents` is the price of the whole offer, every line it covers included.
 *  `supplier` is null for a home-made one. */
export type BudgetOffer = { quote: BudgetQuote; supplier: BudgetSupplier | null; lines: BudgetLine[]; cents: number | null };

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

export const cents = (amount: number) => Math.round(amount * 100);
const covers = (quote: BudgetQuote, lineId: string) => quote.line_ids.includes(lineId);
export const isPackage = (quote: Pick<BudgetQuote, "line_ids">) => quote.line_ids.length > 1;

/** The rates offered in one tap, in percent; any other can be typed. */
export const TAX_RATES = [20, 10, 5.5] as const;

/** An amount without tax, in cents, once its tax is added. Whole numbers until
 *  the one rounding at the end; `rate` has two decimals at most. */
export const addTax = (exclCents: number, rate: number) => Math.round((exclCents * (10_000 + cents(rate))) / 10_000);

/** The price tax included that is stored for one typed without tax. */
export const priceWithTax = (exclTax: number, rate: number) => addTax(cents(exclTax), rate) / 100;

type Priced = Pick<BudgetQuote, "unit_price" | "is_flat" | "line_ids"> & Partial<Pick<BudgetQuote, "price_excl_tax" | "tax_rate">>;

/** What an offer costs in all, tax included, or null without a price. The
 *  quantity only counts for one line priced each. Typed without tax, the tax is
 *  added to the total and rounded once, as an invoice does: rounding each of
 *  1,000 pieces would drift by up to 5 euros. */
export function quoteCents(quote: Priced, quantity: number): number | null {
  if (quote.unit_price === null) return null;
  const count = quote.is_flat || isPackage(quote) ? 1 : quantity;
  if (typeof quote.price_excl_tax === "number" && typeof quote.tax_rate === "number") return addTax(cents(quote.price_excl_tax) * count, quote.tax_rate);
  return cents(quote.unit_price) * count;
}

/** The rate a vendor's last priced offer was typed with, when it was without
 *  tax: a new one starts the same way. Nothing is stored for it. */
export function usualTaxRate(budget: Pick<Budget, "quotes">, supplierId: string | undefined): number | null {
  const last = budget.quotes.filter((q) => supplierId && q.supplier_id === supplierId && q.unit_price !== null).at(-1);
  return last?.price_excl_tax != null ? last.tax_rate : null;
}

/** A tax rate as typed: "5,5", "20 %". Undefined when it is not one. */
export function parseRate(text: string): number | undefined {
  const value = /^\d{1,3}([.,]\d{1,2})?$/.test(text.replace(/[\s%]/g, "")) ? Number(text.replace(/[\s%]/g, "").replace(",", ".")) : undefined;
  return value !== undefined && value <= 100 ? value : undefined;
}

/** Every offer with its vendor, its lines and what it costs. */
export function allOffers(budget: Budget): BudgetOffer[] {
  const suppliers = new Map(budget.suppliers.map((s) => [s.id, s]));
  return budget.quotes.flatMap((quote) => {
    const supplier = quote.supplier_id ? suppliers.get(quote.supplier_id) : undefined;
    const lines = budget.lines.filter((l) => covers(quote, l.id));
    return (supplier || quote.home_made) && lines.length ? [{ quote, supplier: supplier ?? null, lines, cents: quoteCents(quote, lines[0].quantity) }] : [];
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
        (a.supplier?.name ?? "").localeCompare(b.supplier?.name ?? ""),
    );
}

/** How far an offer is from what was planned for the line, in cents: above
 *  zero is over. Null when there is nothing to compare; a package covers more. */
export function overPlanned(line: BudgetLine, offer: BudgetOffer): number | null {
  if (line.planned_amount === null || offer.cents === null || isPackage(offer.quote)) return null;
  return offer.cents - cents(line.planned_amount);
}

export function lineStage(offers: readonly BudgetOffer[]): BudgetStage {
  const chosen = offers.find((o) => o.quote.chosen_at);
  if (chosen?.quote.home_made) return "home";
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
      const offers = all.filter((o) => o.supplier?.id === supplier.id).sort((a, b) => rank(a) - rank(b));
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

/** Signed money (with the part of it that is delivery), what the choices not
 *  signed yet would add, and what the home-made ones cost. A delivery fee still unknown is not in there:
 *  `deliveryUnknown` names the signed suppliers it is missing for. */
export function budgetTotals(budget: Budget): {
  committedCents: number;
  committedDeliveryCents: number;
  chosenCents: number;
  homeCents: number;
  deliveryUnknown: string[];
} {
  const deals = supplierDeals(budget);
  const signed = deals.filter((d) => d.chosen.length > d.unsigned.length);
  const committedCents = deals.reduce((sum, d) => sum + d.signedCents, 0);
  return {
    committedCents,
    committedDeliveryCents: signed.reduce((sum, d) => sum + (d.deliveryCents ?? 0), 0),
    chosenCents: deals.reduce((sum, d) => sum + d.totalCents, 0) - committedCents,
    homeCents: allOffers(budget).reduce((sum, o) => sum + (o.quote.home_made && o.quote.chosen_at ? (o.cents ?? 0) : 0), 0),
    deliveryUnknown: signed.filter((d) => d.deliveryCents === null).map((d) => d.supplier.name),
  };
}

type Cover = { priced: number; low: number; high: number };

/**
 * The cheapest and the dearest way to take one offer per line. Offers for the
 * same line never add up, and a package takes the place of the offers for
 * every line it covers. A line left without an offer counts its planned amount.
 *
 * Line by line: take one of its offers, or none. The ways that price the most
 * lines win; among them, the cheapest and the dearest are kept. Only a package
 * reaches later lines, so few states differ.
 */
function coverLines(lines: readonly BudgetLine[], all: readonly BudgetOffer[]): Cover {
  const at = new Map(lines.map((l, i) => [l.id, i]));
  const offers = all.filter((o) => o.lines.every((l) => at.has(l.id))).map((o) => ({ cents: o.cents!, lines: o.lines.map((l) => at.get(l.id)!) }));
  const seen = new Map<string, Cover>();
  const from = (i: number, used: readonly number[]): Cover => {
    if (i === lines.length) return { priced: 0, low: 0, high: 0 };
    if (used.includes(i)) return from(i + 1, used.filter((u) => u > i));
    const key = `${i}:${used.join()}`;
    const known = seen.get(key);
    if (known) return known;
    const planned = cents(lines[i].planned_amount ?? 0);
    const without = from(i + 1, used);
    let best = { priced: without.priced, low: without.low + planned, high: without.high + planned };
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
  return from(0, []);
}

const chosenOffers = (budget: Budget) => allOffers(budget).filter((o) => o.quote.chosen_at);
const envelopeOf = (c: BudgetCategory) => (c.planned_amount === null ? null : cents(c.planned_amount));

/** The envelopes that still count for what is left of them, by theme. */
function openEnvelopes(budget: Budget): Map<string, number> {
  return new Map(budget.categories.flatMap((c) => (c.planned_amount === null || c.complete ? [] : [[c.name, cents(c.planned_amount)]])));
}

/** Themes tied by a package they share: their envelopes count as one, so its
 *  price is set against them once and never split. */
function poolThemes(themes: Iterable<string>, packages: readonly BudgetOffer[]): Map<string, string> {
  const root = new Map([...themes].map((t) => [t, t]));
  for (const offer of packages) {
    const roots = new Set(offer.lines.flatMap((l) => (l.category !== null && root.has(l.category) ? [root.get(l.category)!] : [])));
    const [first] = roots;
    for (const [theme, r] of root) if (roots.has(r)) root.set(theme, first);
  }
  return root;
}

type Spread = Cover & { leftLow: number; leftHigh: number };

/** What the lines and envelopes come to, delivery not included. */
function spread(budget: Budget): Spread {
  const envelopes = openEnvelopes(budget);
  const homeOf = (line: BudgetLine) => (line.category !== null && envelopes.has(line.category) ? line.category : null);
  const chosen = chosenOffers(budget);
  const taken = new Set(chosen.flatMap((o) => o.lines.map((l) => l.id)));
  const open = allOffers(budget).filter((o) => o.cents !== null && !o.lines.some((l) => taken.has(l.id)));
  // Taking a package that reaches out of an envelope changes what the
  // envelopes are set against: each way to take those is looked at apart.
  const crossing = new Map<string, BudgetOffer[]>();
  const inside: BudgetOffer[] = [];
  for (const offer of open) {
    if (new Set(offer.lines.map(homeOf)).size === 1) inside.push(offer);
    else {
      const key = offer.lines.map((l) => l.id).join();
      crossing.set(key, [...(crossing.get(key) ?? []), offer]);
    }
  }
  // For the same lines, only the cheapest and the dearest can set the range.
  const crossings = [...crossing.values()].flatMap((same) => {
    const sorted = [...same].sort((a, b) => a.cents! - b.cents!);
    return sorted.length > 1 ? [sorted[0], sorted[sorted.length - 1]] : sorted;
  });

  const covered = new Map<string, Cover>();
  const coverOf = (theme: string | null, used: ReadonlySet<string>): Cover => {
    const lines = budget.lines.filter((l) => homeOf(l) === theme && !used.has(l.id));
    const key = `${theme}|${lines.map((l) => l.id).join()}`;
    const known = covered.get(key) ?? coverLines(lines, inside);
    covered.set(key, known);
    return known;
  };

  const way = (picked: readonly BudgetOffer[], used: ReadonlySet<string>): Spread => {
    const all = [...chosen, ...picked];
    const root = poolThemes(envelopes.keys(), all);
    const pools = new Map<string, { envelope: number; low: number; high: number }>();
    const outside = coverOf(null, used);
    const sum: Spread = { ...outside, priced: outside.priced + picked.reduce((n, o) => n + o.lines.length, 0), leftLow: 0, leftHigh: 0 };
    for (const [theme, envelope] of envelopes) {
      const cover = coverOf(theme, used);
      const pool = pools.get(root.get(theme)!) ?? { envelope: 0, low: 0, high: 0 };
      pools.set(root.get(theme)!, { envelope: pool.envelope + envelope, low: pool.low + cover.low, high: pool.high + cover.high });
      sum.priced += cover.priced;
    }
    for (const offer of all) {
      const theme = offer.lines.map(homeOf).find((t) => t !== null);
      const pool = theme ? pools.get(root.get(theme)!)! : sum;
      pool.low += offer.cents ?? 0;
      pool.high += offer.cents ?? 0;
    }
    for (const { envelope, low, high } of pools.values()) {
      sum.low += Math.max(envelope, low);
      sum.high += Math.max(envelope, high);
      sum.leftLow += Math.max(0, envelope - high);
      sum.leftHigh += Math.max(0, envelope - low);
    }
    return sum;
  };

  let best: Spread | null = null;
  const tryFrom = (i: number, picked: readonly BudgetOffer[], used: ReadonlySet<string>) => {
    if (i < crossings.length) {
      tryFrom(i + 1, picked, used);
      const offer = crossings[i];
      if (!offer.lines.some((l) => used.has(l.id))) tryFrom(i + 1, [...picked, offer], new Set([...used, ...offer.lines.map((l) => l.id)]));
      return;
    }
    const now = way(picked, used);
    if (!best || now.priced > best.priced) best = now;
    else if (now.priced === best.priced) {
      best = {
        priced: now.priced, low: Math.min(best.low, now.low), high: Math.max(best.high, now.high),
        leftLow: Math.min(best.leftLow, now.leftLow), leftHigh: Math.max(best.leftHigh, now.leftHigh),
      };
    }
  };
  tryFrom(0, [], taken);
  return best!;
}

/**
 * What the wedding could cost: what is signed, chosen and home-made, plus, for
 * the rest, from the cheapest to the dearest way to take one offer per line,
 * the planned amount of the lines without an offer, and what is left of the
 * envelopes. Delivery is only in the settled part, and in no envelope.
 */
export function budgetForecast(budget: Budget): {
  lowCents: number;
  highCents: number;
  /** Signed, chosen and home-made, delivery included. */
  settledCents: number;
  /** Lines counted as a range of offers, lines counted at their planned
   *  amount, and lines nothing counts for yet, not even an envelope. */
  open: BudgetLine[];
  planned: BudgetLine[];
  unpriced: BudgetLine[];
  /** What is left of the envelopes, once their lines are counted. */
  leftLowCents: number;
  leftHighCents: number;
} {
  const { committedCents, chosenCents, homeCents } = budgetTotals(budget);
  const settledCents = committedCents + chosenCents + homeCents;
  const chosen = chosenOffers(budget);
  const delivery = settledCents - chosen.reduce((sum, o) => sum + (o.cents ?? 0), 0);
  const taken = new Set(chosen.flatMap((o) => o.lines.map((l) => l.id)));
  const priced = new Set(
    allOffers(budget).filter((o) => o.cents !== null && !o.lines.some((l) => taken.has(l.id))).flatMap((o) => o.lines.map((l) => l.id)),
  );
  const rest = budget.lines.filter((l) => !taken.has(l.id) && !priced.has(l.id));
  const envelopes = openEnvelopes(budget);
  const { low, high, leftLow, leftHigh } = spread(budget);
  return {
    lowCents: low + delivery,
    highCents: high + delivery,
    settledCents,
    open: budget.lines.filter((l) => priced.has(l.id)),
    planned: rest.filter((l) => l.planned_amount !== null),
    unpriced: rest.filter((l) => l.planned_amount === null && !(l.category !== null && envelopes.has(l.category))),
    leftLowCents: leftLow,
    leftHighCents: leftHigh,
  };
}

/** The target against the forecast, and how much of it has no use yet: neither
 *  an envelope, nor a planned amount, nor a choice. Offers still open are not a
 *  plan. Null without a target. */
export function targetStatus(budget: Budget): {
  targetCents: number;
  /** Below zero when the forecast is over the target. */
  marginLowCents: number;
  marginHighCents: number;
  unallottedCents: number;
} | null {
  if (budget.target === null) return null;
  const targetCents = cents(budget.target);
  const { lowCents, highCents } = budgetForecast(budget);
  const plan = budgetForecast({ ...budget, quotes: budget.quotes.filter((q) => q.chosen_at) });
  return {
    targetCents,
    marginLowCents: targetCents - highCents,
    marginHighCents: targetCents - lowCents,
    unallottedCents: targetCents - plan.lowCents,
  };
}

export type ThemeStatus = {
  /** Null without an envelope. With `pooled` themes, theirs is in there. */
  envelopeCents: number | null;
  complete: boolean;
  /** What is set against the envelope: its lines, and the chosen packages that
   *  cover some of them, whole. */
  lowCents: number;
  highCents: number;
  /** Chosen packages that also cover lines of other themes, or without one. */
  packages: BudgetOffer[];
  /** The other themes whose envelope is counted with this one. */
  pooled: string[];
};

/** A theme against its envelope. */
export function themeStatus(budget: Budget, name: string): ThemeStatus {
  const category = budget.categories.find((c) => c.name === name);
  const complete = category?.complete ?? false;
  const chosen = chosenOffers(budget);
  const root = poolThemes(openEnvelopes(budget).keys(), chosen);
  const pool = root.has(name) ? [...root.keys()].filter((t) => root.get(t) === root.get(name)) : [name];
  const within = (offer: BudgetOffer, themes: readonly string[]) => offer.lines.some((l) => l.category !== null && themes.includes(l.category));
  const taken = new Set(chosen.flatMap((o) => o.lines.map((l) => l.id)));
  const open = allOffers(budget).filter((o) => o.cents !== null && !o.lines.some((l) => taken.has(l.id)));
  const settled = chosen.reduce((sum, o) => sum + (within(o, pool) ? (o.cents ?? 0) : 0), 0);
  const covers = pool.map((theme) => coverLines(budget.lines.filter((l) => l.category === theme && !taken.has(l.id)), open));
  const envelopes = budget.categories.filter((c) => pool.includes(c.name)).map(envelopeOf);
  return {
    envelopeCents: category && envelopeOf(category) !== null ? envelopes.reduce<number>((sum, e) => sum + (e ?? 0), 0) : null,
    complete,
    lowCents: covers.reduce((sum, c) => sum + c.low, settled),
    highCents: covers.reduce((sum, c) => sum + c.high, settled),
    packages: chosen.filter((o) => within(o, [name]) && o.lines.some((l) => l.category !== name)),
    pooled: pool.filter((t) => t !== name),
  };
}

export const LINE_GROUPINGS = ["category", "moment", "service", "supplier", "stage"] as const;
export type LineGrouping = (typeof LINE_GROUPINGS)[number];
const STAGES: readonly BudgetStage[] = ["unpriced", "open", "chosen", "home", "signed"];
/** The group of home-made lines, when they go by vendor. */
export const HOME_GROUP = "home";

/** The programme in order. */
export function sortedMoments(budget: Budget): BudgetMoment[] {
  const time = (m: BudgetMoment) => ({ starts_at: m.starts_at, day_part: isDayPart(m.day_part) ? (m.day_part as DayPart) : null });
  return [...budget.moments].sort((a, b) => a.day.localeCompare(b.day) || compareMomentTimes(time(a), time(b)));
}

/** The moments a line can be filed under: the big steps of the timeline, not
 *  every small action, and those already picked. */
export function momentChoices(budget: Budget, picked: readonly string[]): BudgetMoment[] {
  return sortedMoments(budget).filter((m) => isStep(m) || picked.includes(m.id));
}

/** Lines grouped by theme, moment, service, chosen supplier or stage. `key` is
 *  the theme, moment id, service, supplier id or stage; lines that have none
 *  come last, under null. By moment, a line used at several is under each: never
 *  add those groups up. By theme, one without a line yet is there too. */
export function groupLines(budget: Budget, by: LineGrouping): { key: string | null; lines: BudgetLine[] }[] {
  const moments = sortedMoments(budget).map((m) => m.id);
  const keysOf = (line: BudgetLine): (string | null)[] => {
    if (by === "service") return [serviceOf(line.service)];
    if (by === "category") return [line.category];
    if (by === "moment") {
      const known = moments.filter((id) => line.moment_ids.includes(id));
      return known.length ? known : [null];
    }
    const offers = lineOffers(budget, line);
    if (by === "stage") return [lineStage(offers)];
    const chosen = offers.find((o) => o.quote.chosen_at);
    return [chosen?.quote.home_made ? HOME_GROUP : (chosen?.supplier?.id ?? null)];
  };
  const groups = new Map<string | null, BudgetLine[]>();
  if (by === "category") for (const c of budget.categories) groups.set(c.name, []);
  for (const line of budget.lines) for (const key of keysOf(line)) groups.set(key, [...(groups.get(key) ?? []), line]);
  const fixed: readonly string[] = by === "service" ? SERVICES : by === "stage" ? STAGES : by === "moment" ? moments : [];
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
