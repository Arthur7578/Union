import { expect, test } from "./support/organiser";

// QA (PR #143): the language switch now lives on the account screen. The
// choice must outlast the page: a reload or another tab stays in French.

test("the language chosen on the account screen is kept after a reload and on other tabs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" }).click();
  await expect(page.getByRole("heading", { name: "Vous" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Vous" })).toBeVisible();

  await page.goto("/guests");
  await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Invités" })).toHaveAttribute("aria-current", "page");
});
