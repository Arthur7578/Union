import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";

/**
 * Where someone lands once signed in (#262): their only wedding opens by
 * itself, the choice is only asked when there is one to make. The emailed code
 * itself is covered by sign-in.spec.ts, on a real Supabase.
 */

/** Every address the page goes through, so a screen that flashes by counts. */
function visited(page: Page): string[] {
  const paths: string[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname);
  });
  return paths;
}

const continueFromSignIn = async (page: Page) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue" }).click();
};

test("the only wedding opens directly, without asking which one", async ({ page }) => {
  const paths = visited(page);
  await continueFromSignIn(page);

  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  expect(paths).not.toContain("/choose-wedding");
  expect(paths).not.toContain("/onboarding");
});

test("with two weddings, the choice is asked and opens the one picked", async ({ page, supabase }) => {
  supabase.tables.weddings.push({
    ...supabase.tables.weddings[0],
    id: "wedding-2",
    owner_id: "someone-else",
    partner_one: "Ines",
    partner_two: "Hugo",
  });
  await continueFromSignIn(page);

  await expect(page).toHaveURL(/\/choose-wedding$/);
  await expect(page.getByRole("button", { name: /Maya & Daniel/ })).toBeVisible();
  await page.getByRole("button", { name: /Ines & Hugo/ }).click();
  await expect(page).toHaveURL(/\/today$/);
});

test("with no wedding, the creation form shows", async ({ page, supabase }) => {
  supabase.tables.weddings = [];
  await continueFromSignIn(page);

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByLabel("Your name")).toBeVisible();
});

test("opened on purpose, the choice shows even with one wedding", async ({ page }) => {
  await page.goto("/choose-wedding");

  await expect(page.getByRole("button", { name: /Maya & Daniel/ })).toBeVisible();
  await expect(page).toHaveURL(/\/choose-wedding$/);
});
