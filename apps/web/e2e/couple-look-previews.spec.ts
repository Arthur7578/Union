import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/organiser";

/**
 * The two previews of a look (#238), on a phone and on a desktop, against the
 * fake Supabase: filled by a fictional couple, to judge the look, and with the
 * couple's own content, exactly as a guest would read it. Neither needs a
 * guest on the list, and neither writes anything.
 */

type Supa = { tables: Record<string, Array<Record<string, unknown>>>; rpcHandlers: Record<string, () => unknown> };

const SHUTTLE = { en: "Leaves the station at 3 pm." };

/** A wedding nobody is invited to yet, with a word and a shuttle written, and
 *  the dress code left empty. `onFile` is the look guests see today. */
function ownContent(supabase: Supa, onFile: string, rsvp: Record<string, unknown> = {}) {
  supabase.tables.guests = [];
  supabase.tables.forms = [
    { id: "form-rsvp", wedding_id: "wedding-1", kind: "rsvp", purpose: "primary", title: "RSVP", published: true, opens_at: null, closes_at: null, questions: [], rsvp_copy: {}, guest_copy: null, per_person: false, sort_order: 0, created_at: "2026-01-01T00:00:00Z", ...rsvp },
  ];
  supabase.tables.guest_pages = [{ wedding_id: "wedding-1", template: onFile, welcome: { en: "We met at a small table." }, shuttle: SHUTTLE }];
  supabase.rpcHandlers.get_wedding_page_by_join_code = () => ({
    wedding: { partner_one: "Maya", partner_two: "Daniel", first_day: "2027-06-19", last_day: "2027-06-19", venue_name: "Wildflower Barn", address_visibility: "full", address: null, allow_rsvp_maybe: false, guest_modules: {}, default_locale: "en" },
    guest_page: {
      page: { template: onFile, welcome: { en: "We met at a small table." }, shuttle: onFile === "carton" ? SHUTTLE : null, palette: [] },
      moments: [{ id: "m", day: "2027-06-19", starts_at: "16:00", title: { en: "The vows" } }],
      faq: [],
      stays: [],
    },
    rsvp_form: { title: null, subtitle: null, label_attending: null, label_maybe: null, label_declined: null, published: true, opens_at: null, closes_at: null, ...rsvp },
  });
}

const bar = (page: Page) => page.getByRole("region", { name: "Preview" });

/** Nothing in the bar is cut or pushed out of the screen. */
async function expectWhole(text: Locator) {
  await expect(text).toBeInViewport({ ratio: 1 });
  expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
}

