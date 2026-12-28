import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { afterSignIn, consentPath, leaveTo, signInThenConsent, stepThen, wantedPage } from "./returnTo";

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

describe("the page a link led to", () => {
  const via = (page: string) => new URL(stepThen("/sign-in", page), "https://u.example").search;

  it("goes through signing in, then through the choice of a wedding", () => {
    const page = "/plan/weekend?view=guests&day=2027-06-19#top";
    expect(afterSignIn(via(page))).toBe(stepThen("/choose-wedding", page));
    expect(wantedPage(via(page))).toBe(page);
  });

  it("is Today when none was asked for, which needs no saying", () => {
    expect(wantedPage("")).toBe("/today");
    expect(stepThen("/choose-wedding", "/today")).toBe("/choose-wedding");
  });

  it("is only ever an organiser's page of Union", () => {
    for (const next of [
      "https://evil.example/plan", "//evil.example/plan", "/\\evil.example/plan", "/plan/..//evil.example",
      "/\t/evil.example", "//", "javascript:alert(1)", "plan", "/planning", "/sign-in", "/guest/abc", "/plan/../api/mcp",
    ]) {
      expect(wantedPage(`?next=${encodeURIComponent(next)}`), next).toBe("/today");
    }
  });

  it("can be any of the organiser's pages", () => {
    const folders = readdirSync(path.join(__dirname, "../app/(app)"), { withFileTypes: true }).filter((f) => f.isDirectory());
    expect(folders.length).toBeGreaterThan(0);
    for (const { name } of folders) expect(wantedPage(`?next=/${name}`)).toBe(`/${name}`);
  });
});

describe("leaving for an assistant", () => {
  it("follows a site or an app, and nothing that would run here", () => {
    expect(leaveTo("https://claude.ai/callback?code=1")).toBe("https://claude.ai/callback?code=1");
    expect(leaveTo("cursor://callback?code=1")).toBe("cursor://callback?code=1");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "/relative", ""]) expect(leaveTo(bad)).toBeNull();
  });
});
