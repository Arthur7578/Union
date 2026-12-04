import { expect, test } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * The Guests pages on the narrowest phone (320px), in French, whose words
 * run longest: nothing may push the page sideways.
 */

const pages = (ids: { lea: string }) => [
  "/guests",
  "/guests?status=waiting",
  "/guests/new",
  "/guests/import",
  "/guests/catering",
  "/guests/hosting",
  "/guests/invitation",
  `/guests/${ids.lea}`,
];

for (const locale of ["en", "fr"] as const) {
  test(`no Guests page scrolls sideways on a 320px phone (${locale})`, async ({ page, context }) => {
    const seeded = await seedWedding({
      household: [
        { key: "lea", firstName: "Anne-Charlotte", rsvp: "attending" },
        { key: "tom", firstName: "Maximilien", relation: "parent_of" },
      ],
    });
    await seeded.owner
      .from("guests")
      .update({ last_name: "de La Rochefoucauld-Montmorency", guest_group: "Famille éloignée du côté de la mariée", age_years: 34 })
      .eq("id", seeded.guests.lea.id);
    await seeded.owner.from("rsvps").update({ dietary_notes: "Sans gluten, sans lactose, allergique aux fruits à coque" }).eq("guest_id", seeded.guests.lea.id);
    await context.addCookies([{ name: "union.locale", value: locale, domain: "127.0.0.1", path: "/" }]);
    await page.setViewportSize({ width: 320, height: 640 });
    await signInAsOwner(page, seeded);
    for (const path of pages({ lea: seeded.guests.lea.id })) {
      await page.goto(path);
      await expect(page.locator("main.ds")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} is ${overflow}px too wide`).toBeLessThanOrEqual(0);
    }
  });
}
