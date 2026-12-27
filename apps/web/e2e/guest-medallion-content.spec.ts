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
      // Names as long as the ones that once spilled out of the stamp.
      partner_one: "Arthur",
      partner_two: "Margot",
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

  // The look, picked on the wedding page screen; each can be seen first.
  await page.goto("/guests/modules");
  const looks = page.getByRole("radiogroup", { name: "The page's look" });
  await expect(looks.getByRole("radio", { name: /Faire-part/ })).toBeChecked();
  await expect(looks.getByRole("link", { name: "See an example · Medallion" })).toHaveAttribute("href", "/guest/preview?template=medallion&sample=1");
  await expect(looks.getByRole("link", { name: "See with your details · Medallion" })).toHaveAttribute("href", "/guest/preview?template=medallion");
  // The papers on trial for the Faire-part look: each opens the preview on it, nothing is saved.
  await page.getByText("Compare the Faire-part look's papers (on trial)").click();
  const papers = page.getByRole("group", { name: "Paper (on trial)" });
  await expect(papers.getByRole("link", { name: "Try it · Fine grain" })).toHaveAttribute("href", "/guest/preview?template=classic&paper=grain");
  await expect(papers.getByRole("link", { name: "Try it · Cotton board" })).toHaveAttribute("href", "/guest/preview?template=classic&paper=cotton");
  await expect(papers.getByRole("link", { name: "Try it · Cotton cards" })).toHaveAttribute("href", "/guest/preview?template=classic&paper=cards");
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

  // Each empty field says guests will see nothing there.
  await expect(medallion.getByText("Guests see nothing here while it is empty.").first()).toBeVisible();

  // Without a photo, the editor shows what guests see: Margot's painting.
  const thumb = medallion.getByTestId("cover_photo-thumb");
  await expect(thumb).toHaveAttribute("data-shows", "default");
  await expect(medallion.getByText("By default: the painting provided").first()).toBeVisible();

  // The medallion's photo goes to the wedding's own folder, and is kept at once.
  await medallion.getByLabel("Your photo, in the oval").setInputFiles({ name: "us.png", mimeType: "image/png", buffer: PIXEL });
  await expect(thumb).toHaveAttribute("data-shows", "photo");
  await expect(medallion.getByText("Your photo", { exact: true })).toBeVisible();
  await expect(medallion.getByRole("button", { name: "Back to the painting provided · Your photo, in the oval" })).toBeVisible();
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

  // A colour with no name, as the couple may leave it.
  const palette = await seeded.owner.from("guest_pages").update({ palette: [{ color: "#A4AE8F" }] }).eq("wedding_id", seeded.weddingId);
  if (palette.error) throw palette.error;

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
  // An unnamed colour keeps its code for screen readers only, not on screen.
  await expect(page.locator("#s-tenue .dc-dabs .mdl-sr")).toHaveText("#A4AE8F");
  await expect(page.locator("#s-tenue .dc-dabs span:not(.mdl-sr)")).toHaveCount(0);

  // The couple's names stay inside the stamp.
  await page.locator("#s-reponse").scrollIntoViewIfNeeded();
  const spill = await page.locator(".mdl-stamp-names b").evaluateAll((names) =>
    names.some((b) => {
      const stamp = b.closest(".stamp")!.getBoundingClientRect();
      const r = b.getBoundingClientRect();
      return r.left < stamp.left || r.right > stamp.right || b.scrollWidth > b.clientWidth + 1;
    }),
  );
  expect(spill).toBe(false);

  // Back on the editor, the couple can return to the painting: guests get it again.
  await page.goto("/guests/page-content");
  await card(page, "pc-medallion").getByRole("button", { name: "Back to the painting provided · Your photo, in the oval" }).click();
  await expect(card(page, "pc-medallion").getByTestId("cover_photo-thumb")).toHaveAttribute("data-shows", "default");
  const after = await seeded.owner.from("guest_pages").select("cover_photo").eq("wedding_id", seeded.weddingId).single();
  expect(after.data?.cover_photo).toBeNull();
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".std-oimg")).toHaveAttribute("src", "/templates/medallion/venue-field.webp");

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

test("the card look opens the guest's link, and only offers the calendar once they have replied", async ({ page }) => {
  const seeded = await seedWithMoment();
  const ceremony = await seeded.owner
    .from("guest_page_moments")
    .insert({ wedding_id: seeded.weddingId, day: "2027-06-13", starts_at: "15:00", title: { en: "The ceremony" } });
  if (ceremony.error) throw ceremony.error;
  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");
  const looks = page.getByRole("radiogroup", { name: "The page's look" });
  await expect(looks.getByRole("link", { name: "See with your details · Card" })).toHaveAttribute("href", "/guest/preview?template=carton");
  await looks.getByRole("radio", { name: /^Card/ }).check();
  await expect(page.getByText("Look saved: guests see it now.")).toBeVisible();

  const english = await seeded.owner.from("guest_pages").update({ welcome: { en: "Hello all" } }).eq("wedding_id", seeded.weddingId);
  if (english.error) throw english.error;
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
  // The card announces the ceremony's day, and that the party starts before.
  const invitationCard = page.getByRole("group", { name: "Wedding invitation" });
  await expect(invitationCard).toContainText("Sunday, June 13 2027");
  await expect(invitationCard).toContainText("The celebrations start on Saturday, June 12");
  await expect(page.locator(".v-text").getByRole("heading", { name: "The Olive Farm" })).toBeAttached();
  await expect(page.getByRole("link", { name: "Add to my calendar" })).toHaveCount(0);
  // The parts the couple left empty have no chip and no section.
  await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Questions" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "A word from us" })).toBeVisible();

  // The word written in French only: an English reader isn't shown the part.
  const french = await seeded.owner.from("guest_pages").update({ welcome: { fr: "Bonjour à tous" } }).eq("wedding_id", seeded.weddingId);
  if (french.error) throw french.error;
  await page.reload();
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
  await expect(page.getByRole("heading", { name: "A word from us" })).toHaveCount(0);

  // The preview's band takes its height from the page, whose foot (where the
  // reply button sits) would otherwise fall under the screen.
  await page.goto("/guest/preview?template=carton");
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
  const band = (await page.locator(".pv-bar").boundingBox())!;
  const sheet = (await page.locator(".ctn .phone").boundingBox())!;
  expect(sheet.y).toBeGreaterThanOrEqual(band.y + band.height);
  expect(sheet.y + sheet.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test("the medallion look gives the day the replies open and close in Paris time", async ({ page }) => {
  const seeded = await seedWithMoment();
  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "medallion" });
  if (look.error) throw look.error;
  // As the form editor stores them: from the first minute of 1 March to the
  // last second of 1 May, in Paris.
  const dates = async (opens_at: string, closes_at: string) => {
    const { error } = await seeded.owner.from("forms").update({ opens_at, closes_at }).eq("id", seeded.forms.rsvp);
    if (error) throw error;
  };
  await page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);
  const reply = page.locator("#s-reponse");

  await dates("2099-02-28T23:00:00.000Z", "2099-05-01T21:59:59.000Z");
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(reply).toContainText("1er mars");

  await dates("2020-02-29T23:00:00.000Z", "2099-05-01T21:59:59.000Z");
  await page.reload();
  await expect(reply).toContainText("1er mai");
});
