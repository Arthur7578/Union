import { describe, expect, it } from "vitest";
import { budgetTotals, committedPct } from "@union/shared";
import { getDictionary } from "./i18n";
import { getSample } from "./sample";

describe("committedPct", () => {
  it("rounds the committed share of the planned amount", () => {
    expect(committedPct({ planned: 3000, committed: 2940 })).toBe(98);
    expect(committedPct({ planned: 3000, committed: 0 })).toBe(0);
  });

  it("stays between 0 and 100, and is 0 when nothing is planned", () => {
    expect(committedPct({ planned: 1000, committed: 1500 })).toBe(100);
    expect(committedPct({ planned: 0, committed: 200 })).toBe(0);
  });
});

describe("budgetTotals", () => {
  it("sums the lines and the room left", () => {
    expect(
      budgetTotals([
        { planned: 14000, committed: 14000 },
        { planned: 4500, committed: 0 },
      ]),
    ).toEqual({ planned: 18500, committed: 14000, room: 4500, pct: 76 });
  });

  it("reports going over the plan as negative room", () => {
    expect(budgetTotals([{ planned: 1000, committed: 1200 }]).room).toBe(-200);
  });

  it("is zero for an empty list", () => {
    expect(budgetTotals([])).toEqual({ planned: 0, committed: 0, room: 0, pct: 0 });
  });
});

describe("sample budget lines", () => {
  const sample = getSample(getDictionary("en"));

  it("total the sample couple's budget, so the headline matches the lines", () => {
    expect(budgetTotals(sample.budget).planned).toBe(sample.couple.budgetTotal);
  });

  it("point only at vendors that exist, and count as committed only when booked", () => {
    const ids = new Set(sample.vendors.map((v) => v.id));
    for (const line of sample.budget) {
      if (line.vendorId) expect(ids.has(line.vendorId)).toBe(true);
      if (line.status !== "booked") expect(line.committed).toBe(0);
    }
    expect(sample.budget.some((l) => !l.vendorId)).toBe(true);
  });
});
