import { expect, test } from "@playwright/test";
import { expectCardFitsAndReadable } from "./support/cardLayout";

/**
 * The invitation card on small phones, on the demo link (no database): the
 * text stays inside the card and readable on both sides. The screenshots are
 * attached to the report, for a glance at what the card looks like.
 */

const widths = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
];

for (const size of widths) {
  test(`on a ${size.width}px phone, both sides of the card keep their text inside and readable`, async ({ page }, testInfo) => {
    await page.setViewportSize(size);
    await page.goto("/guest/demo");
    await expect(page.locator(".verso")).toContainText("There are moments");

    await expectCardFitsAndReadable(page);
    await testInfo.attach(`back-${size.width}`, { body: await page.screenshot(), contentType: "image/png" });

    await page.getByRole("button", { name: "Turn the card over" }).click();
    await expect(page.locator(".recto")).toBeVisible();
    await expectCardFitsAndReadable(page);
    await testInfo.attach(`front-${size.width}`, { body: await page.screenshot(), contentType: "image/png" });
  });
}

test("in French too, the card keeps its text inside and readable on a 360px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/guest/demo");
  await page.locator(".lang").getByRole("button", { name: /^(FR|Français)$/ }).click();
  await expect(page.locator(".verso")).toContainText("Il y a des moments");
  await expectCardFitsAndReadable(page);
});
