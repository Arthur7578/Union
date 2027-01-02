import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { ACTIVE_WEDDING_KEY, ACTIVE_WEDDING_USER_KEY } from "../lib/weddingSelection";
import { en } from "../lib/i18n/dictionaries/en";
import { fr } from "../lib/i18n/dictionaries/fr";
import { need, prodEnv } from "./support/env";

/**
 * The organiser's pages in production, signed in as PROD_CHECK_EMAIL.
 *
 * Signing in through the form needs the Turnstile captcha, which a bot cannot
 * pass. Instead the secret key asks Supabase for a one-time sign-in code
 * (admin generateLink: no email is sent), and the publishable key confirms it
 * (`/auth/v1/verify`, which has no captcha). The session then goes into the
 * browser exactly where the app keeps it, as `signInAsOwner` does in CI. The
 * secret key stays in this Node process and never reaches the page.
 *
 * The account can see several weddings (its own, others it co-organises),
 * and then the app asks which one to open. The checks open the wedding the
 * account owns, stored where the app keeps that choice (sessionStorage).
 *
 * Read-only: each page is opened and looked at, nothing is saved.
 */

const env = prodEnv();
let session: Session;
let weddingId: string;

/** The one wedding the signed-in account owns, read with its own rights. */
async function ownedWedding(s: Session): Promise<string> {
  const db = createClient(env.supabaseUrl, need("PROD_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${s.access_token}` } },
  });
  const { data, error } = await db.from("weddings").select("id").eq("owner_id", s.user.id);
  if (error) throw new Error(`Reading the account's weddings: ${error.message}`);
  if (data.length !== 1) {
    throw new Error(`PROD_CHECK_EMAIL owns ${data.length} weddings; the organiser checks need exactly one.`);
  }
  return data[0].id as string;
}

test.beforeAll(async () => {
  const admin = createClient(env.supabaseUrl, need("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(env.supabaseUrl, need("PROD_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = need("PROD_CHECK_EMAIL");

  // Supabase can hand back a code it already issued; one fresh attempt covers it.
  for (let attempt = 1; ; attempt++) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (link.error) throw new Error(`generateLink: ${link.error.message}`);
    const verified = await anon.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "email" });
    if (verified.data.session) {
      session = verified.data.session;
      weddingId = await ownedWedding(session);
      return;
    }
    if (attempt >= 2) throw new Error(`verifyOtp: ${verified.error?.message ?? "no session"}`);
    await new Promise((r) => setTimeout(r, 61_000));
  }
});

