import { expect, test } from "./support/organiser";

// The organiser's navigation (docs/product/organiser-ia.md): the same five
// tabs on a phone (bottom bar) and on desktop (icon rail) — Plan, Budget,
// Union, Guests, You — sections at the top of Plan and Budget, and how Union
// behaves set from You › Union. A couple-* spec, so it runs at phone and
// desktop size.

const TAB_HOMES = ["/today", "/plan/budget", "/union", "/guests"];

test("shows the same five tabs on a phone and on desktop", async ({ page }) => {
  await page.goto("/today");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Plan", "Budget", "Union", "Guests", /You$/]);
  // The You tab shows the person's initial, hidden from screen readers.
  await expect(nav.getByRole("link").last()).toHaveAccessibleName("You");
  await expect(nav.getByRole("link", { name: "Plan" })).toHaveAttribute("aria-current", "page");
});

test("reaches You from every tab, and no page header carries an avatar", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const path of TAB_HOMES) {
    await page.goto(path);
    // The tab bar or rail is the only way in: one "You" link on the page.
    await expect(page.getByRole("link", { name: "You", exact: true })).toHaveCount(1);
    await nav.getByRole("link", { name: "You" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(nav.getByRole("link", { name: "You" })).toHaveAttribute("aria-current", "page");
  }
});

test("moves between today, what's coming and the timeline inside Plan", async ({ page }) => {
  await page.goto("/today");
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.getByRole("link")).toHaveText(["Today", "Coming up", "Timeline"]);

  await sections.getByRole("link", { name: "Timeline" }).click();
  await expect(page).toHaveURL(/\/plan\/weekend$/);
  await expect(sections.getByRole("link", { name: "Timeline" })).toHaveAttribute("aria-current", "page");
  // Inside the tab, not its own page: "true", not "page".
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Plan" }),
  ).toHaveAttribute("aria-current", "true");
});

test("holds the budget and the vendors behind it under Budget", async ({ page }) => {
  await page.goto("/today");
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Budget" }).click();
  await expect(page).toHaveURL(/\/plan\/budget$/);

  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.getByRole("link")).toHaveText(["By line", "Vendors", "Payments"]);
  await sections.getByRole("link", { name: "Vendors" }).click();
  await expect(page).toHaveURL(/\/vendors$/);
  await expect(nav.getByRole("link", { name: "Budget" })).toHaveAttribute("aria-current", "true");
});

test("sets how much Union does on its own from You › Union's AI", async ({ page, supabase }) => {
  await page.goto("/account");
  // Union's AI and the organiser's own are told apart by name.
  await expect(page.getByText("Artificial intelligence", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Your own AI/ })).toHaveAttribute("href", "/account/assistants");
  await page.getByRole("link", { name: /Union's AI/ }).click();
  await expect(page).toHaveURL(/\/account\/union$/);

  const levels = page.getByRole("tablist", { name: "How much Union does on its own" });
  await expect(levels.getByRole("tab", { name: "Ask first" })).toHaveAttribute("aria-selected", "true");
  await levels.getByRole("tab", { name: "Suggest" }).click();

  await expect(levels.getByRole("tab", { name: "Suggest" })).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => supabase.tables.weddings[0].autonomy).toBe("suggest");
  // Notifications are not about the AI: they are under You.
  await expect(page.getByRole("link", { name: /Notifications/ })).toHaveCount(0);
});

test("leaves the team page to the people planning", async ({ page }) => {
  await page.goto("/plan/team");

  await expect(page.getByText("Your team · 1")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "You" }),
  ).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("tablist", { name: "How much Union does on its own" })).toHaveCount(0);
});

