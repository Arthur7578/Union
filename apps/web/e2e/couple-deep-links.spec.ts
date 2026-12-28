import type { Page } from "@playwright/test";
import { e2eEnv } from "./support/env";
import { expect, test } from "./support/organiser";
import type { FakeSupabase } from "./support/fakeSupabase";

// A link to a page of the app leads to that page, whatever it asks on the way:
// signing in, choosing a wedding.

function secondWedding(supabase: FakeSupabase) {
  supabase.tables.weddings.push({ ...supabase.tables.weddings[0], id: "wedding-2", partner_one: "Ines", partner_two: "Hugo" });
}

/** Signed out until {@link signsIn}: the fixture signs in on every page load. */
async function signedOut(page: Page) {
  const key = `sb-${new URL(e2eEnv().url).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript((k) => window.localStorage.removeItem(k), key);
}

async function signsIn(page: Page, supabase: FakeSupabase) {
  supabase.authHandlers["POST /otp"] = () => ({});
  supabase.authHandlers["POST /verify"] = () => session;
  const session = await page.evaluate(() => {
    const user = { id: "user-organiser", aud: "authenticated", role: "authenticated", email: "maya@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const part = (v: unknown) => btoa(JSON.stringify(v)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    const access_token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, role: "authenticated", exp })}.c2ln`;
    return { access_token, refresh_token: "refresh", token_type: "bearer", expires_in: 3600, expires_at: exp, user };
  });
  await page.getByLabel("Email address").fill("maya@example.com");
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("8-digit code").fill("12345678");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

for (const path of ["/plan", "/account/assistants", "/plan/weekend?view=guests"]) {
  test(`${path} opens once the wedding is chosen`, async ({ page, supabase, baseURL }) => {
    secondWedding(supabase);
    await page.goto(path);
    await expect(page).toHaveURL(/\/choose-wedding/);
    await page.getByRole("button", { name: /Ines & Hugo/ }).click();
    await expect(page).toHaveURL(`${baseURL}${path}`);
  });
}

test("a link opened signed out survives the sign-in and the choice of a wedding", async ({ page, supabase, baseURL }) => {
  secondWedding(supabase);
  await signedOut(page);
  await page.goto("/account/assistants");
  await expect(page).toHaveURL(/\/sign-in/);
  await signsIn(page, supabase);
  await page.getByRole("button", { name: /Ines & Hugo/ }).click();
  await expect(page).toHaveURL(`${baseURL}/account/assistants`);
});

test("choosing a wedding without a link, or with one to another site, opens Today", async ({ page, supabase, baseURL }) => {
  secondWedding(supabase);
  for (const query of ["", "?next=https://evil.example", "?next=//evil.example/plan"]) {
    await page.goto(`/choose-wedding${query}`);
    await page.getByRole("button", { name: /Ines & Hugo/ }).click();
    await expect(page).toHaveURL(`${baseURL}/today`);
  }
});

test("signing out on purpose does not keep the page for whoever signs in next", async ({ page, baseURL }) => {
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page).toHaveURL(`${baseURL}/sign-in`);
});
