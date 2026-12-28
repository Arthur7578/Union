import { freeChairs, planFromRows, seatedAt, tableIssues, toSeat, type SeatIssue } from "@union/shared";
import { readPeople } from "./people";
import type { Scope } from "./server";

/** Who sits where, as the Seating page reads it (packages/shared/src/seating.ts). */
export async function readSeating(scope: Scope) {
  const { supabase, wedding } = scope;
  const [tables, couple, wishes, settings] = await Promise.all([
    supabase.from("seating_tables").select("*").eq("wedding_id", wedding.id).order("sort_order").order("created_at"),
    supabase.from("couple_seats").select("*").eq("wedding_id", wedding.id),
    supabase.from("seating_wishes").select("*").eq("wedding_id", wedding.id).order("created_at"),
    supabase.from("seating_plans").select("*").eq("wedding_id", wedding.id).maybeSingle(),
  ]);
  for (const res of [tables, couple, wishes, settings]) if (res.error) throw res.error;
  const counts = { maybe: settings.data?.count_maybe ?? false, pending: settings.data?.count_pending ?? false };
  const { list, people, names } = await readPeople(scope, counts);
  const plan = planFromRows({
    tables: tables.data ?? [], guests: list, couple: couple.data ?? [], wishes: wishes.data ?? [], elements: [], maxPerTable: settings.data?.max_per_table ?? null,
  });
  const issue = (i: SeatIssue) => ({ problem: PROBLEMS[i.kind], who: names("b" in i ? [i.a, i.b] : [i.a]) });
  return {
    tables: plan.tables.map((t) => {
      const ids = seatedAt(t);
      return {
        id: t.id, name: t.name, shape: t.shape, head_table: t.isHead, chairs: t.seats.length, free_chairs: freeChairs(t),
        in_seat_order: names(ids), declined_but_still_seated: names(ids.filter((id) => people.get(id)?.status === "declined")),
        to_check: tableIssues(t, plan, people).map(issue), note: t.note || null,
      };
    }),
    no_chair_yet: names(toSeat(plan, people)),
    maybes_get_a_chair: counts.maybe, no_reply_gets_a_chair: counts.pending,
    wishes: plan.wishes.map((w) => ({ wish: WISHES[w.kind], who: names([w.a, w.b]) })),
  };
}

const PROBLEMS: Record<SeatIssue["kind"], string> = {
  apart: "asked not to be at the same table",
  childAlone: "a child without a parent at the table",
  coupleTables: "partners at two different tables",
  partnerUnseated: "the second one, their partner, has no chair",
  coupleNotSideBySide: "partners not side by side",
};
const WISHES = { near: "at the same table", apart: "not at the same table", split: "partners who accept to be apart" } as const;
