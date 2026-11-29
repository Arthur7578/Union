import { describe, expect, it } from "vitest";
import { reminderMode } from "@/lib/reminders";

describe("reminderMode", () => {
  // Union has no email sender yet (issue #115): every wedding nudges through
  // the couple's own mail app, and Union never records a nudge on its own.
  it("is manual for every wedding until an email sender exists", () => {
    expect(reminderMode({ id: "w1" })).toBe("manual");
    expect(reminderMode({ id: "w2" })).toBe("manual");
  });
});
