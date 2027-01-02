import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";

/**
 * The couple's guest page, made in order (#238): the look, then its content,
 * then a read as a guest. A part the look leaves out never disappears: it
 * stays in its place, marked hidden, with what was written in it.
 */

const parts = (page: Page) => page.getByRole("group", { name: "Your page, part by part" });
const part = (page: Page, name: string) => parts(page).getByRole("group", { name, exact: true });
const PARTS = [
  "The faire-part in its envelope",
  "Our word",
  "The programme",
  "The venue and getting there",
  "Travel & board",
  "What to wear",
  "Photos and details",
  "Questions",
];

const names = (page: Page) =>
  parts(page).getByRole("group").evaluateAll((rows) => rows.map((r) => r.getAttribute("aria-label")));

test("the look comes first, and a part it leaves out stays in place, marked hidden, its text kept", async ({ page, supabase }) => {
  supabase.tables.guest_pages = [{ wedding_id: "wedding-1", template: "classic", welcome: { en: "We met at a small table." } }];
  await page.goto("/guests/invitation");
  await page.getByRole("link", { name: /^Your guest page/ }).click();

  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "1. Choose the look",
    "2. Fill in your page",
    "3. Read it as a guest",
  ]);
  // Each look has its picture; what it leaves out is not said before it is picked.
  const looks = page.getByRole("radiogroup", { name: "The page's look" });
  await expect(looks).not.toContainText(/Doesn't show|hides|Our word/);
  await expect
    .poll(() => looks.locator("img").evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).naturalWidth > 0)))
    .toEqual([true, true, true]);

  expect(await names(page)).toEqual(PARTS);
  await expect(part(page, "Our word")).toContainText("Ready");
  await expect(part(page, "Photos and details")).toContainText("Hidden with the Faire-part look");

  await looks.getByRole("radio", { name: /^Medallion/ }).check();
  await expect(page.getByText("Look saved: guests see it now.")).toContainText(
    "Medallion hides: The faire-part in its envelope, Our word, and Travel & board. Your content is kept.",
  );
  // The same parts, in the same order.
  expect(await names(page)).toEqual(PARTS);
  await expect(part(page, "Our word")).toContainText("Hidden with the Medallion look");
  await expect(part(page, "Our word")).toContainText("Your content is kept.");
  await expect(part(page, "Our word").getByRole("switch")).toHaveCount(0);
  await expect(part(page, "The faire-part in its envelope")).toContainText("Hidden with the Medallion look");
  await expect(part(page, "Photos and details")).toContainText("Optional");

  // It still opens, says why guests don't see it, and holds the text.
  await page.getByRole("link", { name: "Edit · Our word" }).click();
  await expect(page.getByRole("note")).toHaveText(
    "Hidden with the Medallion look: your guests don't see it. What you write here is kept, and shows with Faire-part or Card.",
  );
  await expect(page.getByLabel("Your word to your guests")).toHaveValue("We met at a small table.");

  // Back to the first look: everything is there again.
  await page.getByRole("link", { name: "Change", exact: true }).click();
  await looks.getByRole("radio", { name: /^Faire-part/ }).check();
  await expect(part(page, "Our word")).toContainText("Ready");
  expect(supabase.tables.guest_pages[0]).toMatchObject({ template: "classic", welcome: { en: "We met at a small table." } });
});

test("the couple is led from one part to write to the next, and never loses what they typed", async ({ page, supabase }) => {
  supabase.tables.guest_pages = [{ wedding_id: "wedding-1", template: "classic" }];
  await page.goto("/guests/modules");
  await expect(page.getByTestId("page-progress")).toHaveText(
    "2 of 5 parts are ready. Still to write: Our word, What to wear, and Questions.",
  );
  await page.getByRole("link", { name: "Continue: Our word" }).click();

  // One part at a time, not the whole form.
  await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveCount(1);
  await page.getByLabel("Your word to your guests").fill("Hello all");
  const next = page.getByRole("link", { name: "Next: The programme" });
  await next.click();
  await expect(page.getByRole("alert").filter({ hasText: "You have changes that are not saved." })).toBeVisible();
  await expect(page).toHaveURL(/part=word$/);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved · your guests see it now")).toBeVisible();
  await expect(page.getByText("You have changes that are not saved.")).toHaveCount(0);
  await next.click();
  await expect(page).toHaveURL(/part=weekend$/);
  await expect(page.locator("#pc-weekend")).toBeVisible();
  await expect(page.locator("#pc-welcome")).toHaveCount(0);

  // The last part leads to the page as guests read it.
  await page.goto("/guests/page-content?part=faq");
  await expect(page.getByRole("link", { name: "See as a guest" })).toHaveAttribute("href", "/guest/preview");
  await page.getByRole("link", { name: "Back to your guest page" }).click();
  await expect(page.getByTestId("page-progress")).toContainText("3 of 5 parts are ready.");
  await expect(page.getByRole("link", { name: "Continue: What to wear" })).toBeVisible();
});

