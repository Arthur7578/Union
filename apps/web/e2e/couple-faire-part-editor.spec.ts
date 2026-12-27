import type { Page } from "@playwright/test";
import { expectCardFitsAndReadable } from "./support/cardLayout";
import { expect, test } from "./support/organiser";

/**
 * The invitation card editor (/guests/faire-part), on a phone and on a desktop,
 * against the fake Supabase (see support/fakeSupabase.ts): what the couple
 * sees, types and saves. The real database, and what a guest then reads, are
 * covered by couple-faire-part.spec.ts and guest-faire-part.spec.ts. The
 * translate route is answered here by the spec, so no model is ever called.
 */

/** The editor's own language tabs (the app has another Français button, in its footer). */
const writing = (page: Page, language: "English" | "Français") =>
  page.getByRole("group", { name: "Language you are writing" }).getByRole("button", { name: language, exact: true });

const front = (page: Page) => page.locator(".fp-preview .recto");
const back = (page: Page) => page.locator(".fp-preview .verso");

/** The couple's wedding, as the fake holds it. */
type Supa = { tables: Record<string, Array<Record<string, unknown>>> };
const weddingRow = (supabase: Supa) => supabase.tables.weddings[0];
const inProvence = { address_visibility: "area", address_area: "Provence", address_country: "France" };

/** Answers /api/translate with "TR: <source>" for every line asked, and records the requests. */
async function translateEverything(page: Page) {
  const requests: Array<{ from: string; to: string; items: Array<{ id: string; text: string }> }> = [];
  await page.route("**/api/translate", async (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const translations = Object.fromEntries(body.items.map((i: { id: string; text: string }) => [i.id, `TR: ${i.text}`]));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ translations }) });
  });
  return requests;
}

async function translateFails(page: Page) {
  await page.route("**/api/translate", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Automatic translation isn't configured for this deployment." }),
    }),
  );
}

test("untouched, the preview shows the default wording with the wedding's own details", async ({ page, supabase }) => {
  Object.assign(weddingRow(supabase), inProvence);
  await page.goto("/guests/faire-part");

  await expect(front(page)).toContainText("Maya");
  await expect(front(page)).toContainText("are delighted to invite you to celebrate their wedding");
  await expect(front(page).locator(".when")).toHaveText("June 19, 2027");
  await expect(front(page).locator(".where")).toHaveText("In Provence ♡");
  await expect(back(page)).toContainText("Lea,");
  await expect(back(page)).toContainText("in Provence, on June 19, 2027, to celebrate our wedding and share a day of celebration");
  await expect(back(page)).toContainText("Maya & Daniel");
});

test("the French tab previews the French default wording", async ({ page, supabase }) => {
  Object.assign(weddingRow(supabase), inProvence);
  await page.goto("/guests/faire-part");

  await writing(page, "Français").click();
  await expect(front(page)).toContainText("ont la joie de t'inviter à célébrer leur mariage");
  await expect(front(page).locator(".where")).toHaveText("En Provence ♡");
  await expect(back(page)).toContainText("en Provence, le 19 juin 2027, pour célébrer notre mariage et partager une journée de fête");
});

test("the place follows what the address visibility lets a guest read", async ({ page, supabase }) => {
  const wedding = weddingRow(supabase);
  const partial = { address_visibility: "partial", address_city: "Trets", address_postal_code: "13530", address_country: "France" };

  Object.assign(wedding, partial);
  await page.goto("/guests/faire-part");
  await expect(front(page).locator(".where")).toHaveText("In Trets ♡");
  await expect(back(page)).toContainText("in Trets, on June 19, 2027");

  // Hidden: nothing about the place, neither on the front nor in the sentence.
  Object.assign(wedding, { address_visibility: "hidden" });
  await page.reload();
  await expect(front(page).locator(".where")).toHaveCount(0);
  await expect(back(page)).toContainText("to see you on June 19, 2027, to celebrate");
  await expect(back(page)).not.toContainText("Trets");
  await expect(back(page)).not.toContainText("Provence");
});

test("writing a line changes the preview as it is typed, and going back to the default undoes it", async ({ page }) => {
  await page.goto("/guests/faire-part");

  const greeting = page.getByLabel("Greeting");
  await greeting.fill("Dear {{guest_first_name}}, welcome");
  await expect(back(page)).toContainText("Dear Lea, welcome");

  await page.getByRole("button", { name: "Back to the default" }).click();
  await expect(greeting).toHaveValue("");
  await expect(back(page)).toContainText("Lea,");
  await expect(back(page)).not.toContainText("welcome");
});

