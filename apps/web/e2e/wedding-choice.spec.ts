import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ACTIVE_WEDDING_KEY, ACTIVE_WEDDING_USER_KEY } from "../lib/weddingSelection";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * An organiser who sees two weddings must pick one; the pick is kept for the
 * tab (sessionStorage). The production checks (e2e-prod/organiser.spec.ts)
 * rely on exactly this to open the owned wedding without the chooser.
 *
 * Proposed by the adversarial QA (Q2 on #135; Q1 to Q3 on #137), kept by the
 * owner. The last four tests check what is shown (each wedding's own guest),
 * not only the stored id, plus sign-out and a new tab.
 */

async function twoWeddings() {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const otherId = randomUUID();
  const { error } = await seeded.owner.from("weddings").insert({
    id: otherId,
    owner_id: seeded.ownerSession.user.id,
    partner_one: "Ines",
    partner_two: "Hugo",
  });
  if (error) throw error;
  // A guest of its own, to tell which wedding a page shows (Lea is the first's).
  const g = await seeded.owner.from("guests").insert({
    id: randomUUID(),
    wedding_id: otherId,
    invite_token: randomUUID(),
    first_name: "Zoe",
  });
  if (g.error) throw g.error;
  return { ...seeded, otherId };
}

test("an organiser who sees two weddings is asked to choose, and the choice stays for the tab", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);

  await page.goto("/today");
  await expect(page).toHaveURL(/\/choose-wedding/);
  const language = page.getByRole("group", { name: /Language|Langue/ });
  await language.getByRole("button", { name: "FR" }).click();
  await expect(page.getByRole("button", { name: "Se déconnecter et changer de compte" })).toBeVisible();
  await language.getByRole("button", { name: "EN" }).click();
  await page.getByText("Ines & Hugo").click();
  await expect(page).toHaveURL(/\/today/);

  await page.goto("/guests");
  await expect(page).toHaveURL(/\/guests$/);
  const stored = await page.evaluate((k) => window.sessionStorage.getItem(k), ACTIVE_WEDDING_KEY);
  expect(stored).toBe(seeded.otherId);
});

test("a wedding stored for this account in the tab opens directly, without the chooser", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);
  await page.addInitScript(
    ({ wk, uk, wedding, user }) => {
      window.sessionStorage.setItem(wk, wedding);
      window.sessionStorage.setItem(uk, user);
    },
    { wk: ACTIVE_WEDDING_KEY, uk: ACTIVE_WEDDING_USER_KEY, wedding: seeded.weddingId, user: seeded.ownerSession.user.id },
  );

  await page.goto("/today");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/today$/);
  expect(await page.evaluate((k) => window.sessionStorage.getItem(k), ACTIVE_WEDDING_KEY)).toBe(seeded.weddingId);
});

test("a wedding stored in the tab for another account is ignored, and the chooser shows", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);
  await page.addInitScript(
    ({ wk, uk, wedding }) => {
      window.sessionStorage.setItem(wk, wedding);
      window.sessionStorage.setItem(uk, "00000000-0000-0000-0000-000000000000");
    },
    { wk: ACTIVE_WEDDING_KEY, uk: ACTIVE_WEDDING_USER_KEY, wedding: seeded.weddingId },
  );

  await page.goto("/today");
  await expect(page).toHaveURL(/\/choose-wedding/);
});

test("the wedding picked in the chooser is the one whose guests are shown", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/choose-wedding/);
  await page.getByText("Ines & Hugo").click();
  await expect(page).toHaveURL(/\/today/);
  await page.goto("/guests");
  await expect(page.getByText("Zoe").first()).toBeVisible();
  await expect(page.getByText("Lea")).toHaveCount(0);
});

test("switching wedding from the chooser shows the other wedding's guests", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  await page.getByText("Ines & Hugo").click();
  await expect(page).toHaveURL(/\/today/);
  await page.goto("/choose-wedding");
  await page.getByText("Maya & Daniel").click();
  await expect(page).toHaveURL(/\/today/);
  await page.goto("/guests");
  await expect(page.getByText("Lea").first()).toBeVisible();
  await expect(page.getByText("Zoe")).toHaveCount(0);
});

test("signing out forgets the chosen wedding", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  await page.getByText("Ines & Hugo").click();
  await expect(page).toHaveURL(/\/today/);
  await page.goto("/account");
  await page.getByRole("button", { name: /sign out|déconnexion|se déconnecter/i }).first().click();
  await expect(page).toHaveURL(/\/sign-in/);
  expect(await page.evaluate((k) => window.sessionStorage.getItem(k), ACTIVE_WEDDING_KEY)).toBeNull();
});

test("a new tab asks again which wedding to open", async ({ page, context }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  await page.getByText("Ines & Hugo").click();
  await expect(page).toHaveURL(/\/today/);
  const second = await context.newPage();
  await second.goto("/today");
  await expect(second).toHaveURL(/\/choose-wedding/);
});
