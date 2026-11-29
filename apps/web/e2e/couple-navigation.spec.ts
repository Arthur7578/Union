import { expect, test } from "./support/organiser";

// The organiser's navigation (docs/product/organiser-ia.md): the same five
// tabs on a phone (bottom bar) and on desktop (icon rail), the account reached
// from every tab, and how Union behaves set from Account › Union. A couple-*
// spec, so it runs at phone and desktop size.

const TOP_LEVEL = ["/today", "/vendors", "/vendors/search", "/guests", "/plan"];

test("shows the same five tabs on a phone and on desktop", async ({ page }) => {
  await page.goto("/today");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Today", "Vendors", "Union", "Guests", "Plan"]);
  await expect(nav.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");
});

test("reaches the account from every tab", async ({ page }) => {
  for (const path of TOP_LEVEL) {
    await page.goto(path);
    // One way in, whatever the size: the page header's avatar on a phone,
    // the rail's on desktop.
    const account = page.getByRole("link", { name: "You", exact: true });
    await expect(account).toHaveCount(1);
    await account.click();
    await expect(page).toHaveURL(/\/account$/);
  }
});

test("sets how much Union does on its own from Account › Union", async ({ page, supabase }) => {
  await page.goto("/account");
  await page.getByRole("link", { name: /How Union works for you/ }).click();
  await expect(page).toHaveURL(/\/account\/union$/);

  const levels = page.getByRole("tablist", { name: "How much Union does on its own" });
  await expect(levels.getByRole("tab", { name: "Ask first" })).toHaveAttribute("aria-selected", "true");
  await levels.getByRole("tab", { name: "Suggest" }).click();

  await expect(levels.getByRole("tab", { name: "Suggest" })).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => supabase.tables.weddings[0].autonomy).toBe("suggest");
  await expect(page.getByRole("link", { name: /Notifications/ })).toHaveAttribute(
    "href",
    "/account/union/notifications",
  );
});

test("leaves the team page to the people planning", async ({ page }) => {
  await page.goto("/plan/team");

  await expect(page.getByText("Your team · 1")).toBeVisible();
  await expect(page.getByRole("tablist", { name: "How much Union does on its own" })).toHaveCount(0);
});

test("switches the app's language from the account screen", async ({ page }) => {
  await page.goto("/account");

  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" }).click();

  await expect(page.getByRole("heading", { name: "Vous" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Aujourd'hui" })).toBeVisible();
});

test("sends the old settings addresses to Account › Union", async ({ page }) => {
  await page.goto("/account/settings");
  await expect(page).toHaveURL(/\/account\/union$/);

  await page.goto("/account/settings/notifications");
  await expect(page).toHaveURL(/\/account\/union\/notifications$/);
});

test("keeps every tab's header inside a 320px phone, in French", async ({ page }) => {
  // The narrowest phones still in use, and French, the longer labels: the
  // account avatar sits next to each header's own button.
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/account");
  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" }).click();

  for (const path of TOP_LEVEL) {
    await page.goto(path);
    // Every tab's header carries the account avatar ("Vous" in French).
    await expect(page.getByRole("link", { name: "Vous", exact: true })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});
