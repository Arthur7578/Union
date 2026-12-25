import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import type { FakeSupabase, Row } from "./support/fakeSupabase";

// Plan › Timeline (/plan/weekend), on a phone and on desktop. The fixture has
// one moment, the ceremony on Saturday June 19, 2027. Here: a delivery two
// days before and a teardown the day after, for organisers only. What reaches
// a guest is in guest-timeline.spec.ts, on a real database.

const moment = (id: string, day: string, title: string, extra: Row = {}): Row => ({
  id, wedding_id: "wedding-1", day, starts_at: null, day_part: null, title: { en: title }, place: null, note: null, icon: null,
  visibility: "organisers", duration_minutes: null, team_note: null, responsible: null, supplier_id: null,
  created_at: "2026-01-01T00:00:00Z", ...extra,
});

function seedTimeline(supabase: FakeSupabase) {
  supabase.tables.budget_suppliers = [
    { id: "s-fern", wedding_id: "wedding-1", name: "Fern Rentals", delivery_fee: null, services: [], created_at: "2026-01-01T00:00:00Z" },
  ];
  supabase.tables.guest_page_moments.push(
    moment("m-delivery", "2027-06-17", "Chairs delivered", {
      starts_at: "08:00:00", duration_minutes: 90, place: { en: "Service entrance" }, supplier_id: "s-fern", responsible: "Daniel", team_note: "Ring the bell twice",
    }),
    moment("m-dj", "2027-06-19", "DJ sets up", { starts_at: "14:00:00" }),
    moment("m-teardown", "2027-06-20", "Give the tables back", { day_part: "morning" }),
  );
}

const day = (page: Page, name: string) => page.getByRole("region", { name });
const view = (page: Page, name: string) => page.getByRole("group", { name: "What to show" }).getByRole("button", { name });
const pickDay = (page: Page, name: string) => page.getByRole("group", { name: "Day" }).getByRole("button", { name });
const sheet = (page: Page) => page.getByRole("dialog");
const rows = (supabase: FakeSupabase) => supabase.tables.guest_page_moments;
const inFrench = (page: Page) => page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);

test("the day picker shows the wedding's own days, and picking one shows that day", async ({ page, supabase }) => {
  seedTimeline(supabase);
  await page.goto("/plan/weekend");
  const picker = page.getByRole("group", { name: "Day" });
  await expect(picker.getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("region")).toHaveCount(3);

  await pickDay(page, "Thursday, June 17").click();
  await expect(pickDay(page, "Thursday, June 17")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region")).toHaveCount(1);
  await expect(day(page, "Thursday, June 17")).toContainText("Chairs delivered");

  await page.reload();
  await expect(page.getByRole("region")).toHaveCount(1);
  await pickDay(page, "All days").click();
  await expect(page.getByRole("region")).toHaveCount(3);
});

test("reads everything in order, the organisation alone, or what guests see", async ({ page, supabase }) => {
  seedTimeline(supabase);
  await page.goto("/plan/weekend");
  // The delivery does not move the wedding's dates.
  await expect(page.getByText("Your wedding: June 19, 2027")).toBeVisible();

  const delivery = day(page, "Thursday, June 17");
  await expect(delivery).toContainText("Guests don't see this day");
  for (const text of ["08:00", "to 09:30", "Service entrance", "Fern Rentals · Daniel", "Ring the bell twice", "Organisers only"])
    await expect(delivery).toContainText(text);
  const saturday = day(page, "Saturday, June 19").getByRole("listitem");
  await expect(saturday).toHaveText([/14:00.*DJ sets up.*Organisers only/, /16:30.*The ceremony.*Guests see it/]);

  await view(page, "Organisation").click();
  await expect(page.getByText("The ceremony")).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(3);

  await view(page, "Guests see").click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText("The ceremony");
  await expect(page).toHaveURL(/view=guests/);
});

test("adds a moment for organisers only unless told otherwise, with its end, vendor and person", async ({ page, supabase }) => {
  seedTimeline(supabase);
  await page.goto("/plan/weekend");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet(page).getByRole("button", { name: /^Organisers only/ })).toHaveAttribute("aria-pressed", "true");
  await expect(sheet(page).getByLabel("Note for guests")).toHaveCount(0);

  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet(page).getByRole("alert")).toHaveText("Say what happens.");

  await sheet(page).getByLabel("What", { exact: true }).fill("Party cleanup");
  await sheet(page).getByLabel("Day").fill("2027-06-21");
  await sheet(page).getByLabel("End", { exact: true }).fill("02:00");
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet(page).getByRole("alert")).toHaveText("An end needs a start.");
  await sheet(page).getByLabel("Start").fill("22:30");
  await expect(sheet(page).getByText("Ends the next day.")).toBeVisible();
  await sheet(page).getByLabel("Vendor").selectOption({ label: "Fern Rentals" });
  await sheet(page).getByLabel("Person in charge").fill("Maya");
  await sheet(page).getByLabel("Note for organisers").fill("Bin bags in the shed");
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();

  await expect(sheet(page)).toHaveCount(0);
  const monday = day(page, "Monday, June 21");
  await expect(monday).toContainText("Party cleanup");
  await expect(monday).toContainText("to 02:00 (next day)");
  await expect(page.getByText("Your wedding: June 19, 2027")).toBeVisible();
  expect(rows(supabase).at(-1)).toMatchObject({
    visibility: "organisers", day: "2027-06-21", starts_at: "22:30", duration_minutes: 210, title: { en: "Party cleanup" },
    supplier_id: "s-fern", responsible: "Maya", team_note: "Bin bags in the shed",
  });
});

