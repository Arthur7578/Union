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

test("a moment added to the programme on another day stretches the wedding's dates, on the guest's card and hub", async ({ page }) => {
  const seeded = await seedWedding({
    wedding,
    programme: [{ day: "2027-06-11", startsAt: "16:30", title: { en: "The ceremony" } }],
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });

  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");
  const programme = page.locator("#pc-weekend");
  await expect(programme.getByTestId("programme-range")).toHaveText("Your guests see: June 11, 2027");
  await programme.getByRole("button", { name: "+ Add a moment" }).click();
  // A new moment starts on the last moment's day; the couple moves it.
  await expect(programme.getByLabel("Day").last()).toHaveValue("2027-06-11");
  await programme.getByLabel("Day").last().fill("2027-06-13");
  await programme.getByLabel("What").last().fill("Brunch");
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect(programme.getByTestId("programme-range")).toHaveText("Your guests see: June 11 — 13, 2027");

  // The database computes the same range from the programme.
  await expect
    .poll(async () => {
      const { data } = await seeded.owner
        .from("weddings")
        .select("first_day, last_day")
        .eq("id", seeded.weddingId)
        .single()
        .overrideTypes<{ first_day: string | null; last_day: string | null }, { merge: false }>();
      return data;
    })
    .toEqual({ first_day: "2027-06-11", last_day: "2027-06-13" });

  // The guest opens their link, signed out: the card and the hub agree.
  await page.context().clearCookies();
  await page.evaluate(() => window.localStorage.clear());
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".verso")).toContainText("from June 11 to 13, 2027");
  await expect(page.locator(".verso")).toContainText("three days of celebration");
  // Once the welcome is behind them, the hub's card says the same range.
  const seen = await seeded.owner.rpc("mark_welcome_seen", { p_token: seeded.guests.lea.token });
  if (seen.error) throw seen.error;
  await page.reload();
  await expect(page.locator(".gh-date")).toHaveText("June 11 — 13, 2027");
});
