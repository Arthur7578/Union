import { expect, test } from "./support/organiser";

// You › Team (Plan together, /plan/team), in design system v2. With several
// co-organisers it must be clear which row is you: your row comes first, by
// your own name, with a "You" tag that is never cut off. A co-organiser sees
// the owner by the owner's account name (get_wedding_owner), not the
// wedding's partner_one. Every row shows the person's email under the name,
// unless the name already is the email. A couple-* spec: runs on a phone and on desktop.

const row = (page: import("@playwright/test").Page, i: number) =>
  page.getByRole("list", { name: "Plan together" }).getByRole("listitem").nth(i);

test("as the owner, lists you first and tags your row", async ({ page, supabase }) => {
  supabase.rpcResults.list_collaborators = [
    {
      id: "c-1",
      wedding_id: "wedding-1",
      email: "sam@example.com",
      user_id: "user-sam",
      status: "active",
      invited_at: "2026-01-01T00:00:00Z",
      joined_at: "2026-01-02T00:00:00Z",
      profile_full_name: "Sam Rivera",
    },
  ];
  await page.goto("/plan/team");

  await expect(page.getByRole("heading", { level: 1, name: "Plan together" })).toBeVisible();
  await expect(page.getByText("Your team · 2")).toBeVisible();
  await expect(page.locator("main")).toHaveClass(/\bds\b/);

  await expect(row(page, 0)).toContainText("Maya");
  await expect(row(page, 0)).toContainText("Owner · full access");
  await expect(row(page, 0).getByText("You", { exact: true })).toBeVisible();
  await expect(row(page, 1)).toContainText("Sam Rivera");
  await expect(row(page, 0).getByText("maya@example.com", { exact: true })).toBeVisible();
  await expect(row(page, 1).getByText("sam@example.com", { exact: true })).toBeVisible();
  await expect(row(page, 1).getByText("You", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove: Sam Rivera" })).toBeVisible();
  // The owner reads their own name from their profile: no need to ask.
  expect(supabase.rpcCalls).not.toContain("get_wedding_owner");
});

test("as a co-organiser, puts your row first by your name and names the owner", async ({ page, supabase }) => {
  supabase.tables.weddings[0].owner_id = "user-alex";
  supabase.rpcResults.get_wedding_owner = [{ full_name: "Alex Martin", email: "alex@example.com" }];
  // Signed in as maya@example.com (user-organiser), invited after Sam, with a
  // long address on the list: the page must still show which row is hers.
  supabase.rpcResults.list_collaborators = [
    {
      id: "c-1",
      wedding_id: "wedding-1",
      email: "sam@example.com",
      user_id: "user-sam",
      status: "active",
      invited_at: "2026-01-01T00:00:00Z",
      joined_at: "2026-01-02T00:00:00Z",
      profile_full_name: null,
    },
    {
      id: "c-2",
      wedding_id: "wedding-1",
      email: "maya.with.a.very.long.address@example.com",
      user_id: "user-organiser",
      status: "active",
      invited_at: "2026-01-03T00:00:00Z",
      joined_at: "2026-01-04T00:00:00Z",
      profile_full_name: null,
    },
  ];
  await page.goto("/plan/team");

  await expect(page.getByText("Your team · 3")).toBeVisible();
  await expect(row(page, 0)).toContainText("Maya");
  await expect(row(page, 0)).toContainText("Co-organiser · Joined");
  await expect(row(page, 0)).toHaveAttribute("aria-current", "true");
  const you = row(page, 0).getByText("You", { exact: true });
  await expect(you).toBeVisible();
  // The tag sits inside the row, not cut off or pushed to another line.
  const [tag, item] = await Promise.all([you.boundingBox(), row(page, 0).boundingBox()]);
  expect(tag!.x + tag!.width).toBeLessThanOrEqual(item!.x + item!.width);

  await expect(row(page, 1)).toContainText("Alex Martin");
  await expect(row(page, 1).getByText("alex@example.com", { exact: true })).toBeVisible();
  await expect(row(page, 1)).toContainText("Owner · full access");
  // No name given: the email is the name, and it is not repeated under it.
  await expect(row(page, 2).getByText("sam@example.com", { exact: true })).toHaveCount(1);
  // Your own address shows under your name too, cut with an ellipsis if long.
  await expect(row(page, 0).getByText("maya.with.a.very.long.address@example.com", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Plan together" }).getByText("You", { exact: true })).toHaveCount(1);

  // Anyone on the team invites; only the owner removes people who joined.
  await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Invite someone to help" })).toBeVisible();
});

test("as a co-organiser, cancels an invitation someone else sent, and removes nobody who joined", async ({ page, supabase }) => {
  supabase.tables.weddings[0].owner_id = "user-alex";
  const member = (id: string, email: string, user_id: string | null) => ({
    id, wedding_id: "wedding-1", email, user_id, status: user_id ? "active" : "pending",
    invited_at: "2026-01-01T00:00:00Z", joined_at: user_id ? "2026-01-02T00:00:00Z" : null, profile_full_name: null,
  });
  supabase.tables.wedding_collaborators = [
    member("c-me", "maya@example.com", "user-organiser"),
    member("c-sam", "sam@example.com", "user-sam"),
    member("c-typo", "typo@example.com", null),
  ];
  supabase.rpcHandlers.list_collaborators = () => supabase.tables.wedding_collaborators;
  await page.goto("/plan/team");

  await expect(page.getByText("Your team · 4")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel invite: typo@example.com" }).click();
  await expect(page.getByText("Your team · 3")).toBeVisible();
  await expect.poll(() => supabase.tables.wedding_collaborators.map((c) => c.id)).toEqual(["c-me", "c-sam"]);
});

test("as a co-organiser, falls back to the wedding's first name when the owner has none", async ({ page, supabase }) => {
  supabase.tables.weddings[0].owner_id = "user-alex";
  supabase.tables.weddings[0].partner_one = "Daniel";
  supabase.rpcResults.list_collaborators = [
    {
      id: "c-2",
      wedding_id: "wedding-1",
      email: "maya@example.com",
      user_id: "user-organiser",
      status: "active",
      invited_at: "2026-01-03T00:00:00Z",
      joined_at: "2026-01-04T00:00:00Z",
      profile_full_name: null,
    },
  ];
  await page.goto("/plan/team");

  await expect(row(page, 1)).toContainText("Daniel");
  await expect(row(page, 1)).toContainText("Owner · full access");
});

test("goes back to You", async ({ page }) => {
  await page.goto("/plan/team");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/account$/);
});
