import { describe, expect, it } from "vitest";
import {
  groupBySteps, isStep, isTimelineView, minutesBetween, momentEnd, momentVisibility, momentsInView, timeChanged, timelineDays, type MomentVisibility,
} from "@union/shared";

const at = (day: string, visibility: MomentVisibility) => ({ day, visibility });

describe("who sees a moment", () => {
  it("reads the two known values, and a row from before the column as the guests'", () => {
    expect(momentVisibility("guests")).toBe("guests");
    expect(momentVisibility("organisers")).toBe("organisers");
    expect(momentVisibility(undefined)).toBe("guests");
  });
  it("keeps a value it does not know from guests", () => {
    expect(momentVisibility("vendors")).toBe("organisers");
  });
  it("shows each view its moments", () => {
    const all = [at("2027-06-10", "organisers"), at("2027-06-12", "guests")];
    expect(momentsInView(all, "all")).toEqual(all);
    expect(momentsInView(all, "organisers")).toEqual([all[0]]);
    expect(momentsInView(all, "guests")).toEqual([all[1]]);
    expect(isTimelineView("guests")).toBe(true);
    expect(isTimelineView("vendors")).toBe(false);
    expect(isTimelineView(null)).toBe(false);
  });
});

describe("the wedding's dates", () => {
  it("come from the moments guests see only", () => {
    expect(
      timelineDays([at("2027-06-08", "organisers"), at("2027-06-11", "guests"), at("2027-06-13", "guests"), at("2027-06-15", "organisers")]),
    ).toEqual({ first_day: "2027-06-11", last_day: "2027-06-13" });
  });
  it("are unknown while guests see nothing", () => {
    expect(timelineDays([at("2027-06-08", "organisers")])).toEqual({ first_day: null, last_day: null });
  });
});

describe("how long a moment lasts", () => {
  it("ends the same day, or the next past midnight", () => {
    expect(momentEnd("08:00", 90)).toEqual({ time: "09:30", nextDay: false });
    expect(momentEnd("22:00", 120)).toEqual({ time: "00:00", nextDay: true });
    expect(momentEnd("22:00", 360)).toEqual({ time: "04:00", nextDay: true });
  });
  it("has no end without an exact start or a duration", () => {
    expect(momentEnd("", 90)).toBeNull();
    expect(momentEnd("08:00", null)).toBeNull();
    expect(momentEnd("25:00", 60)).toBeNull();
  });
  it("counts the minutes between two hours, over midnight if need be", () => {
    expect(minutesBetween("08:00", "09:30")).toBe(90);
    expect(minutesBetween("22:00", "04:00")).toBe(360);
    expect(minutesBetween("16:00", "16:00")).toBe(1440);
    expect(minutesBetween("", "09:30")).toBeNull();
    expect(minutesBetween("08:00", "")).toBeNull();
  });
});

describe("big steps", () => {
  const m = (id: string, visibility: MomentVisibility, is_step: boolean | null = null) => ({ id, visibility, is_step });
  const link = (moment_id: string, step_id: string) => ({ moment_id, step_id, to_review: false });

  it("are what guests see, unless the couple says otherwise", () => {
    expect(isStep(m("a", "guests"))).toBe(true);
    expect(isStep(m("a", "organisers"))).toBe(false);
    expect(isStep(m("a", "guests", false))).toBe(false);
    expect(isStep(m("a", "organisers", true))).toBe(true);
  });

  it("hold their actions in order, an action under each step it serves, and the rest apart", () => {
    const [caterer, cocktail, gate, dinner] = [m("caterer", "organisers"), m("cocktail", "guests"), m("gate", "organisers"), m("dinner", "guests")];
    const read = groupBySteps([caterer, cocktail, gate, dinner], [link("caterer", "dinner"), link("caterer", "cocktail"), link("gate", "unknown")]);
    expect(read.steps).toEqual([{ step: cocktail, actions: [caterer] }, { step: dinner, actions: [caterer] }]);
    expect(read.loose).toEqual([gate]);
  });

  it("have moved when their day, hour or end changes, not when they get a first end", () => {
    const was = { day: "2027-06-12", starts_at: "16:30", day_part: null, duration_minutes: null };
    expect(timeChanged(was, { ...was })).toBe(false);
    expect(timeChanged(was, { ...was, duration_minutes: 45 })).toBe(false);
    expect(timeChanged({ ...was, duration_minutes: 45 }, { ...was, duration_minutes: 60 })).toBe(true);
    expect(timeChanged(was, { ...was, starts_at: "15:00" })).toBe(true);
    expect(timeChanged(was, { ...was, day: "2027-06-13" })).toBe(true);
    expect(timeChanged(was, { ...was, starts_at: "", day_part: "evening" })).toBe(true);
  });
});
