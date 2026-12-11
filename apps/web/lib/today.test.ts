import { describe, expect, it } from "vitest";
import type { GuestWithRsvp } from "./data";
import { todayGlance } from "./today";

const guest = (status: string | null) =>
  ({ id: Math.random().toString(), rsvps: status ? { status } : null }) as unknown as GuestWithRsvp;

describe("todayGlance", () => {
  const budget = [
    { planned: 14000, committed: 14000 },
    { planned: 3840, committed: 0 },
    { planned: 3000, committed: 2940 },
  ];

  it("counts firm yeses only as confirmed, and sums what the budget lines commit", () => {
    const g = todayGlance({
      guests: [guest("attending"), guest("attending"), guest("maybe"), guest("declined"), guest(null)],
      budget,
      days: 201,
    });
    expect(g).toEqual({ confirmed: 2, committed: 16940, days: 201 });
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

  it("commits nothing with no budget lines", () => {
    expect(todayGlance({ guests: [], budget: [], days: 1 }).committed).toBe(0);
  });
});
