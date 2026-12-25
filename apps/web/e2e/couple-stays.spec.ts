import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import type { FakeSupabase, Row } from "./support/fakeSupabase";

// Stays, on a phone and on desktop. The fixture: Ana and Ben (Family) come,
// Farid (Friends) declined; Chloé (Friends, Family), David (Friends) and Eva
// have not replied. Here Ana and Ben are a couple with a son, Leo. Maya and
// Daniel, who are getting married, need a bed too: they count in "to house".

const place = (id: string, name: string, extra: Row = {}): Row => ({
  id, wedding_id: "wedding-1", name, note: null, price_note: null, status: null, capacity_people: null,
  capacity_rooms: 0, booked_rooms: 0, tone: "accent", sort_order: 0, created_at: `2026-01-01T00:00:0${id.length}Z`, ...extra,
});

test.beforeEach(({ supabase }) => {
  const { tables } = supabase;
  const ana = tables.guests.find((g) => g.id === "g-ana")!;
  tables.guests.push({ ...ana, id: "g-leo", first_name: "Leo", age_years: 6, guest_group: null, invite_token: "token-leo", seating_table_id: null });
  tables.rsvps.push({ id: "r-leo", guest_id: "g-leo", status: "attending", dietary_notes: null, message: null, responded_at: "2026-01-01T00:00:00Z" });
  tables.guest_relationships.push(
    { wedding_id: "wedding-1", from_guest: "g-ana", to_guest: "g-ben", kind: "partner_of" },
    { wedding_id: "wedding-1", from_guest: "g-ben", to_guest: "g-ana", kind: "partner_of" },
    { wedding_id: "wedding-1", from_guest: "g-ana", to_guest: "g-leo", kind: "parent_of" },
  );
  tables.room_blocks = [
    place("inn", "Wildflower Inn", { status: "Held", price_note: "$140 a night", capacity_people: 4, capacity_rooms: 12 }),
    place("home", "Grandma's house", { capacity_rooms: 3 }),
  ];
});

const where = (supabase: FakeSupabase, id: string) => {
  const g = supabase.tables.guests.find((x) => x.id === id)!;
  return g.own_lodging ? "own" : g.room_block_id;
};
const card = (page: Page, name: string) => page.getByRole("article", { name });
const row = (page: Page, name: RegExp) => page.getByRole("button", { name });
const inFrench = (page: Page) => page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);

test("houses a couple and their child in one go, listed under the place", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  await expect(page.getByText("0 people housed, 8 to house")).toBeVisible();
  await expect(page.getByText("Farid")).toHaveCount(0);

  await row(page, /^Ana Costa, Ben Martin and Leo Costa.*Family, 3 people/).click();
  await page.getByRole("button", { name: "Choose a place for 3 people" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Wildflower Inn/ }).click();

  await expect(card(page, "Wildflower Inn")).toContainText("3 of 4 people");
  await expect(card(page, "Wildflower Inn")).toContainText("Ana Costa, Ben Martin and Leo Costa");
  await expect(page.getByText("3 people housed, 5 to house")).toBeVisible();
  expect(["g-ana", "g-ben", "g-leo"].map((id) => where(supabase, id))).toEqual(["inn", "inn", "inn"]);
});

test("splits a household by unticking someone, and says where the others are", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  await row(page, /^Ana Costa, Ben Martin/).click();
  await page.getByRole("button", { name: "Choose a place for 3 people" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Leo Costa" }).click();
  await sheet.getByRole("button", { name: /^Wildflower Inn/ }).click();
  await expect(row(page, /^Leo Costa.*Ana and Ben at Wildflower Inn/)).toBeVisible();
  expect(where(supabase, "g-leo")).toBeNull();
  expect(where(supabase, "g-ana")).toBe("inn");
});

test("picks a whole group, and warns before a place holds too many", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  await page.getByRole("group", { name: "Filter by group" }).getByRole("button", { name: "Family" }).click();
  await page.getByRole("button", { name: "Select all (4)" }).click();
  await page.getByRole("group", { name: "Filter by group" }).getByRole("button", { name: "Friends" }).click();
  await row(page, /^David Okafor.*No reply yet/).click();
  await page.getByRole("button", { name: "Choose a place for 5 people" }).click();
  const inn = page.getByRole("dialog").getByRole("button", { name: /^Wildflower Inn/ });
  await expect(inn).toContainText("1 too many with them");
  await inn.click();
  await expect(card(page, "Wildflower Inn")).toContainText("1 too many");
  expect(where(supabase, "g-david")).toBe("inn");
  expect(where(supabase, "g-eva")).toBeNull();
});

