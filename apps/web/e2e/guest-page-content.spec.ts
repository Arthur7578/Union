import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner, type Seeded } from "./support/seed";

/**
 * The couple's guest page content (delivery 1 of the wedding page): what the
 * organiser writes in Guests › Guest page content reaches the guest hub, in
 * place of the demo content that used to be written into the code. Phone
 * size, since guests open their link on a phone and organisers mostly do too.
 */

test.use({ viewport: { width: 390, height: 844 } });

async function seedWithVenue(): Promise<Seeded> {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const { error } = await seeded.owner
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
  if (error) throw error;
  return seeded;
}

const card = (page: Page, id: string) => page.locator(`#${id}`);

async function saveCard(page: Page, id: string) {
  await card(page, id).getByRole("button", { name: "Save", exact: true }).click();
  await expect(card(page, id).getByRole("status")).toHaveText("Saved · your guests see it now");
}

test("what the couple writes reaches their guest, and nothing already known is asked again", async ({ page }) => {
  const seeded = await seedWithVenue();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");

  // Already known: shown with its source, not asked.
  const known = page.getByRole("region", { name: "Already known, nothing to type" });
  await expect(known).toContainText("Maya & Daniel");
  await expect(known).toContainText("The Olive Farm");

  // The programme: one moment, on a day the couple picks. Its day becomes the
  // wedding's date.
  const weekend = card(page, "pc-weekend");
  await expect(weekend.getByRole("heading", { name: "The programme" })).toBeVisible();
  await weekend.getByRole("button", { name: "+ Add a moment" }).click();
  await expect(weekend.getByLabel("Day")).toHaveValue("");
  await weekend.getByLabel("Day").fill("2027-06-12");
  await weekend.getByLabel("Time").fill("16:30");
  await weekend.getByLabel("What").fill("The ceremony");
  await weekend.getByLabel("Where").fill("Under the olive trees");
  await saveCard(page, "pc-weekend");
  await expect(weekend.getByTestId("programme-range")).toHaveText("Your guests see: June 12, 2027");

  // Getting there, and the shuttle reserved for a yes.
  const travel = card(page, "pc-travel");
  await travel.getByLabel("By train").fill("Avignon TGV, then 45 minutes by car.");
  await travel.getByLabel("The shuttle").fill("Leaves Avignon TGV at 3 pm.");
  await saveCard(page, "pc-travel");

  // One question of their own.
  const faq = card(page, "pc-faq");
  await faq.getByRole("button", { name: "+ Add a question" }).click();
  await faq.getByLabel("Question", { exact: true }).fill("Is there a gift list?");
  await faq.getByLabel("Answer", { exact: true }).fill("Your presence is the gift.");
  await saveCard(page, "pc-faq");

  // A stay, with the couple's own bookkeeping that guests must not see.
  const { error } = await seeded.owner.from("room_blocks").insert({
    wedding_id: seeded.weddingId,
    name: "Hotel of the Olives",
    price_note: "€120 a night · 10 min away",
    note: "Deposit paid",
    status: "Full",
  });
  if (error) throw error;

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const day = page.getByRole("region", { name: "Saturday, June 12" });
  await expect(day).toContainText("16:30");
  await expect(day).toContainText("The ceremony");
  await expect(day).toContainText("Under the olive trees");
  await expect(page.getByText("Avignon TGV, then 45 minutes by car.")).toBeVisible();
  await expect(page.getByText("Is there a gift list?")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hotel of the Olives" })).toBeVisible();
  await expect(page.getByText("€120 a night · 10 min away")).toBeVisible();

  // Never another wedding's demo content, nor the couple's bookkeeping. (The
  // travel board still shows sample posts of its own: not part of this.)
  await expect(page.locator("#gh-weekend, #gh-venue, #gh-faq").getByText(/Aix-en-Provence/)).toHaveCount(0);
  await expect(page.getByText("Deposit paid")).toHaveCount(0);
  // The shuttle waits for a yes.
  await expect(page.getByText("Leaves Avignon TGV at 3 pm.")).toHaveCount(0);

  // Lea says yes: the shuttle shows.
  const rsvp = await seeded.owner.from("rsvps").insert({ guest_id: seeded.guests.lea.id, status: "attending" });
  if (rsvp.error) throw rsvp.error;
  await page.reload();
  await expect(page.getByText("Leaves Avignon TGV at 3 pm.")).toBeVisible();

  // Nothing scrolls sideways on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("shows what a text says in the other language, so it does not go stale unseen", async ({ page }) => {
  const seeded = await seedWithVenue();
  // The English was rewritten into another moment; the French still says cake.
  const { error } = await seeded.owner.from("guest_page_moments").insert({
    wedding_id: seeded.weddingId, day: "2027-06-12", starts_at: "17:00", title: { en: "The ceremony", fr: "Le gâteau" }, place: { en: "Garden" },
  });
  if (error) throw error;
  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");
  const weekend = card(page, "pc-weekend");
  await expect(weekend.getByLabel("What")).toHaveValue("The ceremony");
  await expect(weekend.getByLabel("What")).toHaveAccessibleDescription("In Français: “Le gâteau”");
  await expect(weekend.getByText("In Français: “Le gâteau”")).toBeVisible();
  // Written here only: said too, and what guests get meanwhile.
  await expect(weekend.getByLabel("Where")).toHaveAccessibleDescription("In Français: not written yet. Guests see the text above instead.");
  // Written nowhere: nothing to say.
  await expect(weekend.getByLabel("Detail")).toHaveAccessibleDescription("");
  // The palette's names too.
  const dress = card(page, "pc-dress");
  await dress.getByRole("button", { name: "+ Add a colour" }).click();
  await dress.getByLabel("Colour name 1").fill("Sage");
  await expect(dress.getByLabel("Colour name 1")).toHaveAccessibleDescription("In Français: not written yet. Guests see the text above instead.");

  await page.getByRole("group", { name: "Writing in" }).getByRole("button", { name: "Français" }).click();
  await expect(weekend.getByLabel("What")).toHaveValue("Le gâteau");
  await expect(weekend.getByText("In English: “The ceremony”")).toBeVisible();
  await expect(weekend.getByLabel("Where")).toHaveAccessibleDescription("In English: “Garden”. Guests see it here too while this is empty.");
  await expect(dress.getByText("In English: “Sage”")).toBeVisible();
});

test("a brunch set in the morning and afternoon reads so to the guest, in every look", async ({ page }) => {
  const seeded = await seedWithVenue();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");
  const weekend = card(page, "pc-weekend");
  await weekend.getByRole("button", { name: "+ Add a moment" }).click();
  await weekend.getByLabel("Day").fill("2027-06-12");
  await weekend.getByLabel("When").selectOption({ label: "In the morning and afternoon" });
  await weekend.getByLabel("What").fill("Brunch");
  await saveCard(page, "pc-weekend");

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const time = page.getByRole("region", { name: "Saturday, June 12" }).locator("time");
  await expect(time).toHaveText("Morning & afternoon");
  // The longest label stays in its column, clear of the title.
  expect(await time.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "medallion" });
  if (look.error) throw look.error;
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator("#s-weekend .ev time")).toHaveText("Morning & afternoon");

  const carton = await seeded.owner.from("guest_pages").update({ template: "carton" }).eq("wedding_id", seeded.weddingId);
  if (carton.error) throw carton.error;
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".ctn .plist time")).toHaveText("Morning & afternoon");
});

