import { describe, expect, it } from "vitest";
import { afterChoice, afterSignIn, chooseThenPreview, consentPath, leaveTo, signInThenConsent } from "./returnTo";

describe("after signing in", () => {
  it("goes back to the assistant's request, else to the weddings", () => {
    expect(afterSignIn(new URL(signInThenConsent("a b&c"), "https://u.example").search)).toBe(consentPath("a b&c"));
    expect(afterSignIn("")).toBe("/choose-wedding");
  });

  it("never leaves for an address given in the link", () => {
    expect(afterSignIn("?next=https://evil.example")).toBe("/choose-wedding");
    expect(afterSignIn("?authorization_id=https://evil.example")).toBe("/oauth/consent?authorization_id=https%3A%2F%2Fevil.example");
  });
});

describe("leaving for an assistant", () => {
  it("follows a site or an app, and nothing that would run here", () => {
    expect(leaveTo("https://claude.ai/callback?code=1")).toBe("https://claude.ai/callback?code=1");
    expect(leaveTo("cursor://callback?code=1")).toBe("cursor://callback?code=1");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "/relative", ""]) expect(leaveTo(bad)).toBeNull();
  });
});

describe("after choosing a wedding", () => {
  const back = (search: string) => afterChoice(new URL(chooseThenPreview(search), "https://u.example").search);

  it("goes to Today, or back to the preview that asked", () => {
    expect(afterChoice("")).toBe("/today");
    expect(back("")).toBe("/guest/preview");
    expect(back("?template=provence&from=%2Fguests%2Finvitation")).toBe("/guest/preview?template=provence&from=%2Fguests%2Finvitation");
  });

  it("never leads anywhere else", () => {
    expect(afterChoice("?preview=//evil.example")).toMatch(/^\/guest\/preview\?/);
    expect(afterChoice("?next=https://evil.example")).toBe("/today");
  });
});
