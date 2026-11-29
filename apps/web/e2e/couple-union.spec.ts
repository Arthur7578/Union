import { expect, test } from "./support/organiser";

// The Union tab as the request hub (docs/product/organiser-ia.md, step 5):
// a composer, the request types (finding a photographer first), the open
// requests, and a per-request latitude that names the default next to it.
// Everything here is Sample. A couple-* spec: runs on a phone and on desktop.

test("opens the request hub from the Union tab, marked Sample", async ({ page }) => {
  await page.goto("/today");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Union" }).click();

  await expect(page).toHaveURL(/\/union$/);
  await expect(page.getByRole("heading", { name: "What can Union take off your plate?" })).toBeVisible();
  await expect(page.getByText("Sample", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("link", { name: /Find a photographer/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Photographer search/ })).toBeVisible();
});

test("says the composer is a sample instead of pretending to send", async ({ page }) => {
  await page.goto("/union");
  const send = page.getByRole("button", { name: "Send to Union" });
  await expect(send).toBeDisabled();

  await page.getByRole("textbox", { name: "Ask Union anything" }).fill("Find us a string quartet");
  await send.click();

  await expect(page.getByRole("status")).toHaveText(/Union can't read free-form requests yet/);
});

test("changes latitude for one request only, next to the default", async ({ page, supabase }) => {
  await page.goto("/union/photographer");

  const chip = page.getByRole("button", { name: /Union checks with you before booking or paying.*for this request/ });
  await expect(chip).toBeVisible();
  await expect(page.getByText("Your default: Ask first")).toBeVisible();
  await expect(page.getByRole("link", { name: "Change the default" })).toHaveAttribute("href", "/account/union");

  await chip.click();
  const group = page.getByRole("radiogroup", { name: "How much Union does on its own, for this request" });
  await expect(group.getByRole("radio", { name: /Ask first · your default/ })).toHaveAttribute("aria-checked", "true");
  await group.getByRole("radio", { name: /^Auto/ }).click();

  await expect(page.getByRole("button", { name: /Union handles the routine calls itself.*for this request/ })).toBeVisible();
  // The default itself is untouched.
  await expect(page.getByText("Your default: Ask first")).toBeVisible();
  expect(supabase.tables.weddings[0].autonomy).toBe("ask");

  await page.getByRole("button", { name: "Start the search" }).click();
  await expect(page).toHaveURL(/\/union\/photographer\/active\?latitude=auto$/);
  await expect(page.getByText("For this request: Auto (not your default)")).toBeVisible();
});

test("starts from the wedding's own default", async ({ page, supabase }) => {
  supabase.tables.weddings[0].autonomy = "suggest";
  await page.goto("/union/photographer");

  await expect(page.getByText("Your default: Suggest")).toBeVisible();
  await page.getByRole("button", { name: "Start the search" }).click();
  await expect(page).toHaveURL(/\/union\/photographer\/active$/);
  await expect(page.getByText("For this request: Suggest (your default)")).toBeVisible();
});

test("sends the old search addresses to the Union tab", async ({ page }) => {
  await page.goto("/vendors/search");
  await expect(page).toHaveURL(/\/union\/photographer$/);
  await page.goto("/vendors/search/active");
  await expect(page).toHaveURL(/\/union\/photographer\/active$/);
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Union" }),
  ).toHaveAttribute("aria-current", "true");
});

test("finds a new vendor through Union, from the vendors board", async ({ page }) => {
  await page.goto("/vendors");
  await page.getByRole("link", { name: "Set a new search in motion →" }).click();
  await expect(page).toHaveURL(/\/union\/photographer$/);
});
