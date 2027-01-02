import { describe, expect, it } from "vitest";
import { organiserGate } from "./organiserGate";

const open = { authLoading: false, signedIn: true, weddingLoading: false, invited: false, hasWedding: true, needsSelection: false };

describe("where an organiser's page leads before it can open", () => {
  it("opens once signed in with a wedding chosen", () => expect(organiserGate(open)).toBeNull());
  it("waits while the session or the weddings are read", () => {
    expect(organiserGate({ ...open, authLoading: true, signedIn: false })).toBeNull();
    expect(organiserGate({ ...open, weddingLoading: true, hasWedding: false })).toBeNull();
  });
  it("never stays there with nothing to show", () => {
    expect(organiserGate({ ...open, signedIn: false, weddingLoading: true })).toBe("/sign-in");
    expect(organiserGate({ ...open, invited: true, hasWedding: false })).toBe("/invitation");
    expect(organiserGate({ ...open, hasWedding: false, needsSelection: true })).toBe("/choose-wedding");
    expect(organiserGate({ ...open, hasWedding: false })).toBe("/onboarding");
  });
});