test("a part switched off is saved at once, and is no longer asked for", async ({ page, context, supabase }) => {
  await page.goto("/guests/modules");
  await part(page, "Questions").getByRole("switch").click();
  await expect(part(page, "Questions")).toContainText("Off · not visible");
  await expect.poll(() => supabase.tables.weddings[0].guest_modules).toEqual({ faq: false });
  await expect(page.getByTestId("page-progress")).not.toContainText("Questions");

  // A change that cannot be saved is undone, and said.
  await context.route("**/rest/v1/weddings*", (route) => (route.request().method() === "PATCH" ? route.abort() : route.fallback()));
  await part(page, "Our word").getByRole("switch").click();
  await expect(page.getByText("Couldn't save your settings.")).toBeVisible();
  await expect(part(page, "Our word").getByRole("switch")).toHaveAttribute("aria-checked", "true");
});

test("on the page that lists every part, a hidden one keeps its place, folded with why", async ({ page, supabase }) => {
  supabase.tables.guest_pages = [{ wedding_id: "wedding-1", template: "medallion", welcome: { en: "Hello all" } }];
  await page.goto("/guests/page-content");
  const word = page.getByRole("region", { name: "Our word", exact: true });
  await expect(word).toContainText("Hidden with the Medallion look");
  await expect(word.getByLabel("Your word to your guests")).toBeHidden();
  await word.getByText("See and edit anyway").click();
  await expect(word.getByLabel("Your word to your guests")).toHaveValue("Hello all");
  await expect(page.locator("#pc-medallion")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the looks are told apart by what they do, in French, and the card's editor says « vous »", async ({ page }) => {
  await page.context().addCookies([{ name: "union.locale", value: "fr", url: "http://127.0.0.1" }]);
  await page.goto("/guests/modules");
  const looks = page.getByRole("radiogroup", { name: "L'allure de la page" });
  await expect(looks.getByRole("radio", { name: /^Médaillon La date se forme/ })).toBeVisible();
  await expect(looks).not.toContainText(/création de|Ne montre pas/);
  await expect(looks.getByRole("link", { name: "Voir un exemple · Médaillon" })).toHaveAttribute("href", "/guest/preview?template=medallion&sample=1");
  await expect(looks.getByRole("link", { name: "Voir avec vos infos · Médaillon" })).toHaveAttribute("href", "/guest/preview?template=medallion");
  await page.goto("/guests/faire-part");
  await expect(page.getByLabel("Langue que vous écrivez")).toBeAttached();
  await expect(page.getByText(/Cliquez sur un champ/)).toBeVisible();
});

test("a page made for this wedding is listed with the looks, and only for it", async ({ page, supabase }) => {
  await page.goto("/guests/modules");
  const looks = page.getByRole("radiogroup", { name: "The page's look" });
  await expect(looks.getByRole("radio", { name: /^Card/ })).toBeEnabled();
  await expect(looks.getByRole("radio", { name: /^Provence/ })).toHaveCount(0);

  // Offered to the wedding it was made for, whatever the look on file.
  supabase.tables.guest_pages = [{ wedding_id: "wedding-1", template: "carton", bespoke_template: "provence" }];
  await page.reload();
  const provence = looks.getByRole("radio", { name: /^Provence/ });
  await expect(provence).not.toBeChecked();
  await expect(looks.getByRole("radio", { name: /^Card/ })).toBeChecked();
  await expect
    .poll(() => looks.locator("img").evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).naturalWidth > 0)))
    .toEqual([true, true, true, true]);
  await expect(page.getByTestId("page-progress")).toBeVisible();
  await provence.check();
  await expect.poll(() => supabase.tables.guest_pages[0].template).toBe("provence");
  // It draws none of the parts: none is said to be ready.
  await expect(page.getByTestId("page-progress")).toHaveCount(0);

  // Trying another look does not lose the way back, even on a later visit.
  await looks.getByRole("radio", { name: /^Card/ }).check();
  await expect.poll(() => supabase.tables.guest_pages[0].template).toBe("carton");
  await page.reload();
  await expect(looks.getByRole("radio", { name: /^Card/ })).toBeChecked();
  await expect(provence).toBeEnabled();

  // It is theirs: there is no fictional couple to show it with.
  await expect(looks.getByRole("link", { name: "See an example · Card" })).toBeVisible();
  await expect(looks.getByRole("link", { name: "See an example · Provence" })).toHaveCount(0);
  await expect(looks.getByRole("link", { name: "See with your details · Provence" })).toHaveAttribute("href", "/guest/preview?template=provence");
});
