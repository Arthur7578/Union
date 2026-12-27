import { lineOffers, serviceOf, type Budget, type BudgetLine, type BudgetOffer, type Service } from "./budget";
import { knownName } from "./tasks";

/**
 * Following what the couple gets, from "how do we get it" to "it is here".
 *
 * Rent or buy is said on the offer. Ordered and received belong to a line
 * within its chosen offer, so a package can arrive in several goes. They are
 * facts of their own: never worked out from what is signed or paid, nor the
 * other way round. What the couple makes keeps its own progress instead.
 */
export const SOURCINGS = ["rent", "buy"] as const;
export type Sourcing = (typeof SOURCINGS)[number];
export const sourcingOf = (stored: string | null | undefined): Sourcing | null => SOURCINGS.find((s) => s === stored) ?? null;

/** `returned`: a rented thing gone back. */
export const SUPPLY_STATUSES = ["todo", "ordered", "received", "returned"] as const;
export type SupplyStatus = (typeof SUPPLY_STATUSES)[number];
export const supplyStatusOf = (stored: string | null | undefined): SupplyStatus => SUPPLY_STATUSES.find((s) => s === stored) ?? "todo";

/** What is left to do for a line: find it, make it, order it, receive it. */
export const SUPPLY_STEPS = ["find", "make", "order", "receive", "here"] as const;
export type SupplyStep = (typeof SUPPLY_STEPS)[number];

/** Someone comes and does it: nothing to order, nor to receive. */
const NOTHING_TO_RECEIVE: readonly Service[] = [
  "venue", "catering", "music", "photo", "video", "entertainment", "beauty", "officiant", "transport", "lodging", "planner",
];
/** Whether a line of this type is usually a thing. One not said may be. */
export function isThing(service: string | null): boolean {
  const known = serviceOf(service);
  return known === null || !NOTHING_TO_RECEIVE.includes(known);
}

export type Supply = {
  line: BudgetLine;
  offers: BudgetOffer[];
  chosen: BudgetOffer | null;
  /** Ordered or received, for the offer chosen from a vendor; else null. */
  status: SupplyStatus | null;
  step: SupplyStep;
  /** Who handles it. */
  owner: string | null;
};

/** Who handles a line. Who makes it does, when that is the choice: one name,
 *  never asked twice. */
export const lineOwner = (line: BudgetLine, chosen: BudgetOffer | null | undefined): string | null =>
  (chosen?.quote.home_made ? chosen.quote.made_by : null) ?? line.handled_by;

function stepOf(chosen: BudgetOffer | null, status: SupplyStatus | null): SupplyStep {
  if (!chosen) return "find";
  if (status === null) return chosen.quote.progress === "ready" ? "here" : "make";
  return status === "todo" ? "order" : status === "ordered" ? "receive" : "here";
}

/** Where a line stands; null when there is nothing to follow (a venue, a DJ),
 *  unless the couple said something that makes it a thing (loudspeakers they
 *  rent, a playlist they make). */
export function lineSupply(budget: Budget, line: BudgetLine): Supply | null {
  const offers = lineOffers(budget, line);
  const chosen = offers.find((o) => o.quote.chosen_at) ?? null;
  const status = chosen && !chosen.quote.home_made ? (chosen.quote.supply[line.id] ?? "todo") : null;
  const said =
    line.handled_by !== null || chosen?.quote.home_made || (status !== null && status !== "todo") ||
    // A package can rent chairs along with the venue: it says nothing of each.
    offers.some((o) => o.quote.sourcing && o.quote.line_ids.length === 1);
  if (!isThing(line.service) && !said) return null;
  return { line, offers, chosen, status, step: stepOf(chosen, status), owner: lineOwner(line, chosen) };
}

/** Every line there is something to follow for, in the budget's order. */
export const budgetSupplies = (budget: Budget): Supply[] => budget.lines.flatMap((line) => lineSupply(budget, line) ?? []);

/** Whether this is who handles it, whatever the capitals; null: no one yet. */
export const isHandledBy = ({ owner }: Supply, name: string | null) => (name === null ? owner === null : owner !== null && knownName(owner, [name]) === name);

/** The lines a status can be given to: chosen from a vendor, and not there
 *  yet. Only a rented thing goes back. */
export const canBecome = ({ chosen, status }: Supply, next: SupplyStatus) =>
  status !== null && status !== next && (next !== "returned" || chosen?.quote.sourcing === "rent");