test("a wedding with nothing written shows its venue and no one else's answers", async ({ page }) => {
  const seeded = await seedWithVenue();
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.getByRole("heading", { name: "The venue" })).toBeVisible();
  // A part with nothing written in it is left out, title and all.
  await expect(page.locator("#gh-faq")).toHaveCount(0);
  await expect(page.locator("#gh-weekend")).toHaveCount(0);
  // (The carpool board still shows sample posts of its own: issue #109.)
  await expect(page.locator(".gh-section:not(#gh-travel)").getByText(/Aix-en-Provence/)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Where to stay" })).toHaveCount(0);
});

test("a question suggested from the guest permissions is saved as the couple's own", async ({ page }) => {
  const seeded = await seedWithVenue();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");

  const faq = card(page, "pc-faq");
  await faq.getByRole("button", { name: "+ Are children invited?" }).click();
  await expect(faq.getByLabel("Question", { exact: true })).toHaveValue("Are children invited?");
  await expect(faq.getByText("Pre-filled from your settings. You can reword it.")).toBeVisible();
  // Used once, the suggestion goes away.
  await expect(faq.getByRole("button", { name: "+ Are children invited?" })).toHaveCount(0);
  await saveCard(page, "pc-faq");

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.getByText("Are children invited?")).toBeVisible();
});

