import { expect, test } from "./support/organiser";

// QA (PR #143): sign-out left the desktop sidebar. It now lives only on the
// account screen, reached from the rail's avatar.

test("on desktop the couple signs out from the account screen reached from the rail", async ({ page }) => {
  await page.goto("/guests");
  await page.locator(".u-rail").getByRole("link", { name: "You", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});
