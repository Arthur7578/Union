import {
  allOffers, cents, groupLines, isPackage,
  type Budget, type BudgetLine, type BudgetOffer, type BudgetSupplier,
} from "./budget";

/**
 * Vendors set against each other over many lines. Worked out from the offers
 * there are: nothing is stored, and no figure of the budget depends on it.
 *
 * A total never stands alone. It says how many lines it covers, and is set
 * against the cheapest way to have those same lines anywhere. A package is
 * taken whole or not at all, never split between its lines; one that reaches
 * lines outside the comparison is left out and said. Two offers of a vendor
 * for a line are rivals: the cheapest way counts one. A delivery counts once
 * per vendor, not again when their other lines already carry it, and one
 * nobody knows is named, never taken as zero in silence.
 *
 * What the couple makes themselves competes like a vendor with no delivery.
 * Signed lines are settled, so they are left out.
 */
export const HOME_CONTENDER = "home";

/** A column: a vendor, or what the couple makes. */
export type Contender = { id: string; supplier: BudgetSupplier | null };

/** What a contender has for one line. */
export type CompareCell = {
  /** Their offers for this line alone, cheapest first, without a price last. */
  alone: BudgetOffer[];
  packages: BudgetOffer[];
  /** The cheapest for the line alone, in cents. */
  cents: number | null;
};

/** A way to have some lines: which offers, and what they come to. */
export type Basket = {
  offers: BudgetOffer[];
  lines: BudgetLine[];
  goodsCents: number;
  deliveryCents: number;
  /** Goods and the deliveries that are known. */
  totalCents: number;
  /** Vendors in it whose delivery is still to ask. */
  deliveryUnknown: BudgetSupplier[];
  /** Vendors in it whose delivery other chosen lines already carry. */
  deliveryCounted: BudgetSupplier[];
  /** How many of its prices are to confirm. */
  toConfirm: number;
};

export type Standing = {
  contender: Contender;
  /** Everything with them: the most lines they can cover, the cheapest way. */
  all: Basket;
  /** The cheapest way to have those same lines, from anyone. */
  best: Basket;
  /** Of the lines they price, how many someone else prices too. */
  contested: number;
  /** Lines they were asked about and have not priced. */
  toAsk: BudgetLine[];
};

export type Comparison = {
  /** Signed ones aside. */
  lines: BudgetLine[];
  settled: BudgetLine[];
  /** Those with the most lines first, then the cheapest. */
  standings: Standing[];
  /** By contender id, then line id. */
  cells: Record<string, Record<string, CompareCell>>;
  /** The cheapest basket, deliveries included. */
  best: Basket;
  /** The lowest price of every line, whatever the deliveries add up to. */
  lowestPrices: Basket;
  /** Packages that reach lines outside the comparison: not counted. */
  leftOut: BudgetOffer[];
  /** Lines nobody made an offer for. */
  bare: BudgetLine[];
};

const contenderOf = (offer: BudgetOffer) => offer.supplier?.id ?? HOME_CONTENDER;

type Way = { count: number; cents: number; offers: BudgetOffer[] };

/** The most lines these offers can price, the cheapest way, each line once.
 *  Lines no package touches stand alone; the others are tried in turn. */
function cheapestWay(lines: readonly BudgetLine[], offers: readonly BudgetOffer[]): Way {
  const at = new Map(lines.map((l, i) => [l.id, i]));
  const priced = offers.filter((o) => o.cents !== null && o.lines.every((l) => at.has(l.id)));
  const lowest = new Map<number, BudgetOffer>();
  const packages = new Map<number, BudgetOffer[]>();
  for (const offer of priced) {
    const first = at.get(offer.lines[0].id)!;
    if (isPackage(offer.quote)) packages.set(first, [...(packages.get(first) ?? []), offer]);
    else if (!lowest.has(first) || offer.cents! < lowest.get(first)!.cents!) lowest.set(first, offer);
  }
  const seen = new Map<string, Way>();
  const none: Way = { count: 0, cents: 0, offers: [] };
  const plus = (way: Way, offer: BudgetOffer): Way =>
    ({ count: way.count + offer.lines.length, cents: way.cents + offer.cents!, offers: [offer, ...way.offers] });
  const from = (i: number, used: readonly number[]): Way => {
    if (i === lines.length) return none;
    if (used.includes(i)) return from(i + 1, used.filter((u) => u > i));
    const key = `${i}:${used.join()}`;
    const known = seen.get(key);
    if (known) return known;
    const rest = from(i + 1, used);
    let best = lowest.has(i) ? plus(rest, lowest.get(i)!) : rest;
    for (const offer of packages.get(i) ?? []) {
      const others = offer.lines.slice(1).map((l) => at.get(l.id)!);
      if (others.some((l) => used.includes(l))) continue;
      const way = plus(from(i + 1, [...used, ...others].sort((a, b) => a - b)), offer);
      if (way.count > best.count || (way.count === best.count && way.cents < best.cents)) best = way;
    }
    seen.set(key, best);
    return best;
  };
  return from(0, []);
}

