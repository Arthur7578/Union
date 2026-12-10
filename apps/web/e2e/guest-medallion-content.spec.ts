import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner, type Seeded } from "./support/seed";

/**
 * The couple picks the medallion look and writes what only it shows (a
 * photo, a line and facts about the venue, looks to wear, a drawing per
 * moment); their guest's link then opens on the medallion page, without the
 * envelope, with that content. Phone size, as guests and most organisers use
 * it.
 */

const card = (page: Page, id: string) => page.locator(`#${id}`);

async function saveCard(page: Page, id: string) {
  await card(page, id).getByRole("button", { name: "Save", exact: true }).click();
  await expect(card(page, id).getByRole("status").last()).toHaveText("Saved · your guests see it now");
}

// The smallest PNG there is: one transparent pixel.
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function seedWithMoment(): Promise<Seeded> {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const venue = await seeded.owner
    .from("weddings")
    .update({
      venue_name: "The Olive Farm",
      address_line: "1 Orchard Lane",
      address_postal_code: "84220",
      address_city: "Gordes",
      address_country: "France",
      address_visibility: "full",
    })
    .eq("id", seeded.weddingId);
  if (venue.error) throw venue.error;
  const moment = await seeded.owner
    .from("guest_page_moments")
    .insert({ wedding_id: seeded.weddingId, day: "2027-06-12", starts_at: "22:00", title: { en: "The party" } });
  if (moment.error) throw moment.error;
  return seeded;
}

test("the couple picks the medallion look, writes its content, and their guest opens on it", async ({ page }) => {
  const seeded = await seedWithMoment();
  await signInAsOwner(page, seeded);

  // The look, picked on the wedding page screen; each can be tried first.
  await page.goto("/guests/modules");
  const looks = page.getByRole("radiogroup", { name: "The page's look" });
  await expect(looks.getByRole("radio", { name: /Faire-part/ })).toBeChecked();
  await expect(looks.getByRole("link", { name: "Try it · Medallion" })).toHaveAttribute("href", "/guest/preview?template=medallion");
  await looks.getByRole("radio", { name: /Medallion/ }).check();
  await expect(page.getByText("Look saved: guests see it now.")).toBeVisible();

  // A drawing for the moment.
  await page.goto("/guests/page-content");
  const weekend = card(page, "pc-weekend");
  await weekend.getByLabel("Drawing").selectOption({ label: "Party" });
  await saveCard(page, "pc-weekend");

  // What only the medallion shows.
  const medallion = card(page, "pc-medallion");
  await medallion.getByLabel("A line about the venue").fill("Three days among the olive trees.");
  await medallion.getByRole("button", { name: "+ Add a fact" }).click();
  await medallion.getByLabel("Title · About the venue 1").fill("A pool");
  await medallion.getByLabel("Text · About the venue 1").fill("Right by the orangery");
  await medallion.getByRole("button", { name: "+ Add a look" }).click();
  await medallion.getByLabel("Title · Looks 1").fill("For her");
  await saveCard(page, "pc-medallion");

  // The medallion's photo goes to the wedding's own folder, and is kept at once.
  await medallion.getByLabel("The medallion's photo").setInputFiles({ name: "us.png", mimeType: "image/png", buffer: PIXEL });
  await expect(medallion.getByRole("button", { name: "Remove · The medallion's photo" })).toBeVisible();
  const { data: row, error } = await seeded.owner
    .from("guest_pages")
    .select("template, cover_photo, venue_facts")
    .eq("wedding_id", seeded.weddingId)
    .single();
  if (error) throw error;
  expect(row.template).toBe("medallion");
  expect(row.cover_photo).toMatch(new RegExp(`^${seeded.weddingId}/[0-9a-f-]{36}\\.png$`));
  expect(row.venue_facts).toEqual([{ title: { en: "A pool" }, text: { en: "Right by the orangery" } }]);
  const icon = await seeded.owner.from("guest_page_moments").select("icon").eq("wedding_id", seeded.weddingId).single();
  expect(icon.data?.icon).toBe("party");

  // The guest's link: the medallion page, not the envelope.
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".mdl[data-ready]")).toBeAttached();
  await expect(page.getByRole("heading", { level: 1, name: /you have received an invitation/ })).toHaveCount(0);
  await expect(page.getByLabel("Wedding invitation")).toContainText("The Olive Farm");
  await expect(page.locator("#s-weekend").getByRole("heading", { name: "The party" })).toBeAttached();
  await expect(page.locator("#s-domaine")).toContainText("A pool");
  await expect(page.locator("#s-tenue").getByRole("heading", { name: "For her" })).toBeAttached();
  // Their own photo in the medallion, through a short-lived signed address.
  await expect(page.locator(".std-oimg")).toHaveAttribute("src", /\/storage\/v1\/object\/sign\/guest-page-photos\//);

  // Nothing scrolls sideways on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the classic look stays the default: a guest still opens on the envelope", async ({ page }) => {
  const seeded = await seedWithMoment();
  // Seeded guests have seen the welcome: their link opens on the classic page itself.
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".mdl")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "The programme" })).toBeVisible();
});
