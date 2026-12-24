import { describe, expect, it } from "vitest";
import type { Budget } from "@union/shared";
import type { GuestWithRsvp } from "./data";
import { todayGlance } from "./today";

const guest = (status: string | null) =>
  ({ id: Math.random().toString(), rsvps: status ? { status } : null }) as unknown as GuestWithRsvp;

describe("todayGlance", () => {
  const line = { category: null, quantity: 1, created_at: "2026-12-01T10:00:00Z" };
  const quote = { supplier_id: "s", is_flat: false, to_confirm: false, note: null };
  const budget: Budget = {
    lines: [
      { ...line, id: "venue", name: "Venue", chosen_quote_id: "q1", signed_at: "2026-12-20T10:00:00Z" },
      { ...line, id: "music", name: "Music", chosen_quote_id: "q2", signed_at: null },
    ],
    suppliers: [{ id: "s", name: "Lilac", delivery_fee: 40 }],
    quotes: [
      { ...quote, id: "q1", line_id: "venue", unit_price: 5000 },
      { ...quote, id: "q2", line_id: "music", unit_price: 900 },
    ],
  };

  it("counts firm yeses only as confirmed, and commits signed quotes only, delivery included", () => {
    const g = todayGlance({
      guests: [guest("attending"), guest("attending"), guest("maybe"), guest("declined"), guest(null)],
      budget,
      days: 201,
    });
    expect(g).toEqual({ confirmed: 2, committedCents: 504000, days: 201 });
  });

  it("leaves the guest count unknown while guests load, rather than showing zero", () => {
    expect(todayGlance({ guests: null, budget, days: 3 }).confirmed).toBeNull();
    expect(todayGlance({ guests: [], budget, days: 3 }).confirmed).toBe(0);
  });

  it("has no days to go without a date, or once the date has passed, but keeps the wedding day itself", () => {
    expect(todayGlance({ guests: [], budget, days: null }).days).toBeNull();
    expect(todayGlance({ guests: [], budget, days: -1 }).days).toBeNull();
    expect(todayGlance({ guests: [], budget, days: 0 }).days).toBe(0);
  });

  it("commits nothing with no budget lines, and doesn't know while they load", () => {
    expect(todayGlance({ guests: [], budget: { lines: [], suppliers: [], quotes: [] }, days: 1 }).committedCents).toBe(0);
    expect(todayGlance({ guests: [], budget: null, days: 1 }).committedCents).toBeNull();
  });
});