/** Vendors whose delivery is already carried by a choice outside these lines. */
function deliveredAnyway(budget: Budget, lines: readonly BudgetLine[]): Set<string> {
  const inside = new Set(lines.map((l) => l.id));
  return new Set(allOffers(budget).filter((o) => o.supplier && o.quote.chosen_at && !o.lines.some((l) => inside.has(l.id))).map((o) => o.supplier!.id));
}

function basketOf(lines: readonly BudgetLine[], offers: BudgetOffer[], delivered: ReadonlySet<string>): Basket {
  const taken = new Set(offers.flatMap((o) => o.lines.map((l) => l.id)));
  const vendors = [...new Map(offers.flatMap((o) => (o.supplier ? [[o.supplier.id, o.supplier] as const] : []))).values()];
  const due = vendors.filter((v) => !delivered.has(v.id));
  const goodsCents = offers.reduce((sum, o) => sum + o.cents!, 0);
  const deliveryCents = due.reduce((sum, v) => sum + cents(v.delivery_fee ?? 0), 0);
  return {
    offers, lines: lines.filter((l) => taken.has(l.id)), goodsCents, deliveryCents, totalCents: goodsCents + deliveryCents,
    deliveryUnknown: due.filter((v) => v.delivery_fee === null),
    deliveryCounted: vendors.filter((v) => delivered.has(v.id)),
    toConfirm: offers.filter((o) => o.quote.to_confirm).length,
  };
}

/**
 * The cheapest way to have the most lines, known deliveries included. The
 * lowest prices give a floor; when they call on a vendor whose delivery costs
 * something, doing without them is tried too, and a way that cannot beat the
 * best one yet is dropped.
 */
function cheapestBasket(lines: readonly BudgetLine[], offers: readonly BudgetOffer[], delivered: ReadonlySet<string>): { best: Basket; lowestPrices: Basket } {
  const root = cheapestWay(lines, offers);
  const lowestPrices = basketOf(lines, root.offers, delivered);
  let best = lowestPrices;
  const look = (way: Way, left: readonly BudgetOffer[], kept: ReadonlySet<string>) => {
    const basket = basketOf(lines, way.offers, delivered);
    if (basket.totalCents < best.totalCents) best = basket;
    const paid = [...new Map(way.offers.flatMap((o) => (o.supplier ? [[o.supplier.id, o.supplier] as const] : []))).values()]
      .filter((v) => !delivered.has(v.id) && (v.delivery_fee ?? 0) > 0);
    const open = paid.filter((v) => !kept.has(v.id)).sort((a, b) => b.delivery_fee! - a.delivery_fee!)[0];
    if (!open) return;
    const without = left.filter((o) => o.supplier?.id !== open.id);
    const next = cheapestWay(lines, without);
    const fees = [...kept].reduce((sum, id) => sum + cents(offers.find((o) => o.supplier?.id === id)!.supplier!.delivery_fee!), 0);
    // `kept` are paid for in every way below, so their fees join the floor.
    if (next.count === root.count && next.cents + fees < best.totalCents) look(next, without, kept);
    if (way.cents + fees + cents(open.delivery_fee!) < best.totalCents) look(way, left, new Set([...kept, open.id]));
  };
  look(root, offers, new Set());
  return { best, lowestPrices };
}

