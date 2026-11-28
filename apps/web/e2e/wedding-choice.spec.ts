import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ACTIVE_WEDDING_KEY, ACTIVE_WEDDING_USER_KEY } from "../lib/weddingSelection";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * An organiser who sees two weddings must pick one; the pick is kept for the
 * tab (sessionStorage). The production checks (e2e-prod/organiser.spec.ts)
 * rely on exactly this to open the owned wedding without the chooser.
 *
 * Proposed by the adversarial QA on #135 (Q2), kept by the owner.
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
  return { ...seeded, otherId };
}

test("an organiser who sees two weddings is asked to choose, and the choice stays for the tab", async ({ page }) => {
  const seeded = await twoWeddings();
  await signInAsOwner(page, seeded);

  await page.goto("/today");
  await expect(page).toHaveURL(/\/choose-wedding/);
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
