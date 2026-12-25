import { seedBudget } from "./support/budget";
import { expect, test } from "./support/organiser";
import { day, task } from "./support/tasks";

// Plan › Today restructured (docs/product/organiser-ia.md, step 4): header,
// Needs you, Union is working on, one activity feed, and a
// line at a glance, in design system v2. Sample content stays marked Sample.
// A couple-* spec: runs on a phone and on desktop.

const region = (page: import("@playwright/test").Page, name: string) => page.getByRole("region", { name });

test("leads with the greeting, the countdown and the venue, without the team", async ({ page, supabase }) => {
  supabase.rpcResults.list_collaborators = [
    { id: "c-1", wedding_id: "wedding-1", email: "sam@example.com", status: "active", profile_full_name: "Sam Rivera" },
  ];
  await page.goto("/today");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning, Maya.");
  await expect(page.getByText(/^\d+ days to go · Wildflower Barn · .*2027$/)).toBeVisible();
  // The team lives under the You tab, not in Today's header.
  await expect(page.locator("main header").getByRole("link")).toHaveCount(0);
  await expect(page.locator('main a[href="/plan/team"]')).toHaveCount(0);
  expect(supabase.rpcCalls).not.toContain("list_collaborators");
});

test("orders the page: decisions, Union at work, activity, then the line at a glance", async ({ page, supabase }) => {
  supabase.tables.tasks = [task("t-1", "Book the DJ", { due_on: day(0) })];
  await page.goto("/today");

  await expect(page.locator("main h2")).toHaveText([
    "Needs you today",
    /^Union is working on/,
    "Activity",
    "At a glance",
  ]);
  // The couple's own tasks first, then what comes from their guests. No sample there.
  const needs = region(page, "Needs you today");
  await expect(needs.getByRole("list")).toHaveCount(2);
  await expect(needs.getByRole("list").first()).toHaveAccessibleName("Your tasks");
  await expect(needs.getByRole("list").last()).toHaveAccessibleName("About your guests");
  await expect(needs.getByText("Sample")).toHaveCount(0);
  // Union's work is a sample too, and the sentence counts its items.
  const union = region(page, "Union is working on Sample");
  await expect(union.getByText("Union is handling three things for you right now.", { exact: true })).toBeVisible();
  await expect(union.getByRole("listitem")).toHaveCount(3);
  // The sample conversation with a vendor stays in reach.
  await expect(union.getByRole("link", { name: "See a sample conversation with a vendor" })).toHaveAttribute("href", "/vendors/the-wild-stem");
});

test("keeps one filled button among the decisions: the first guest item's", async ({ page }) => {
  await page.goto("/today");
  const needs = region(page, "Needs you today");
  const firstGuestAction = needs.getByRole("list", { name: "About your guests" }).locator(".ds-task-actions").first().locator("a, button").first();
  await expect(firstGuestAction).toBeVisible();
  const filledButtons = () =>
    needs
      .locator(".ds-task-actions")
      .locator("a, button")
      .evaluateAll((els) =>
        els.filter((el) => el.classList.contains("ds-btn") && !el.classList.contains("is-ghost")).map((el) => el.textContent),
      );
  // Polled: one snapshot can land on a re-render; the settled page has exactly one.
  await expect.poll(filledButtons).toEqual([await firstGuestAction.textContent()]);
});

test("sums the line at a glance, each figure opening its tab", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  await page.goto("/today");
  const glance = region(page, "At a glance");
  // Two of the fixture's guests have said yes.
  await expect(glance.getByRole("link", { name: "2 guests confirmed" })).toHaveAttribute("href", "/guests");
  // Committed = what is signed: 100 chairs at €2.35, plus €90 delivery.
  await expect(glance.getByRole("link", { name: "€325 committed", exact: true })).toHaveAttribute("href", "/plan/budget");
  await expect(glance.getByRole("link", { name: /^\d+ days to go$/ })).toHaveAttribute("href", "/plan");
});

test("folds the sample 'just closed' item into the one feed, still marked Sample", async ({ page }) => {
  await page.goto("/today");
  const feed = region(page, "Activity");
  await expect(feed.getByRole("listitem")).toHaveText([/Venue deposit paid — it's yours.*Sample/]);
  await expect(page.getByText("Just closed")).toHaveCount(0);
  // The list holds only its entries: the rail is drawn by the list itself (QA #145, Q5).
  const children = await feed.getByRole("list").evaluate((ol) => Array.from(ol.children).map((c) => c.tagName));
  expect(children).toEqual(["LI"]);
});

test("says the feed could not load instead of 'Nothing yet', and tries again", async ({ page }) => {
  let fail = true;
  await page.route("**/rest/v1/activity_log*", (route) =>
    fail ? route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"boom"}' }) : route.fallback(),
  );
  await page.goto("/today");
  const feed = region(page, "Activity");
  await expect(feed.getByRole("alert")).toHaveText(/Couldn't load the activity\./);
  await expect(feed.getByText(/^Nothing yet/)).toHaveCount(0);

  fail = false;
  await feed.getByRole("button", { name: "Try again" }).click();
  await expect(feed.getByText(/^Nothing yet/)).toBeVisible();
  await expect(feed.getByRole("alert")).toHaveCount(0);
});

test("puts Needs you and Activity side by side only when there is room", async ({ page }) => {
  await page.goto("/today");
  const needs = await region(page, "Needs you today").boundingBox();
  const feed = await region(page, "Activity").boundingBox();
  const width = page.viewportSize()!.width;
  if (width >= 1200) {
    expect(feed!.x).toBeGreaterThan(needs!.x + needs!.width);
    expect(Math.abs(feed!.y - needs!.y)).toBeLessThan(4);
  } else {
    expect(feed!.y).toBeGreaterThan(needs!.y + needs!.height);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