test("showing a moment to guests says what they will read and what it does to the wedding's dates", async ({ page, supabase }) => {
  seedTimeline(supabase);
  await page.goto("/plan/weekend?view=organisers");
  await page.getByRole("button", { name: /Give the tables back/ }).click();
  await sheet(page).getByRole("button", { name: /^Guests see it/ }).click();
  await expect(sheet(page).getByText(/Never the end, the vendor, the person in charge or your own note/)).toBeVisible();
  await expect(sheet(page).getByText("For your guests, your wedding becomes: June 19 — 20, 2027.")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByText("Your wedding: June 19 — 20, 2027")).toBeVisible();
  // It left the organisation's side, so everything shows.
  await expect(view(page, "Everything")).toHaveAttribute("aria-pressed", "true");
  await expect(day(page, "Sunday, June 20")).toContainText("Guests see it");
  expect(rows(supabase).find((m) => m.id === "m-teardown")).toMatchObject({ visibility: "guests", day_part: "morning" });
});

test("says what a guests' moment says in the other language, or that it is not written there", async ({ page, supabase }) => {
  seedTimeline(supabase);
  Object.assign(rows(supabase)[0], { title: { en: "The ceremony", fr: "Le gâteau" }, place: { en: "Garden" } });
  await page.goto("/plan/weekend");
  await page.getByRole("button", { name: /The ceremony/ }).click();
  await expect(sheet(page).getByText("In Français: “Le gâteau”")).toBeVisible();
  await expect(sheet(page).getByText("In Français: not written yet. Guests see the text above instead.")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Close" }).click();
  // Organisers only: no guest to read it.
  await page.getByRole("button", { name: /DJ sets up/ }).click();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByText(/^In Français/)).toHaveCount(0);
});

