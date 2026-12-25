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