test("each look can be seen filled by a fictional couple, before anything is written or anyone invited", async ({ page, supabase }) => {
  ownContent(supabase as unknown as Supa, "classic");
  // Even the parts the couple turned off are part of the look.
  supabase.tables.weddings[0].guest_modules = { word: false, dress: false, faq: false };
  await page.goto("/guests/modules");

  await page.getByRole("link", { name: "See an example · Card" }).click();
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
  await expect(bar(page)).toContainText("Example");
  await expectWhole(bar(page).getByText("a fictional couple"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Margot\s*&\s*Arthur/);
  for (const id of ["s-mot", "s-weekend", "s-lieu", "s-tenue", "s-faq", "s-reponse"]) await expect(page.locator(`#${id}`)).toBeAttached();
  await expect(page.locator("#s-lieu")).toContainText("A shuttle leaves the centre of Aix");
  await expect(page.getByText("We met at a small table.")).toHaveCount(0);
  // No band in the page either: the bar says it all.
  await expect(page.locator(".ctn .band")).toHaveCount(0);
  await page.getByRole("button", { name: "Close the preview" }).click();
  await expect(page).toHaveURL(/\/guests\/modules$/);

  await page.getByRole("link", { name: "See an example · Medallion" }).click();
  await expect(page.locator(".mdl[data-ready]")).toBeAttached();
  for (const id of ["s-weekend", "s-lieu", "s-domaine", "s-tenue", "s-reponse"]) await expect(page.locator(`#${id}`)).toBeAttached();
  await expect(page.locator(".mdl .mdl-preview")).toHaveCount(0);
  await page.getByRole("button", { name: "Close the preview" }).click();

  await page.getByRole("link", { name: "See an example · Faire-part" }).click();
  await page.getByRole("button", { name: "See the rest" }).click();
  for (const name of ["Our word", "The programme", "The venue", "What to wear", "Questions", "Your reply"]) {
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator(".gh-demo")).toHaveCount(0);
});

test("their own page shows what they wrote and nothing else, with nobody on the guest list", async ({ page, supabase }) => {
  ownContent(supabase as unknown as Supa, "classic");
  await page.goto("/guests/modules");
  await page.getByRole("link", { name: "See with your details · Card" }).click();
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
  await expect(bar(page)).toContainText("nothing is saved");
  await expect(page.locator("#s-mot")).toContainText("We met at a small table.");
  // The look tried decides who reads the shuttle, not the one on file.
  await expect(page.locator("#s-lieu")).toContainText("Leaves the station at 3 pm.");
  // Left empty: not there, and no example in its place.
  await expect(page.locator("#s-tenue")).toHaveCount(0);
  await expect(page.locator("#s-faq")).toHaveCount(0);
  await expect(page.getByText(/Aix|olive/)).toHaveCount(0);

  // Replying goes to the end, writes nothing, and the calendar file is theirs.
  await page.locator("#s-reponse").getByRole("button", { name: "Declined" }).click();
  const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
  await rsvp.getByRole("button", { name: "OK", exact: true }).or(rsvp.getByRole("button", { name: /^Send/ })).click();
  const send = rsvp.getByRole("button", { name: /^Send/ });
  const calendar = rsvp.getByRole("link", { name: "Add to my calendar" });
  await expect(send.or(calendar)).toBeVisible();
  if (await send.isVisible()) await send.click();
  expect(decodeURIComponent((await calendar.getAttribute("href"))!)).toContain("The vows");
  expect(supabase.tables.rsvps).toHaveLength(3);
});

test("a look tried over the card look keeps the shuttle for those who come", async ({ page, supabase }) => {
  ownContent(supabase as unknown as Supa, "carton");
  await page.goto("/guest/preview?template=medallion");
  await expect(page.locator(".mdl[data-ready]")).toBeAttached();
  await expect(page.locator("#s-lieu")).toBeAttached();
  await expect(page.getByText("Leaves the station at 3 pm.")).toHaveCount(0);
});

for (const [when, dates, note] of [
  ["closed", { closes_at: "2026-01-02T00:00:00Z" }, "replies closed"],
  ["not open yet", { opens_at: "2099-01-02T00:00:00Z" }, "replies not open yet"],
  ["not published", { published: false }, "RSVP not published"],
] as const) {
  test(`replies ${when}: said in the bar, never in the page`, async ({ page, supabase }) => {
    ownContent(supabase as unknown as Supa, "medallion", dates);
    await page.goto("/guest/preview");
    await expect(page.locator(".mdl[data-ready]")).toBeAttached();
    await expectWhole(bar(page).getByText(note));
    await expect(bar(page).getByRole("link", { name: "Edit the dates" })).toHaveAttribute("href", "/guests/forms/form-rsvp");
    await expect(page.locator(".mdl").getByRole("link", { name: "Edit the dates" })).toHaveCount(0);
    await expect(page.locator(".mdl .mdl-preview")).toHaveCount(0);
  });
}

test("the page made for them opens under the preview's bar, not behind it", async ({ page, supabase }) => {
  ownContent(supabase as unknown as Supa, "carton");
  await page.goto("/guest/preview?template=provence");
  await expect(page.locator("iframe.prov-page").contentFrame().locator("#s-porte.fermee")).toBeVisible();
  await expectWhole(bar(page).getByText("nothing is saved"));

  const box = async (at: Locator) => (await at.boundingBox())!;
  const [over, frame] = [await box(bar(page)), await box(page.locator("iframe.prov-page"))];
  expect(frame.y).toBeCloseTo(over.y + over.height, 0);
  expect(frame.y + frame.height).toBeCloseTo(page.viewportSize()!.height, 0);
});

/** The organiser also helps with another wedding: a new tab knows neither. */
function secondWedding(supabase: Supa) {
  supabase.tables.weddings.push({ ...supabase.tables.weddings[0], id: "wedding-2", owner_id: "someone-else", partner_one: "Ines", partner_two: "Hugo", join_code: "OTHER" });
}

test("with two weddings, the preview's address asks which one, then opens that preview", async ({ page, supabase }) => {
  ownContent(supabase as unknown as Supa, "classic");
  secondWedding(supabase as unknown as Supa);
  await page.goto("/guest/preview?template=carton&from=%2Fguests%2Finvitation");
  await page.getByRole("button", { name: /Maya & Daniel/ }).click();
  await expect(page).toHaveURL(/\/guest\/preview\?template=carton&from=%2Fguests%2Finvitation$/);
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
  await expect(page.locator("#s-mot")).toContainText("We met at a small table.");
});

test("the example of a look needs no wedding chosen", async ({ page, supabase }) => {
  ownContent(supabase as unknown as Supa, "classic");
  secondWedding(supabase as unknown as Supa);
  await page.goto("/guest/preview?template=carton&sample=1");
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
});