test("deleting a guests' moment asks first, and says when no date is left", async ({ page, supabase }) => {
  await page.goto("/plan/weekend");
  await page.getByRole("button", { name: /The ceremony/ }).click();
  await sheet(page).getByRole("button", { name: "Delete this moment" }).click();
  await expect(sheet(page).getByRole("alertdialog")).toContainText("It also leaves your guests' page. Your guests will no longer see any wedding date.");
  await sheet(page).getByRole("button", { name: "Keep editing" }).click();
  expect(rows(supabase)).toHaveLength(1);

  await sheet(page).getByRole("button", { name: "Delete this moment" }).click();
  await sheet(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Nothing planned yet" })).toBeVisible();
  await expect(page.getByText("No wedding date yet")).toBeVisible();
  expect(rows(supabase)).toHaveLength(0);

  await view(page, "Organisation").click();
  await expect(page.getByRole("heading", { name: "Nothing behind the scenes yet" })).toBeVisible();
  await view(page, "Guests see").click();
  await expect(page.getByRole("heading", { name: "No programme for your guests yet" })).toBeVisible();
});

test("nothing typed is lost: closing asks, and a failed save keeps the form", async ({ page, context, supabase }) => {
  seedTimeline(supabase);
  await page.goto("/plan/weekend");
  await page.getByRole("button", { name: /DJ sets up/ }).click();
  await sheet(page).getByLabel("Person in charge").fill("Daniel");
  await page.keyboard.press("Escape");
  await expect(sheet(page).getByRole("alertdialog")).toContainText("Close without saving your changes?");
  await sheet(page).getByRole("button", { name: "Keep editing" }).click();

  let down = true;
  await context.route("**/rest/v1/guest_page_moments*", (route) =>
    down && route.request().method() !== "GET" ? route.abort() : route.fallback());
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("Not saved");
  await expect(sheet(page).getByLabel("Person in charge")).toHaveValue("Daniel");
  down = false;
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet(page)).toHaveCount(0);
  expect(rows(supabase).find((m) => m.id === "m-dj")).toMatchObject({ responsible: "Daniel" });
});

test("the programme editor and the timeline edit the same moment without undoing each other", async ({ page, context, supabase }) => {
  seedTimeline(supabase);
  // The programme is open in one tab…
  await page.goto("/guests/page-content");
  const programme = page.locator("#pc-weekend");
  await expect(programme.getByLabel("What")).toHaveValue("The ceremony");
  await expect(programme.getByLabel("What")).toHaveCount(1);

  // …while the timeline gives the same moment an end, a vendor and another hour.
  const other = await context.newPage();
  await other.goto("/plan/weekend");
  await other.getByRole("button", { name: /The ceremony/ }).click();
  await sheet(other).getByLabel("Start").fill("17:00");
  await sheet(other).getByLabel("End", { exact: true }).fill("18:00");
  await sheet(other).getByLabel("Vendor").selectOption({ label: "Fern Rentals" });
  await sheet(other).getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet(other)).toHaveCount(0);

  await programme.getByLabel("Where").fill("Under the oak");
  await programme.getByRole("button", { name: "Save", exact: true }).click();
  await expect(programme.getByRole("status")).toHaveText("Saved · your guests see it now");
  expect(rows(supabase).find((m) => m.id === "moment-ceremony")).toMatchObject({
    starts_at: "17:00", duration_minutes: 60, supplier_id: "s-fern", place: { en: "Under the oak" },
  });
  // The organisers' moments were neither shown there nor touched.
  expect(rows(supabase)).toHaveLength(4);
  expect(rows(supabase).filter((m) => m.visibility === "organisers")).toHaveLength(3);

  await page.reload();
  await expect(programme.getByText(/Also has details for organisers/)).toBeVisible();
});

test("says when the programme is off on the guests' page, and when it cannot load", async ({ page, context, supabase }) => {
  supabase.tables.weddings[0].guest_modules = { weekend: false };
  await page.goto("/plan/weekend?view=guests");
  await expect(page.getByText("The programme is turned off on your guests' page")).toBeVisible();

  let down = true;
  await context.route("**/rest/v1/guest_page_moments*", (route) => (down ? route.abort() : route.fallback()));
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "couldn't be loaded" })).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: /The ceremony/ })).toBeVisible();
});