test("a field is inserted into the line being written, where the cursor is", async ({ page }) => {
  await page.goto("/guests/faire-part");

  const closing = page.getByLabel("Sign-off");
  await closing.fill("Love, !");
  await closing.focus();
  await closing.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(6, 6));
  await page.getByRole("button", { name: "{{couple}}" }).click();
  await expect(closing).toHaveValue("Love, {{couple}}!");
  await expect(back(page)).toContainText("Love, Maya & Daniel!");
});

test("a name that is not a field is flagged", async ({ page }) => {
  await page.goto("/guests/faire-part");
  await page.getByLabel("Signature").fill("{{nope}}");
  await expect(page.getByText("Not a field: nope")).toBeVisible();
});

test("an optional part [ … ] appears when its field has a value and disappears when it has none", async ({ page, supabase }) => {
  const wedding = weddingRow(supabase);
  Object.assign(wedding, inProvence);
  await page.goto("/guests/faire-part");

  await page.getByLabel("Invitation", { exact: true }).fill("Join us[ in {{area}}] for a party.");
  await expect(back(page)).toContainText("Join us in Provence for a party.");

  Object.assign(wedding, { address_visibility: "hidden" });
  await page.reload();
  await page.getByLabel("Invitation", { exact: true }).fill("Join us[ in {{area}}] for a party.");
  await expect(back(page)).toContainText("Join us for a party.");
});

test("the group link preview greets no one by name", async ({ page }) => {
  await page.goto("/guests/faire-part");
  await page.getByLabel("Previewed as").selectOption("group");
  await expect(page.locator(".fp-preview .greet")).toHaveCount(0);
  await expect(back(page).locator("p").first()).toContainText("There are moments");
});

test("saving translates what was written into the other language, flagged Auto, and keeps it", async ({ page, supabase }) => {
  const requests = await translateEverything(page);
  await page.goto("/guests/faire-part");

  await page.getByLabel("Greeting").fill("Dear {{guest_first_name}}, welcome");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByRole("status")).toContainText("1 line translated automatically");
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ from: "en", to: "fr", items: [{ id: "greeting", text: "Dear {{guest_first_name}}, welcome" }] });
  expect(weddingRow(supabase).faire_part_copy).toEqual({
    greeting: { en: "Dear {{guest_first_name}}, welcome", fr: "TR: Dear {{guest_first_name}}, welcome", $auto: ["fr"] },
  });

  // In French the translated line is badged for review.
  await writing(page, "Français").click();
  await expect(page.getByLabel("Greeting")).toHaveValue("TR: Dear {{guest_first_name}}, welcome");
  await expect(page.getByText("Auto", { exact: true })).toBeVisible();
});

test("when the translation fails, the wording is still saved and the couple is told what guests will see", async ({ page, supabase }) => {
  await translateFails(page);
  await page.goto("/guests/faire-part");

  await page.getByLabel("Greeting").fill("Dear {{guest_first_name}}, welcome");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByRole("status")).toContainText("Saved, but the automatic translation did not work");
  await expect(page.getByRole("status")).toContainText("default wording");
  expect(weddingRow(supabase).faire_part_copy).toEqual({ greeting: { en: "Dear {{guest_first_name}}, welcome" } });
});

test("a translation that alters a field is not used, and the couple is told", async ({ page, supabase }) => {
  await page.route("**/api/translate", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ translations: { greeting: "Cher {{prénom_invité}}, bienvenue" } }),
    }),
  );
  await page.goto("/guests/faire-part");

  await page.getByLabel("Greeting").fill("Dear {{guest_first_name}}, welcome");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByRole("status")).toContainText("1 translation was not used because it changed a {{field}}");
  // Only what the couple wrote is stored: French keeps the default greeting rather than losing it on the card.
  expect(weddingRow(supabase).faire_part_copy).toEqual({ greeting: { en: "Dear {{guest_first_name}}, welcome" } });
});

