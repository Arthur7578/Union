import { expect, test } from "@playwright/test";
import { fairePartCopy, seedWedding, signInAsOwner } from "./support/seed";

/**
 * The couple rewords the invitation card (/guests/faire-part) against a real
 * database, on a phone and on a desktop: the part the fake Supabase of
 * couple-faire-part-editor.spec.ts cannot show, that the wording really
 * reaches the table through the organiser's own access and survives a reload.
 * The translate route is answered by the spec: no model is called.
 */

const wedding = {
  event_date: "2027-06-11",
  address_visibility: "area",
  address_area: "Provence",
  address_country: "France",
};

test("the couple's wording is saved to the database, translated into the other language, and still there after a reload", async ({ page }) => {
  const seeded = await seedWedding({ wedding, household: [{ key: "lea", firstName: "Lea" }] });
  await page.route("**/api/translate", async (route) => {
    const { items } = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      // A translation that keeps the line's {{fields}}, as the app requires; one that dropped them would be refused.
      body: JSON.stringify({ translations: Object.fromEntries(items.map((i: { id: string; text: string }) => [i.id, `Chère {{guest_first_name}}, bienvenue`])) }),
    });
  });

  await signInAsOwner(page, seeded);
  await page.goto("/guests/faire-part");

  await page.getByLabel("Greeting").fill("Dear {{guest_first_name}}, welcome");
  await expect(page.locator(".fp-preview .verso")).toContainText("Dear Lea, welcome");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("translated automatically");

  // The row holds what the couple wrote, and the translation flagged for review.
  expect(await fairePartCopy(seeded)).toEqual({
    greeting: { en: "Dear {{guest_first_name}}, welcome", fr: "Chère {{guest_first_name}}, bienvenue", $auto: ["fr"] },
  });

  // Reloaded, the couple's wording is still there.
  await page.reload();
  await expect(page.getByLabel("Greeting")).toHaveValue("Dear {{guest_first_name}}, welcome");
});

test("the last day set in the wedding settings is stored, and the guest's card reads it", async ({ page }) => {
  const seeded = await seedWedding({ wedding, household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }] });

  await signInAsOwner(page, seeded);
  await page.goto("/account/wedding");
  await page.getByLabel("Last day (optional)").fill("2027-06-13");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(async () => {
      const { data } = await seeded.owner.from("weddings").select("event_end_date").eq("id", seeded.weddingId).single();
      return data?.event_end_date;
    })
    .toBe("2027-06-13");

  // The guest opens their link, signed out.
  await page.context().clearCookies();
  await page.evaluate(() => window.localStorage.clear());
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".verso")).toContainText("from June 11 to 13, 2027");
  await expect(page.locator(".verso")).toContainText("three days of celebration");
});