/** Everything the page shows for these lines. */
export function compareVendors(budget: Budget, scope: readonly BudgetLine[]): Comparison {
  const all = allOffers(budget);
  const signed = new Set(all.filter((o) => o.quote.signed_at).flatMap((o) => o.lines.map((l) => l.id)));
  const lines = scope.filter((l) => !signed.has(l.id));
  const ids = new Set(lines.map((l) => l.id));
  const here = all.filter((o) => o.lines.some((l) => ids.has(l.id)));
  const offers = here.filter((o) => o.lines.every((l) => ids.has(l.id)));
  const delivered = deliveredAnyway(budget, lines);

  const pricedBy = (line: BudgetLine) => new Set(offers.filter((o) => o.cents !== null && o.lines.includes(line)).map(contenderOf));

  const contenders: Contender[] = [
    ...budget.suppliers.filter((s) => here.some((o) => o.supplier?.id === s.id)).map((supplier) => ({ id: supplier.id, supplier })),
    ...(here.some((o) => o.quote.home_made) ? [{ id: HOME_CONTENDER, supplier: null }] : []),
  ];
  const cells: Comparison["cells"] = {};
  const standings = contenders.map((contender): Standing => {
    const theirs = here.filter((o) => contenderOf(o) === contender.id);
    cells[contender.id] = Object.fromEntries(lines.map((line) => {
      const mine = theirs.filter((o) => o.quote.line_ids.includes(line.id)).sort((a, b) => (a.cents ?? Infinity) - (b.cents ?? Infinity));
      const alone = mine.filter((o) => !isPackage(o.quote));
      return [line.id, { alone, packages: mine.filter((o) => isPackage(o.quote)), cents: alone[0]?.cents ?? null }];
    }));
    const way = cheapestWay(lines, offers.filter((o) => contenderOf(o) === contender.id));
    const basket = basketOf(lines, way.offers, delivered);
    return {
      contender, all: basket,
      best: cheapestBasket(basket.lines, offers, delivered).best,
      contested: basket.lines.filter((l) => pricedBy(l).size > 1).length,
      toAsk: lines.filter((l) => {
        const cell = cells[contender.id][l.id];
        const has = [...cell.alone, ...cell.packages];
        return has.length > 0 && has.every((o) => o.cents === null);
      }),
    };
  });
  return {
    lines, settled: scope.filter((l) => signed.has(l.id)), cells,
    standings: standings.sort((a, b) => b.all.lines.length - a.all.lines.length || a.all.totalCents - b.all.totalCents),
    ...cheapestBasket(lines, offers, delivered),
    leftOut: here.filter((o) => o.cents !== null && !offers.includes(o)),
    bare: lines.filter((l) => !here.some((o) => o.quote.line_ids.includes(l.id))),
  };
}

/** Like for like: only the lines every one of these can price, and what each
 *  asks for exactly those. A package that reaches further cannot take part, so
 *  leaving a line out may leave out another: repeated until nothing moves. */
export function likeForLike(budget: Budget, { lines, standings }: Pick<Comparison, "lines" | "standings">, ids: readonly string[]): { lines: BudgetLine[]; baskets: { contender: Contender; basket: Basket }[] } {
  const picked = standings.map((s) => s.contender).filter((c) => ids.includes(c.id));
  const offers = allOffers(budget);
  const theirs = (c: Contender, common: readonly BudgetLine[]) => cheapestWay(common, offers.filter((o) => contenderOf(o) === c.id)).offers;
  let common: readonly BudgetLine[] = lines;
  for (;;) {
    const covered = picked.map((c) => new Set(theirs(c, common).flatMap((o) => o.lines.map((l) => l.id))));
    const next = common.filter((l) => covered.every((set) => set.has(l.id)));
    if (next.length === common.length) break;
    common = next;
  }
  const delivered = deliveredAnyway(budget, lines);
  return { lines: [...common], baskets: picked.map((contender) => ({ contender, basket: basketOf(common, theirs(contender, common), delivered) })) };
}

/** What to compare on: a theme, a type of service, or every line. */
export type CompareScope = { by: "category" | "service" | "all"; key: string | null; lines: BudgetLine[] };
export const scopeId = ({ by, key }: Pick<CompareScope, "by" | "key">) => (by === "all" ? "all" : `${by}:${key}`);

/** The scopes with an offer in them. The first is where two vendors or more
 *  meet on the most lines: the one worth opening on. */
export function compareScopes(budget: Budget): { scopes: CompareScope[]; start: CompareScope } {
  const offers = allOffers(budget);
  const all: CompareScope = { by: "all", key: null, lines: budget.lines };
  const scopes = (["category", "service"] as const)
    .flatMap((by) => groupLines(budget, by).filter((g) => g.key !== null).map(({ key, lines }): CompareScope => ({ by, key, lines })))
    .filter((s) => offers.some((o) => o.lines.some((l) => s.lines.includes(l))));
  const met = (scope: CompareScope) =>
    scope.lines.filter((l) => new Set(offers.filter((o) => !o.quote.signed_at && o.quote.line_ids.includes(l.id)).map(contenderOf)).size > 1).length;
  const start = scopes.reduce<CompareScope>((best, s) => (met(s) > (best.by === "all" ? 0 : met(best)) ? s : best), all);
  return { scopes: [...scopes, all], start };
}

/** Whether there is anything to set side by side. */
export const canCompare = (budget: Budget) => new Set(allOffers(budget).map(contenderOf)).size > 1;
