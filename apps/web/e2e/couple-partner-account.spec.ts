import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import type { FakeSupabase, Row } from "./support/fakeSupabase";

// Which account is the partner's (You › Your wedding, and Plan together). The
// owner may invite them early, late or never, among other co-organisers; anyone
// on the team may invite or link them. Who may link whom is tested in supabase/tests/database/partner_account.test.sql.
// A couple-* spec: runs on a phone and on desktop.

const weddingRow = (supabase: FakeSupabase) => supabase.tables.weddings[0];
const card = (page: Page, i: number) => page.getByRole("region", { name: "The couple" }).locator(":scope > ul > li").nth(i);

const collaborator = (id: string, email: string, extra: Row = {}): Row => ({
  id, wedding_id: "wedding-1", email, user_id: `user-${id}`, status: "active",
  invited_at: "2026-01-01T00:00:00Z", joined_at: "2026-01-02T00:00:00Z", profile_full_name: null, ...extra,
});
const pending = { status: "pending", user_id: null, joined_at: null };

function team(supabase: FakeSupabase, ...rows: Row[]) {
  supabase.tables.wedding_collaborators = rows;
  supabase.rpcHandlers.list_collaborators = () => supabase.tables.wedding_collaborators;
}

/** Stands in for /api/invite-collaborator, which needs Supabase's secret key. */
async function inviteRoute(page: Page, supabase: FakeSupabase) {
  const sent: string[] = [];
  await page.route("**/api/invite-collaborator", async (route) => {
    const { email } = route.request().postDataJSON() as { email: string };
    sent.push(email);
    const row = collaborator("c-new", email, pending);
    supabase.tables.wedding_collaborators.push(row);
    await route.fulfill({ json: { collaborator: row, delivered: true, kind: "invited" } });
  });
  return sent;
}

