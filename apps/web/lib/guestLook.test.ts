import { describe, expect, it } from "vitest";
import { GUEST_PAGE_TEMPLATES } from "@union/shared";
import { guestLookVars, opensOnInvitationCard } from "./guestLook";
import { GUEST_DA_VARS } from "./theme";

describe("guest looks", () => {
  it("only the classic look opens on the invitation card", () => {
    expect(GUEST_PAGE_TEMPLATES.filter(opensOnInvitationCard)).toEqual(["classic"]);
  });

  it("the carton dresses its flows in its own colours, the others in the stationery's", () => {
    expect(guestLookVars("classic")).toEqual(GUEST_DA_VARS);
    expect(guestLookVars("medallion")).toEqual(GUEST_DA_VARS);
    const carton = guestLookVars("carton");
    expect(carton["--da-paper"]).not.toBe(GUEST_DA_VARS["--da-paper"]);
    // Every colour a flow reads is still there.
    expect(Object.keys(carton)).toEqual(expect.arrayContaining(Object.keys(GUEST_DA_VARS)));
  });
});