test("in French, on a 320px phone, with a week of days", async ({ page, supabase }) => {
  seedTimeline(supabase);
  for (const d of ["15", "16", "18", "21"]) rows(supabase).push(moment(`m-${d}`, `2027-06-${d}`, `Jour ${d}`));
  await inFrench(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/plan/weekend");
  await expect(page.getByRole("heading", { name: "Déroulé" })).toBeVisible();
  await expect(page.getByText("Votre mariage : 19 juin 2027")).toBeVisible();
  await expect(page.getByRole("region")).toHaveCount(7);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: /The ceremony/ }).click();
  // Its title exists in English only: that is the language it is edited in.
  await expect(sheet(page).getByText("Vous écrivez en anglais.")).toBeVisible();
  await expect(sheet(page).getByLabel("Quoi")).toHaveValue("The ceremony");
  expect(await sheet(page).evaluate((d) => { const b = d.querySelector(".ds-sheet-body")!; return b.scrollWidth - b.clientWidth; })).toBeLessThanOrEqual(0);
});

// ---------- big steps, and what serves them ----------

/** A dinner guests see, and a caterer who serves it and the ceremony. */
function seedSteps(supabase: FakeSupabase) {
  seedTimeline(supabase);
  supabase.tables.guest_page_moments.push(
    moment("m-dinner", "2027-06-19", "Dinner", { starts_at: "20:00:00", visibility: "guests" }),
    moment("m-caterer", "2027-06-19", "Caterer arrives", { starts_at: "11:00:00" }),
  );
  supabase.tables.moment_steps = ["moment-ceremony", "m-dinner"].map((step_id) => ({ moment_id: "m-caterer", step_id, wedding_id: "wedding-1", to_review: false }));
}
const reading = (page: Page, name: string) => page.getByRole("navigation", { name: "How to read it" }).getByRole("link", { name });
const linksOf = (supabase: FakeSupabase, id: string) =>
  supabase.tables.moment_steps.filter((l) => l.moment_id === id).map((l) => [l.step_id, Boolean(l.to_review)]);

test("by the hour an action shows once with its steps; by step it shows under each", async ({ page, supabase }) => {
  seedSteps(supabase);
  await page.goto("/plan/weekend");
  await expect(page.getByRole("button", { name: /Caterer arrives/ })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Caterer arrives/ })).toContainText("→ The ceremony, Dinner");
  await expect(page.getByRole("button", { name: /16:30.*The ceremony/ })).toContainText("1 linked action");
  // What guests see says nothing of it.
  await view(page, "Guests see").click();
  await expect(page.getByText(/linked action/)).toHaveCount(0);

  await reading(page, "By step").click();
  await expect(page).toHaveURL(/by=step/);
  await expect(day(page, "The ceremony").getByRole("listitem")).toHaveText([/11:00.*Caterer arrives.*Also for: Dinner/]);
  await expect(day(page, "Dinner").getByRole("listitem")).toHaveText([/11:00.*Caterer arrives.*Also for: The ceremony/]);
  await expect(day(page, "Not linked to a step").getByRole("listitem")).toHaveText([/Chairs delivered/, /DJ sets up/, /Give the tables back/]);

  await page.reload();
  await expect(reading(page, "By step")).toHaveAttribute("aria-current", "page");
});

test("an action is added from its step, and linked to another one", async ({ page, supabase }) => {
  seedSteps(supabase);
  await page.goto("/plan/weekend?by=step");
  await page.getByRole("button", { name: "Add an action for The ceremony" }).click();
  const serves = sheet(page).getByRole("group", { name: "What it is for" });
  await expect(serves.getByRole("button", { name: "The ceremony" })).toHaveAttribute("aria-pressed", "true");
  await expect(sheet(page).getByLabel("Day")).toHaveValue("2027-06-19");
  await sheet(page).getByLabel("What", { exact: true }).fill("Set up the chairs");
  await sheet(page).getByLabel("Start").fill("13:30");
  await serves.getByRole("button", { name: "Dinner" }).click();
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();

  await expect(day(page, "The ceremony").getByRole("listitem")).toHaveText([/Caterer arrives/, /13:30.*Set up the chairs/]);
  await expect(day(page, "Dinner")).toContainText("Set up the chairs");
  const id = rows(supabase).at(-1)!.id as string;
  expect(linksOf(supabase, id)).toEqual([["moment-ceremony", false], ["m-dinner", false]]);

  await day(page, "Dinner").getByRole("button", { name: /Set up the chairs/ }).click();
  await serves.getByRole("button", { name: "Dinner" }).click();
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(day(page, "Dinner")).not.toContainText("Set up the chairs");
  expect(linksOf(supabase, id)).toEqual([["moment-ceremony", false]]);
});

