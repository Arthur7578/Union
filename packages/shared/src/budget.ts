/**
 * Budget as one list of lines (docs/product/organiser-ia.md, Budget tab).
 * A line is planned spend for one thing (Florals, Rings…); it may have a
 * vendor, and stands at to do, in motion or booked.
 */
export type BudgetLineStatus = "todo" | "in_motion" | "booked";

export type BudgetAmounts = { planned: number; committed: number };

/** Share of a planned amount already committed, 0–100 (0 when nothing is planned). */
export function committedPct({ planned, committed }: BudgetAmounts): number {
  if (!(planned > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((committed / planned) * 100)));
}

/**
 * The totals on top of the list: what is planned, what is committed, and the
 * room left (negative when commitments go past the plan).
 */
export function budgetTotals(lines: readonly BudgetAmounts[]): {
  planned: number;
  committed: number;
  room: number;
  pct: number;
} {
  const planned = lines.reduce((sum, l) => sum + l.planned, 0);
  const committed = lines.reduce((sum, l) => sum + l.committed, 0);
  return { planned, committed, room: planned - committed, pct: committedPct({ planned, committed }) };
}