test("invites the partner from their card, who then shows as invited", async ({ page, supabase }) => {
  team(supabase);
  const sent = await inviteRoute(page, supabase);
  await page.goto("/account/wedding");
  await expect(card(page, 1)).toContainText("Partner");
  await expect(card(page, 1)).not.toContainText("@");

  await page.getByRole("button", { name: "Invite Daniel" }).click();
  await page.getByLabel("Daniel's email address").fill("not an email");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(card(page, 1).getByRole("alert")).toHaveText("Enter a valid email address.");
  await page.getByLabel("Daniel's email address").fill("Daniel@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();

  await expect(card(page, 1)).toContainText("Partner · invitation sent");
  await expect(card(page, 1).getByRole("status")).toHaveText("Invitation emailed to daniel@example.com.");
  expect(sent).toEqual(["daniel@example.com"]);
  expect(weddingRow(supabase).partner_collaborator_id).toBe("c-new");
});

test("picks the partner among co-organisers already there, and can undo it", async ({ page, supabase }) => {
  team(supabase, collaborator("c-planner", "planner@example.com"), collaborator("c-dan", "daniel@example.com"));
  const sent = await inviteRoute(page, supabase);
  await page.goto("/account/wedding");
  // Union does not guess.
  await expect(card(page, 1)).not.toContainText("@");

  await page.getByRole("button", { name: "Link Daniel's account" }).click();
  await page.getByRole("button", { name: "Choose daniel@example.com" }).click();
  await expect(card(page, 1)).toContainText("Partner · plans with you");
  await expect(card(page, 1)).toContainText("daniel@example.com");
  expect(weddingRow(supabase).partner_collaborator_id).toBe("c-dan");

  await page.getByRole("button", { name: "This isn't Daniel's account" }).click();
  await expect(card(page, 1).getByRole("status")).toContainText("still on the team");
  await expect(card(page, 1)).not.toContainText("daniel@example.com");
  expect(weddingRow(supabase).partner_collaborator_id).toBeNull();

  // Typing the address of someone on the team links them, without a new email.
  await page.getByRole("button", { name: "Link Daniel's account" }).click();
  await page.getByLabel("Daniel's email address").fill("daniel@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(card(page, 1)).toContainText("Partner · plans with you");
  expect(sent).toEqual([]);
});

test("Plan together: says whether the person invited is the partner, and forgets it when they are removed", async ({ page, supabase }) => {
  team(supabase);
  await inviteRoute(page, supabase);
  await page.goto("/plan/team");
  const box = page.getByRole("checkbox", { name: "This is Daniel, my partner" });
  await expect(box).not.toBeChecked();

  await box.check();
  await page.getByRole("textbox", { name: "Email address…" }).fill("daniel@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  const row = page.getByRole("list", { name: "Plan together" }).getByRole("listitem").nth(1);
  await expect(row).toContainText("Daniel");
  await expect(row).toContainText("Partner · Invited");
  await expect(box).toHaveCount(0);
  expect(weddingRow(supabase).partner_collaborator_id).toBe("c-new");

  await page.getByRole("button", { name: "Cancel invite: Daniel" }).click();
  await expect(box).toBeVisible();
  await expect(box).not.toBeChecked();
});

test("the partner is greeted by their own name, and can undo the link", async ({ page, supabase }) => {
  // Signed in as user-organiser, who here is Daniel; Maya owns the wedding.
  supabase.tables.profiles[0].full_name = null;
  weddingRow(supabase).owner_id = "user-maya";
  weddingRow(supabase).partner_collaborator_id = "c-dan";
  supabase.rpcResults.get_wedding_owner = [{ full_name: null, email: "maya@example.com" }];
  team(supabase, collaborator("c-dan", "daniel@example.com", { user_id: "user-organiser" }));

  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning, Daniel.");
  await expect(page.getByRole("link", { name: "Add your name" })).toHaveCount(0);
  await page.goto("/account/wedding");
  await expect(card(page, 1)).toContainText("Partner · you");
  await expect(page.getByRole("button", { name: "Swap the order" })).toBeEnabled();
  await page.getByRole("button", { name: "This isn't Daniel's account" }).click();
  await expect(card(page, 1)).not.toContainText("daniel@example.com");
  expect(weddingRow(supabase).partner_collaborator_id).toBeNull();
});

test("a co-organiser, such as a planner, invites the partner or links them", async ({ page, supabase }) => {
  weddingRow(supabase).owner_id = "user-maya";
  supabase.rpcResults.get_wedding_owner = [{ full_name: null, email: "maya@example.com" }];
  team(supabase, collaborator("c-me", "planner@example.com", { user_id: "user-organiser" }), collaborator("c-dan", "dan@example.com"));
  const sent = await inviteRoute(page, supabase);

  await page.goto("/account/wedding");
  await page.getByRole("button", { name: "Link Daniel's account" }).click();
  await page.getByRole("button", { name: "Choose dan@example.com" }).click();
  await expect(card(page, 1)).toContainText("dan@example.com");
  // The address is already on the button just pressed: wait for the save itself.
  await expect.poll(() => weddingRow(supabase).partner_collaborator_id).toBe("c-dan");
  await page.getByRole("button", { name: "This isn't Daniel's account" }).click();

  await page.getByRole("button", { name: "Link Daniel's account" }).click();
  await page.getByLabel("Daniel's email address").fill("daniel@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(card(page, 1)).toContainText("Partner · invitation sent");
  expect(sent).toEqual(["daniel@example.com"]);
  expect(weddingRow(supabase).partner_collaborator_id).toBe("c-new");
});

test("another co-organiser is greeted by the name they set, never by one of the couple's", async ({ page, supabase }) => {
  supabase.tables.profiles[0].full_name = null;
  weddingRow(supabase).owner_id = "user-maya";
  weddingRow(supabase).partner_collaborator_id = "c-dan";
  team(supabase, collaborator("c-dan", "daniel@example.com"), collaborator("c-me", "planner@example.com", { user_id: "user-organiser" }));

  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning.");
  // Union says what is missing, and where to give it.
  await expect(page.getByRole("link", { name: "Add your name" })).toHaveAttribute("href", "/account/profile");
  await page.goto("/account");
  await page.getByRole("main").getByRole("link", { name: /Add your name/ }).click();
  await expect(page).toHaveURL(/\/account\/profile$/);
  // The same first name as one of the couple does not make them that person.
  await page.getByLabel("Your name", { exact: true }).fill("Maya");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  expect(supabase.tables.profiles[0].full_name).toBe("Maya");
  await expect(page.getByLabel("Your name", { exact: true })).toHaveValue("Maya");
  await expect(page.getByText("Your name is edited from Your wedding")).toHaveCount(0);
  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning, Maya.");
  await expect(page.getByRole("link", { name: "Add your name" })).toHaveCount(0);
});

test("the owner's name stays edited from Your wedding", async ({ page }) => {
  await page.goto("/account/profile");
  await expect(page.getByText("Your name is edited from Your wedding")).toBeVisible();
  await expect(page.getByLabel("Your name", { exact: true })).toHaveCount(0);
});