test("a second save does not translate again a line that has not changed", async ({ page }) => {
  const requests = await translateEverything(page);
  await page.goto("/guests/faire-part");

  await page.getByLabel("Greeting").fill("Dear {{guest_first_name}}, welcome");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("translated automatically");

  await page.getByLabel("Sign-off").fill("Love,");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("1 line translated automatically");
  expect(requests.map((r) => r.items.map((i) => i.id))).toEqual([["greeting"], ["closing"]]);
});

test("the Translate button fills the other language from the one on screen", async ({ page }) => {
  await translateEverything(page);
  await page.goto("/guests/faire-part");

  await page.getByRole("button", { name: "Translate into Français" }).click();
  await expect(page.getByRole("status")).toContainText("Change a line in English first");

  await page.getByLabel("Sign-off").fill("Love,");
  await page.getByRole("button", { name: "Translate into Français" }).click();
  // It moves to French, where the line is filled and badged.
  await expect(page.getByLabel("Sign-off")).toHaveValue("TR: Love,");
  await expect(page.getByText("Auto", { exact: true })).toBeVisible();
});

test("the Translate button says why when the translation is not available", async ({ page }) => {
  await translateFails(page);
  await page.goto("/guests/faire-part");

  await page.getByLabel("Sign-off").fill("Love,");
  await page.getByRole("button", { name: "Translate into Français" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Automatic translation" })).toContainText("isn't configured");
});

test("a wedding over several days: the programme's last day shows on the card", async ({ page, supabase }) => {
  supabase.tables.guest_page_moments.push({
    id: "moment-brunch",
    wedding_id: weddingRow(supabase).id,
    day: "2027-06-21",
    starts_at: "11:00:00",
    title: { en: "Brunch" },
    place: null,
    note: null,
  });
  await page.goto("/guests/faire-part");
  await expect(front(page).locator(".when")).toHaveText("June 19 — 21, 2027");
  await expect(back(page)).toContainText("from June 19 to 21, 2027");
  await expect(back(page)).toContainText("three days of celebration");
});

test("a moment is set at an exact hour or in a part of the day", async ({ page, supabase }) => {
  await page.goto("/guests/page-content");
  const programme = page.locator("#pc-weekend");
  const saved = programme.getByRole("status");
  const row = () => supabase.tables.guest_page_moments[0];

  // An exact hour, as before.
  await expect(programme.getByLabel("When")).toHaveValue("");
  await expect(programme.getByLabel("Time")).toHaveValue("16:30");

  // The afternoon instead: the hour is no longer asked, nor kept.
  await programme.getByLabel("When").selectOption({ label: "In the afternoon" });
  await expect(programme.getByLabel("Time")).toHaveCount(0);
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect(saved).toHaveText("Saved · your guests see it now");
  expect(row()).toMatchObject({ day_part: "afternoon", starts_at: null });

  // Or two parts in a row, for a brunch that lasts.
  await programme.getByLabel("When").selectOption({ label: "In the morning and afternoon" });
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => row().day_part).toBe("morning_afternoon");
  await programme.getByLabel("When").selectOption({ label: "In the afternoon" });
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => row().day_part).toBe("afternoon");

  // Found again on the next visit, and back to an hour.
  await page.reload();
  await expect(programme.getByLabel("When")).toHaveValue("afternoon");
  await programme.getByLabel("When").selectOption({ label: "Exact time" });
  await programme.getByLabel("Time").fill("18:30");
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect(saved).toHaveText("Saved · your guests see it now");
  expect(row()).toMatchObject({ day_part: null, starts_at: "18:30" });
});

test("a change made while the programme is being saved is kept", async ({ page, context, supabase }) => {
  await page.goto("/guests/page-content");
  const programme = page.locator("#pc-weekend");
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await context.route("**/rest/v1/guest_page_moments*", async (route) => {
    if (route.request().method() !== "GET") await held;
    await route.fallback();
  });
  await programme.getByLabel("When").selectOption({ label: "In the morning and afternoon" });
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await programme.getByLabel("When").selectOption({ label: "In the afternoon" });
  answer();
  await expect(programme.getByRole("status")).toHaveText("Saved · your guests see it now");
  await expect(programme.getByLabel("When")).toHaveValue("afternoon");
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => supabase.tables.guest_page_moments[0].day_part).toBe("afternoon");
});