test("switches the app's language from the account screen", async ({ page }) => {
  await page.goto("/account");

  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" }).click();

  await expect(page.getByRole("heading", { name: "Vous" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link")).toHaveText([
    "Planning",
    "Budget",
    "Union",
    "Invités",
    /Vous$/,
  ]);
});

test("sends the old settings addresses to You › Union's AI", async ({ page }) => {
  await page.goto("/account/settings");
  await expect(page).toHaveURL(/\/account\/union$/);

  await page.goto("/account/settings/notifications");
  await expect(page).toHaveURL(/\/account\/union\/notifications$/);
});

test("keeps every tab inside a 320px phone, in French", async ({ page }) => {
  // The narrowest phones still in use, and French, the longer labels: five
  // tab labels, the section tabs, and each header's own button.
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/account");
  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" }).click();

  for (const path of [...TAB_HOMES, "/plan", "/plan/weekend", "/vendors", "/plan/budget/payments", "/account"]) {
    await page.goto(path);
    await expect(
      page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Vous" }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});

// Each section page of Plan and Budget: its section tabs, the one it is on
// marked "page", and the main tab marked "page" only on the tab's own home.
const SECTION_PAGES: { path: string; sections: string[]; current: string; tab: string; tabCurrent: string }[] = [
  { path: "/today", sections: ["Today", "Coming up", "Timeline"], current: "Today", tab: "Plan", tabCurrent: "page" },
  { path: "/plan", sections: ["Today", "Coming up", "Timeline"], current: "Coming up", tab: "Plan", tabCurrent: "true" },
  { path: "/plan/weekend", sections: ["Today", "Coming up", "Timeline"], current: "Timeline", tab: "Plan", tabCurrent: "true" },
  { path: "/plan/budget", sections: ["By line", "Vendors", "Payments"], current: "By line", tab: "Budget", tabCurrent: "page" },
  { path: "/vendors", sections: ["By line", "Vendors", "Payments"], current: "Vendors", tab: "Budget", tabCurrent: "true" },
  { path: "/plan/budget/payments", sections: ["By line", "Vendors", "Payments"], current: "Payments", tab: "Budget", tabCurrent: "true" },
];

test("marks the section each Plan and Budget page is on", async ({ page }) => {
  for (const { path, sections, current, tab, tabCurrent } of SECTION_PAGES) {
    await page.goto(path);
    const nav = page.getByRole("navigation", { name: "Sections" });
    await expect(nav.getByRole("link"), path).toHaveText(sections);
    for (const name of sections) {
      const link = nav.getByRole("link", { name, exact: true });
      if (name === current) await expect(link, `${path}: ${name}`).toHaveAttribute("aria-current", "page");
      else await expect(link, `${path}: ${name}`).not.toHaveAttribute("aria-current", /.*/);
    }
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: tab }),
      `${path}: ${tab} tab`,
    ).toHaveAttribute("aria-current", tabCurrent);
  }
});

test("keeps the query string when sending old settings addresses on", async ({ page }) => {
  await page.goto("/account/settings?from=email");
  await expect(page).toHaveURL(/\/account\/union\?from=email$/);

  await page.goto("/account/settings/notifications?from=email");
  await expect(page).toHaveURL(/\/account\/union\/notifications\?from=email$/);
});

test("opens the notification preview from You and comes back", async ({ page, supabase }) => {
  await page.goto("/account");
  await page.getByRole("link", { name: /Notifications/ }).click();
  await expect(page).toHaveURL(/\/account\/union\/notifications$/);

  // The back header's title is plain text, not a heading.
  await expect(page.getByText("Notifications", { exact: true })).toBeVisible();
  // A preview: the page says nothing is sent, and its switches write nothing.
  await expect(page.getByText(/there's no notification engine wired up yet/)).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "You" }),
  ).toHaveAttribute("aria-current", "true");

  // Any write to Supabase from here on, modelled table or not.
  const writes: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/rest/v1/") && !["GET", "HEAD", "OPTIONS"].includes(req.method())) {
      writes.push(`${req.method()} ${req.url()}`);
    }
  });

  const vendorReplies = page.getByRole("switch", { name: "A vendor replies" });
  const unionActions = page.getByRole("switch", { name: "Union takes an action" });
  await expect(vendorReplies).toHaveAttribute("aria-checked", "true");
  await expect(unionActions).toHaveAttribute("aria-checked", "false");
  await vendorReplies.click();
  await expect(vendorReplies).toHaveAttribute("aria-checked", "false");
  await unionActions.press("Enter");
  await expect(unionActions).toHaveAttribute("aria-checked", "true");
  expect(writes).toEqual([]);
  expect(supabase.unhandled).toEqual([]);

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/account$/);
});
