import type { Page } from "@playwright/test";
import { RpcError, type FakeSupabase, type Row } from "./fakeSupabase";

type Change = {
  max_per_table: number; tables: Row[]; tables_deleted: string[]; couple: Row[]; wishes: { a: string; b: string; kind: string }[]; elements: Row[];
  guests: { id: string; table: string | null; seat: number | null; locked: boolean }[];
};

/**
 * Stores the seating plan in the fake database the way `save_seating_plan`
 * does, refusal of an old revision included. Its checks and access rules are
 * the database's (supabase/tests/database/seating_plan_chairs.test.sql).
 */
export function storeSeatingPlans(supabase: FakeSupabase) {
  const { tables } = supabase;
  supabase.rpcHandlers.save_seating_plan = (args) => {
    const wedding_id = args.p_wedding_id as string;
    const change = args.p_change as Change;
    const plan = (tables.seating_plans ??= []);
    if (!plan[0]) plan.push({ wedding_id });
    plan[0].revision ??= 0;
    if (plan[0].revision !== args.p_revision) throw new RpcError(409, "PT409", "seating_plan_changed");
    plan[0] = { ...plan[0], wedding_id, revision: (args.p_revision as number) + 1, max_per_table: change.max_per_table };
    tables.seating_tables = change.tables.map((t) => ({ ...t, wedding_id }));
    for (const g of tables.guests) {
      if (change.tables_deleted.includes(g.seating_table_id as string)) Object.assign(g, { seating_table_id: null, seat_index: null, seat_locked: false });
      const seat = change.guests.find((x) => x.id === g.id);
      if (seat) Object.assign(g, { seating_table_id: seat.table, seat_index: seat.seat, seat_locked: seat.locked });
    }
    tables.couple_seats = change.couple.map((c) => ({ wedding_id, partner: c.partner, seating_table_id: c.table, seat_index: c.seat, seat_locked: c.locked }));
    tables.seating_wishes = change.wishes.map((w) => ({ wedding_id, guest_a: w.a, guest_b: w.b, kind: w.kind }));
    tables.seating_elements = change.elements.map((e) => ({ ...e, wedding_id }));
    return plan[0].revision;
  };
}

/** Everyone still waiting for a reply says yes. */
export function everyoneComes(supabase: FakeSupabase, ids = ["g-chloe", "g-david", "g-eva"]) {
  for (const guest_id of ids) supabase.tables.rsvps.push({ id: `r-${guest_id}`, guest_id, status: "attending", dietary_notes: null, message: null });
}

/** Drags with real pointer moves, so the page's own handling is tested. */
export async function dragTo(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}
