import { budgetTotals, rollUpRsvps, type Budget } from "@union/shared";
import type { GuestWithRsvp } from "./data";

/**
 * The one line "at a glance" at the end of Plan › Today
 * (docs/product/organiser-ia.md): guests confirmed, budget committed, days to
 * go. Each figure is null while it is unknown (guests or budget still loading, no date
 * set or a date already past), so the page never shows a placeholder zero.
 */
export function todayGlance(input: {
  guests: GuestWithRsvp[] | null;
  budget: Budget | null;
  days: number | null;
}): { confirmed: number | null; committedCents: number | null; days: number | null } {
  const { guests, budget, days } = input;
  return {
    confirmed: guests ? rollUpRsvps(guests.map((g) => g.rsvps?.status ?? "pending")).headcount : null,
    committedCents: budget ? budgetTotals(budget).committedCents : null,
    days: days !== null && days >= 0 ? days : null,
  };
}