test("each guest reads the places to stay in their language, and on the Card look the shuttle before replying", async ({ page }) => {
  const seeded = await seedWithVenue();
  const place = await seeded.owner.from("room_blocks").insert({ wedding_id: seeded.weddingId, name: "Au domaine", price_note: "90 €" });
  if (place.error) throw place.error;
  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "carton", shuttle: { en: "A shuttle on Saturday." } });
  if (look.error) throw look.error;
  // The venue is named, its street is not.
  const tier = await seeded.owner.from("weddings").update({ address_visibility: "venue" }).eq("id", seeded.weddingId);
  if (tier.error) throw tier.error;

  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");
  await expect(card(page, "pc-travel").getByText("With the Card look, all your guests see it.")).toBeVisible();
  const stays = card(page, "pc-stays");
  await stays.getByLabel("An opening line").fill("One place to stay.");
  await stays.getByLabel("Name · Au domaine").fill("At the estate");
  await stays.getByLabel("A few words · Au domaine").fill("Sleep on site.");
  await saveCard(page, "pc-stays");

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const venue = page.locator("#s-lieu");
  await expect(venue).toContainText("One place to stay.");
  await expect(venue.getByRole("listitem").filter({ hasText: "At the estate" })).toContainText("Sleep on site.");
  await expect(venue).toContainText("A shuttle on Saturday.");
  await expect(venue).toContainText("The Olive Farm");
  await expect(venue).toContainText("Gordes (84220), France");
  await expect(page.getByText("1 Orchard Lane")).toHaveCount(0);
});

test("a place's price stays hidden unless the couple shows it, or only counts in an average", async ({ page }) => {
  const seeded = await seedWithVenue();
  const { error } = await seeded.owner
    .from("room_blocks")
    .insert(["Estate", "Hotel One", "Hotel Two", "Family house"].map((name, i) => ({ wedding_id: seeded.weddingId, name, sort_order: i })));
  if (error) throw error;
  await signInAsOwner(page, seeded);
  await page.goto("/guests/page-content");
  const stays = card(page, "pc-stays");
  const place = async (name: string, price: string, seen?: string) => {
    await stays.getByLabel(`Price per person per night, in euros · ${name}`).fill(price);
    if (seen) await stays.getByLabel(`What your guests see of the price · ${name}`).selectOption(seen);
  };
  await place("Estate", "a lot");
  await expect(stays.getByRole("status")).toHaveText('The price of "Estate" is not an amount.');
  await place("Estate", "77");
  await place("Hotel One", "160", "Only an average");
  await place("Hotel Two", "90", "Only an average");
  await place("Family house", "0", "The price");
  await saveCard(page, "pc-stays");

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const venue = page.locator("#gh-venue");
  await expect(venue).toContainText("Hotel One and Hotel Two: €125 per person per night on average.");
  await expect(venue.getByRole("listitem").filter({ hasText: "Family house" })).toContainText("Free");
  await expect(venue.getByRole("listitem").filter({ hasText: "Estate" })).toHaveText("Estate");
  // The kept prices are nowhere in what the browser received.
  expect(await page.content()).not.toMatch(/guest_price|€77|€160|€90/);
});
