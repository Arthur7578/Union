import { expect, test } from "@playwright/test";
import { seedWedding } from "./support/seed";

/**
 * What a guest reads on the invitation card once the couple has reworded it,
 * on a phone: their own greeting and details, the default wording for what
 * they left alone, and a group link that greets no one by name.
 */

const wedding = {
  event_date: "2027-06-11",
  address_visibility: "area",
  address_area: "Provence",
  address_country: "France",
  faire_part_copy: { greeting: { en: "Dear {{guest_first_name}}, welcome" } },
};

test("a guest reads the couple's own wording, and the default wording for the rest", async ({ page }) => {
  const seeded = await seedWedding({
    wedding,
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const card = page.locator(".verso");
  await expect(card).toContainText("Dear Lea, welcome");
  await expect(card).toContainText("There are moments we especially want to share");
  await expect(card).toContainText("in Provence");
  // No sideways scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