test.afterAll(async () => {
  // Close the session the checks opened, so they don't pile up.
  if (!session) return;
  const anon = createClient(env.supabaseUrl, need("PROD_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await anon.auth.setSession(session);
  await anon.auth.signOut({ scope: "local" });
});

/** What the app says while it waits, in both languages. */
const WAITING = [en, fr].flatMap((t) => [t.common.loading, t.common.oneMoment, t.today.openingUnion, t.weddingPicker.loading]);

/** The page came to something: a screen that waits for ever answers no error,
 *  keeps its address, and shows nothing. */
async function expectArrived(page: Page) {
  for (const words of WAITING) await expect(page.getByText(words, { exact: true })).toHaveCount(0, { timeout: 15_000 });
}

/** `choose: false` opens the tab as a link does: signed in, no wedding chosen yet. */
async function signIn(page: Page, { choose = true } = {}) {
  const storageKey = `sb-${env.projectRef}-auth-token`;
  await page.addInitScript(
    ({ key, value, weddingKey, weddingUserKey, wedding, user, choose }) => {
      window.localStorage.setItem(key, value);
      if (!choose) return;
      window.sessionStorage.setItem(weddingKey, wedding);
      window.sessionStorage.setItem(weddingUserKey, user);
    },
    {
      key: storageKey,
      value: JSON.stringify(session),
      weddingKey: ACTIVE_WEDDING_KEY,
      weddingUserKey: ACTIVE_WEDDING_USER_KEY,
      wedding: weddingId,
      user: session.user.id,
      choose,
    },
  );
}

/** Every Supabase answer of 400 or more while a page loads. */
function watchSupabase(page: Page) {
  const failures: string[] = [];
  page.on("response", (res) => {
    if (res.url().startsWith(env.supabaseUrl) && res.status() >= 400) {
      failures.push(`${res.request().method()} ${new URL(res.url()).pathname} → ${res.status()}`);
    }
  });
  return failures;
}

/** Each page, and where it must stay: its own path unless it redirects on purpose. */
const pages: Array<{ path: string; landsOn?: RegExp }> = [
  { path: "/today" },
  { path: "/guests" },
  { path: "/guests/invitation" },
  { path: "/guests/hosting" },
  // The old list address: it forwards to Guests › List.
  { path: "/guests/list", landsOn: /\/guests$/ },
  { path: "/guests/groups" },
  { path: "/guests/seating" },
  { path: "/guests/ceremony" },
  { path: "/guests/forms" },
  // An old address kept for bookmarks: it forwards to the RSVP form's editor.
  { path: "/guests/rsvp-form", landsOn: /\/guests\/forms(\/[\w-]+)?(\?.*)?$/ },
  { path: "/guests/page-content" },
  { path: "/guests/faire-part" },
  { path: "/guests/group-link" },
  { path: "/guests/modules" },
  // "See as a guest": the couple's own page as a first visit; writes nothing.
  { path: "/guest/preview" },
  // The plus-one and children defaults moved into the RSVP form: forwards there.
  { path: "/guests/permissions", landsOn: /\/guests\/forms(\/[\w-]+)?(\?.*)?$/ },
  { path: "/guests/guest-view" },
  { path: "/guests/stays" },
  { path: "/guests/catering" },
  { path: "/guests/import" },
  { path: "/guests/duplicates" },
  { path: "/plan" },
  { path: "/plan/budget" },
  { path: "/plan/budget/payments" },
  { path: "/plan/team" },
  { path: "/plan/weekend" },
  { path: "/vendors" },
  { path: "/vendors/compare" },
  { path: "/union" },
  { path: "/union/photographer" },
  { path: "/union/photographer/active" },
  // Old addresses of the photographer search: they forward to the Union tab.
  { path: "/vendors/search", landsOn: /\/union\/photographer(\?.*)?$/ },
  { path: "/vendors/search/active", landsOn: /\/union\/photographer\/active(\?.*)?$/ },
  { path: "/account" },
  { path: "/account/assistants" },
  { path: "/account/wedding" },
  { path: "/account/union" },
  { path: "/account/union/notifications" },
  // Old addresses kept for bookmarks: they forward to Account › Union.
  { path: "/account/settings", landsOn: /\/account\/union(\?.*)?$/ },
  { path: "/account/settings/notifications", landsOn: /\/account\/union\/notifications(\?.*)?$/ },
];

for (const { path, landsOn } of pages) {
  test(`an organiser opens ${path}`, async ({ page }) => {
    await signIn(page);
    const failures = watchSupabase(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    // Still on the page: not sent back to sign in or to set up a wedding.
    await expect(page).toHaveURL(landsOn ?? new RegExp(`${path.replace(/\//g, "\\/")}(\\?.*)?$`));
    await expect(page.getByText(/permission denied|Something went wrong/i)).toHaveCount(0);
    await expectArrived(page);
    expect(failures, "Supabase requests that failed").toEqual([]);
  });
}

// Each tab chooses its own wedding: these addresses, opened from a message or
// a bookmark, must lead to the page or to that choice, never wait for one.
for (const path of ["/today", "/guest/preview"]) {
  test(`${path} opened in a new tab leads somewhere, with no wedding chosen yet`, async ({ page }) => {
    await signIn(page, { choose: false });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(new RegExp(`(${path}|/choose-wedding(\\?.*)?)$`));
    await expectArrived(page);
  });
}
