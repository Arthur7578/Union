import { describe, expect, it } from "vitest";
import { activeNavKey } from "./nav";

describe("activeNavKey", () => {
  it("puts today, what's coming and the weekend under Plan", () => {
    expect(activeNavKey("/today")).toBe("plan");
    expect(activeNavKey("/plan")).toBe("plan");
    expect(activeNavKey("/plan/weekend")).toBe("plan");
  });

  it("puts the budget and the vendors behind it under Budget", () => {
    expect(activeNavKey("/plan/budget")).toBe("budget");
    expect(activeNavKey("/vendors")).toBe("budget");
    expect(activeNavKey("/vendors/abc-123")).toBe("budget");
    expect(activeNavKey("/vendors/abc-123/conversation")).toBe("budget");
    expect(activeNavKey("/plan/budget/payments")).toBe("budget");
  });

  it("puts the request hub and its requests under Union", () => {
    expect(activeNavKey("/union")).toBe("union");
    expect(activeNavKey("/union/photographer")).toBe("union");
    expect(activeNavKey("/union/photographer/active")).toBe("union");
    expect(activeNavKey("/unionx")).toBeNull();
  });

  it("puts the account, the wedding and the team under You", () => {
    expect(activeNavKey("/account")).toBe("you");
    expect(activeNavKey("/account/union/notifications")).toBe("you");
    expect(activeNavKey("/plan/team")).toBe("you");
  });

  it("matches Guests and its sub-routes", () => {
    expect(activeNavKey("/guests")).toBe("guests");
    expect(activeNavKey("/guests/seating")).toBe("guests");
  });

  it("leaves every tab inactive off the app and on look-alike paths", () => {
    expect(activeNavKey("/")).toBeNull();
    expect(activeNavKey("/sign-in")).toBeNull();
    expect(activeNavKey("/planning")).toBeNull();
    expect(activeNavKey("/accounts")).toBeNull();
  });
});