test("someone who finds their own bed leaves the list, and can come back", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  await row(page, /^Eva Lindqvist/).click();
  await page.getByRole("button", { name: "Choose a place for 1 person" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Finding their own bed/ }).click();
  await expect(page.getByRole("heading", { name: "Finding their own bed (1)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "To house (7)" })).toBeVisible();
  expect(where(supabase, "g-eva")).toBe("own");

  await row(page, /^Eva Lindqvist/).click();
  await page.getByRole("dialog").getByRole("button", { name: "Back to the people to house" }).click();
  await expect(page.getByRole("heading", { name: "To house (8)" })).toBeVisible();
  expect(where(supabase, "g-eva")).toBeNull();
});

test("houses the couple like everyone else, first in the list", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  const couple = row(page, /^Maya and Daniel.*The couple/);
  await expect(page.getByRole("region").first()).toContainText("Maya and Daniel");
  await couple.click();
  await row(page, /^Eva Lindqvist/).click();
  await page.getByRole("button", { name: "Choose a place for 3 people" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Wildflower Inn/ }).click();
  await expect(card(page, "Wildflower Inn")).toContainText("3 of 4 people");
  await expect(card(page, "Wildflower Inn")).toContainText("Maya and Daniel");
  expect(where(supabase, "g-eva")).toBe("inn");
  expect(supabase.tables.couple_stays.map((c) => [c.partner, c.room_block_id])).toEqual([[1, "inn"], [2, "inn"]]);
  // Never an invented guest record.
  expect(supabase.tables.guests).toHaveLength(7);

  // One of them alone, then back after a reload.
  await page.getByRole("link", { name: "Manage Wildflower Inn" }).click();
  await row(page, /^Maya and Daniel/).click();
  await page.getByRole("dialog").getByRole("button", { name: "Maya" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Finding their own bed/ }).click();
  await expect(row(page, /^Maya/)).toBeVisible();
  await page.goto("/guests/stays");
  await expect(page.getByRole("heading", { name: "Finding their own bed (1)" })).toBeVisible();
  await expect(card(page, "Wildflower Inn")).toContainText("2 of 4 people");
  expect(supabase.tables.couple_stays.find((c) => c.partner === 2)).toMatchObject({ room_block_id: null, own_lodging: true });
});

test("shows every guest to house, however many", async ({ page, supabase }) => {
  const eva = supabase.tables.guests.find((g) => g.id === "g-eva")!;
  for (let i = 1; i <= 120; i++) supabase.tables.guests.push({ ...eva, id: `g-x${i}`, first_name: `Guest${i}`, last_name: "Extra", invite_token: `x${i}` });
  await page.goto("/guests/stays");
  await expect(row(page, /^Guest\d+ Extra/)).toHaveCount(120);
  await page.getByRole("searchbox", { name: "Search a guest" }).fill("chloe");
  await expect(row(page, /^Chloé Dubois/)).toBeVisible();
  await expect(row(page, /^Guest\d+ Extra/)).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search a guest" }).fill("");
  await page.getByRole("button", { name: "Select all (128)" }).click();
  await page.getByRole("button", { name: "Choose a place for 128 people" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Grandma's house/ }).click();
  await expect(page.getByText("Everyone has a place to sleep.")).toBeVisible();
  expect(supabase.tables.guests.filter((g) => g.room_block_id === "home")).toHaveLength(126);
});

test("a place is changed on its own page", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  await expect(card(page, "Wildflower Inn")).toContainText("On hold");
  await page.getByRole("link", { name: "Manage Grandma's house" }).click();
  await expect(page.getByText("Until now you had noted 3 rooms.")).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("Grandma Rose");
  await page.getByLabel("How many people can sleep there").fill("6");
  await page.getByRole("button", { name: "Confirmed" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Grandma Rose", level: 1 })).toBeVisible();
  expect(supabase.tables.room_blocks.find((r) => r.id === "home")).toMatchObject({ name: "Grandma Rose", capacity_people: 6, status: "confirmed", capacity_rooms: 3 });

  await page.getByRole("button", { name: "Add people" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: /^David Okafor/ }).click();
  await sheet.getByRole("button", { name: "Add 1 person" }).click();
  await expect(page.getByRole("heading", { name: "Who sleeps here (1)" })).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(card(page, "Grandma Rose")).toContainText("1 of 6 people");
  await expect(card(page, "Grandma Rose")).toContainText("Confirmed");
});

test("deleting a place asks first, and only from its page", async ({ page, supabase }) => {
  supabase.tables.guests.find((g) => g.id === "g-eva")!.room_block_id = "inn";
  await page.goto("/guests/stays");
  await expect(card(page, "Wildflower Inn").getByRole("button")).toHaveCount(0);
  await page.getByRole("link", { name: "Manage Wildflower Inn" }).click();
  await page.getByRole("button", { name: "Delete this place" }).click();
  const sheet = page.getByRole("dialog", { name: "Delete Wildflower Inn?" });
  await expect(sheet).toContainText("goes back to the people to house");
  await sheet.getByRole("button", { name: "Cancel" }).click();
  expect(supabase.tables.room_blocks).toHaveLength(2);

  await page.getByRole("button", { name: "Delete this place" }).click();
  await sheet.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "To house (8)" })).toBeVisible();
  await expect(card(page, "Wildflower Inn")).toHaveCount(0);
  expect(supabase.tables.room_blocks.map((r) => r.id)).toEqual(["home"]);
});

test("a guest who declined no longer takes a bed, and can be removed", async ({ page, supabase }) => {
  supabase.tables.guests.find((g) => g.id === "g-farid")!.room_block_id = "inn";
  await page.goto("/guests/stays");
  await expect(card(page, "Wildflower Inn")).toContainText("0 of 4 people");
  await page.getByRole("link", { name: "Manage Wildflower Inn" }).click();
  await page.getByRole("button", { name: "Remove Farid from here" }).click();
  await expect(page.getByText("No longer coming")).toHaveCount(0);
  expect(where(supabase, "g-farid")).toBeNull();
});

test("adds the first place, in French, with nothing left in English", async ({ page, supabase }) => {
  supabase.tables.room_blocks = [];
  await inFrench(page);
  await page.goto("/guests/stays");
  await expect(page.getByRole("heading", { name: "Hébergements", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Ajouter un lieu" }).click();
  await page.getByLabel("Nom", { exact: true }).fill("Hôtel des Pins");
  await page.getByRole("button", { name: "Option posée" }).click();
  await page.getByRole("button", { name: "Ajouter ce lieu" }).click();
  await expect(page.getByRole("heading", { name: "Hôtel des Pins", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Retour" }).click();
  await expect(card(page, "Hôtel des Pins")).toContainText("Option posée");
  await expect(page.locator("main")).not.toContainText(/Held|Stays|Assign|booked|Loading|Delete/);
  expect(supabase.tables.room_blocks[0]).toMatchObject({ name: "Hôtel des Pins", status: "option", capacity_people: null });
});

test("reads an old \"Held\" in French, and keeps the couple's own words until they pick", async ({ page, supabase }) => {
  supabase.tables.room_blocks[1].status = "Demander à Rose";
  await inFrench(page);
  await page.goto("/guests/stays");
  await expect(card(page, "Wildflower Inn")).toContainText("Option posée");
  await expect(card(page, "Grandma's house")).toContainText("Demander à Rose");
  await page.getByRole("link", { name: "Gérer Grandma's house" }).click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Enregistré.")).toBeVisible();
  expect(supabase.tables.room_blocks[1].status).toBe("Demander à Rose");
});

test("says so when a change is not saved, and keeps the pick", async ({ page, supabase }) => {
  await page.goto("/guests/stays");
  await row(page, /^Eva Lindqvist/).click();
  await page.route("**/rest/v1/guests?*", (route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 500, json: { message: "down" } }) : route.fallback()));
  await page.getByRole("button", { name: "Choose a place for 1 person" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Wildflower Inn/ }).click();
  await expect(page.getByText("That change wasn't saved. Try again.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a place for 1 person" })).toBeVisible();
  expect(where(supabase, "g-eva")).toBeNull();
});

test("offers to try again when the page cannot load", async ({ page }) => {
  let down = true;
  await page.route("**/rest/v1/room_blocks?*", (route) => (down ? route.fulfill({ status: 400, json: { message: "down" } }) : route.fallback()));
  await page.goto("/guests/stays");
  await expect(page.getByText("We couldn't load your stays.")).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(card(page, "Wildflower Inn")).toBeVisible();
});

test("the guest's record agrees with the page", async ({ page, supabase }) => {
  supabase.tables.guests.find((g) => g.id === "g-eva")!.own_lodging = true;
  await page.goto("/guests/g-eva");
  const lodging = page.getByLabel("Where they sleep");
  await expect(lodging).toHaveValue("own");
  await lodging.selectOption("Wildflower Inn");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => where(supabase, "g-eva")).toBe("inn");
});

test("nothing is wider than a 320px phone", async ({ page, supabase }) => {
  supabase.tables.room_blocks[0].name = "Chambres d'hôtes de La Rochefoucauld-Montmorency-Laval";
  supabase.tables.guests.find((g) => g.id === "g-eva")!.room_block_id = "inn";
  await inFrench(page);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/guests/stays", "/guests/stays?stay=inn", "/guests/stays?stay=new"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
});

// Before the web font arrives a phone shows its own, sometimes wider: "Ajouter
// des chambres" then stood 35px off the screen (seen in CI, one run in many).
test("a wider fallback font keeps a place within a 320px phone", async ({ page }) => {
  await inFrench(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/guests/stays?stay=inn");
  const add = page.getByRole("button", { name: "Ajouter des chambres" });
  await expect(add).toBeVisible();
  await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", monospace !important }' });
  const box = (await add.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