test("the dates are set in the programme only: the settings ask for none, and a moment needs a day", async ({ page, supabase }) => {
  await page.goto("/account/wedding");
  await expect(page.getByRole("textbox", { name: "Venue" })).toBeVisible();
  await expect(page.getByLabel("Wedding date")).toHaveCount(0);
  await expect(page.getByLabel("Last day (optional)")).toHaveCount(0);
  // The settings header shows the range the programme gives.
  await expect(page.getByText("June 19, 2027 · Wildflower Barn")).toBeVisible();

  await page.goto("/guests/page-content");
  const programme = page.locator("#pc-weekend");
  await programme.getByRole("button", { name: "+ Add a moment" }).click();
  await programme.getByLabel("Day").last().fill("");
  await programme.getByLabel("What").last().fill("Brunch");
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect(programme.getByText("Every moment needs a day.")).toBeVisible();
  expect(supabase.tables.guest_page_moments).toHaveLength(1);
});

test("the invitation card is reached from the guest page, and stays there, said to be hidden, under the looks that leave it out", async ({ page, supabase }) => {
  await page.goto("/guests/invitation");
  await page.getByRole("link", { name: /^Your guest page/ }).click();
  await page.getByRole("link", { name: "Edit · The faire-part in its envelope" }).click();
  await expect(page).toHaveURL(/\/guests\/faire-part$/);
  await expect(page.getByLabel("Greeting")).toBeVisible();
  await expect(page.getByText("Look: Faire-part")).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);

  // The other looks open on a cover of their own: the card is hidden, not gone.
  for (const [template, name] of [["medallion", "Medallion"], ["carton", "Card"]]) {
    supabase.tables.guest_pages = [{ wedding_id: weddingRow(supabase).id, template }];
    await page.goto("/guests/page-content");
    const card = page.getByRole("link", { name: /^The faire-part in its envelope/ });
    await expect(card).toContainText(`Hidden with the ${name} look`);
    await expect(card).toContainText("What you write here is kept, and shows with Faire-part.");
    await card.click();
    await expect(page.getByRole("note")).toContainText(`Hidden with the ${name} look`);
    await expect(page.getByLabel("Greeting")).toBeVisible();
  }
});

const tooLongBack = "The back of the card is too long";
const tooLongFront = "The front of the card is too long";

test("a line somewhat longer than the default still fits the card, by setting the text smaller", async ({ page }) => {
  await page.goto("/guests/faire-part");
  const defaultFont = () => back(page).locator("p").nth(1).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await defaultFont();

  await page.getByLabel("Invitation", { exact: true }).fill(
    "We would be so happy to see you for our wedding. There will be a short ceremony, an aperitif in the garden, a long dinner, dancing until the early hours and a brunch the next day for everyone who stays.",
  );
  await expect(back(page)).toContainText("a brunch the next day");
  await expect(page.getByText(tooLongBack)).toHaveCount(0);
  await expectCardFitsAndReadable(page, { side: ".fp-preview .verso", minFont: 8 });
  // Smaller than before, since there is more to fit in the same card.
  expect(await defaultFont()).toBeLessThan(before);
});

test("a back that cannot fit, even at the smallest size, is flagged, and shortening it clears the flag", async ({ page }) => {
  await page.goto("/guests/faire-part");
  await expect(page.getByText(tooLongBack)).toHaveCount(0);

  // Each line is capped at 600 characters; three of them at the cap is more than the card can hold.
  const long = "We would be so happy to see you for a very long weekend with all our family. ".repeat(8);
  for (const line of ["Opening", "Invitation", "Hope"]) await page.getByLabel(line, { exact: true }).fill(long);
  await expect(page.getByText(tooLongBack)).toBeVisible();

  await page.getByLabel("Invitation", { exact: true }).fill("We would be so happy to see you.");
  await page.getByLabel("Opening", { exact: true }).fill("A few words.");
  await page.getByLabel("Hope", { exact: true }).fill("We hope you can come.");
  await expect(page.getByText(tooLongBack)).toHaveCount(0);
});

test("a front that cannot fit is flagged too", async ({ page }) => {
  await page.goto("/guests/faire-part");
  await expect(page.getByText(tooLongFront)).toHaveCount(0);

  await page.getByLabel("Under your names").fill("are delighted to invite you, with all their love and all their friends, to celebrate their wedding. ".repeat(4));
  await expect(page.getByText(tooLongFront)).toBeVisible();

  await page.getByRole("button", { name: "Back to the default" }).first().click();
  await expect(page.getByText(tooLongFront)).toHaveCount(0);
});
