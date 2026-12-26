// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { markRsvpHandoff, takeRsvpHandoff } from "./rsvpHandoff";

describe("the way from the invitation to the RSVP", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("is taken once, for that guest only", () => {
    markRsvpHandoff("a");
    expect(takeRsvpHandoff("b")).toBe(false);
    expect(takeRsvpHandoff("a")).toBe(true);
    expect(takeRsvpHandoff("a")).toBe(false);
  });

  it.each(["attending", "maybe", "declined"] as const)("carries the answer already given: %s", (answer) => {
    markRsvpHandoff("a", answer);
    expect(takeRsvpHandoff("a")).toBe(answer);
    expect(takeRsvpHandoff("a")).toBe(false);
  });

  it("ignores and clears anything else found there", () => {
    window.sessionStorage.setItem("union.rsvpHandoff.a", "whatever");
    expect(takeRsvpHandoff("a")).toBe(false);
    expect(window.sessionStorage.length).toBe(0);
  });
});