test("a step that moves flags its actions, and moves none", async ({ page, supabase }) => {
  seedSteps(supabase);
  await page.goto("/plan/weekend");
  await page.getByRole("button", { name: /16:30.*The ceremony/ }).click();
  await sheet(page).getByLabel("Start").fill("15:00");
  await expect(sheet(page).getByText("1 linked action will be marked to review. It does not move.")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved. 1 linked action to review.")).toBeVisible();
  const caterer = page.getByRole("button", { name: /Caterer arrives/ });
  await expect(caterer).toContainText("To review");
  expect(rows(supabase).find((m) => m.id === "m-caterer")).toMatchObject({ starts_at: "11:00:00" });

  // Under the ceremony only: the dinner did not move.
  await reading(page, "By step").click();
  await expect(day(page, "The ceremony")).toContainText("To review");
  await expect(day(page, "Dinner")).not.toContainText("To review");

  await day(page, "The ceremony").getByRole("button", { name: /Caterer arrives/ }).click();
  await expect(sheet(page)).toContainText("The time of The ceremony has changed. Does this one still fit?");
  await sheet(page).getByRole("button", { name: "Still fits" }).click();
  await expect(sheet(page).getByText(/Does this one still fit/)).toHaveCount(0);
  await sheet(page).getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("To review")).toHaveCount(0);
  expect(linksOf(supabase, "m-caterer")).toEqual([["moment-ceremony", false], ["m-dinner", false]]);
});

test("the couple says what is a big step, both ways", async ({ page, supabase }) => {
  seedSteps(supabase);
  await page.goto("/plan/weekend?by=step");
  // A private moment becomes one.
  await page.getByRole("button", { name: /DJ sets up/ }).click();
  await sheet(page).getByLabel("Big step of the event").check();
  await expect(sheet(page).getByRole("group", { name: "What it is for" })).toHaveCount(0);
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(day(page, "DJ sets up")).toContainText("No linked action yet.");
  expect(rows(supabase).find((m) => m.id === "m-dj")).toMatchObject({ is_step: true, visibility: "organisers" });

  // One guests see no longer is, and lets go of its action.
  await page.getByRole("button", { name: "Edit Dinner" }).click();
  await sheet(page).getByLabel("Big step of the event").uncheck();
  await expect(sheet(page).getByText("No longer a big step: 1 action will be unlinked from it.")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(day(page, "Dinner")).toHaveCount(0);
  await expect(day(page, "Not linked to a step")).toContainText("Dinner");
  expect(rows(supabase).find((m) => m.id === "m-dinner")).toMatchObject({ is_step: false, visibility: "guests" });
  expect(linksOf(supabase, "m-caterer")).toEqual([["moment-ceremony", false]]);
});

test("deleting a step keeps its actions", async ({ page, supabase }) => {
  seedSteps(supabase);
  await page.goto("/plan/weekend?by=step");
  await page.getByRole("button", { name: "Edit Dinner" }).click();
  await sheet(page).getByRole("button", { name: "Delete this moment" }).click();
  await expect(sheet(page).getByRole("alertdialog")).toContainText("Its linked action stays.");
  await sheet(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(day(page, "Dinner")).toHaveCount(0);
  await expect(day(page, "The ceremony")).toContainText("Caterer arrives");
  await expect(day(page, "The ceremony")).not.toContainText("Also for");
});
