import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import type { FakeSupabase, Row } from "./support/fakeSupabase";
import { handleStayRooms } from "./support/stays";

// The rooms and beds of a place, on a phone and on desktop. Ana and Ben are a
// couple with a son, Leo; the three and David are in the house. Eva and Chloé
// are still to house, Farid declined.

const HOUSE = "/guests/stays?stay=house";
const stay = (id: string, name: string, capacity: number | null): Row => ({
  id, wedding_id: "wedding-1", name, note: null, price_note: null, status: null, capacity_people: capacity,
  capacity_rooms: 0, booked_rooms: 0, tone: "accent", sort_order: 0, created_at: `2026-01-01T00:00:0${id.length}Z`,
});
const room = (id: string, name: string, n: number, extra: Row = {}): Row => ({ id, name, room_block_id: "house", wedding_id: "wedding-1", note: null, sort_order: n, created_at: "2026-01-01T00:00:00Z", ...extra });
const bed = (id: string, room_id: string, kind: string, sleeps: number, n = 1): Row => ({ id, room_id, kind, sleeps, wedding_id: "wedding-1", sort_order: n, created_at: "2026-01-01T00:00:00Z" });

test.beforeEach(({ supabase }) => {
  handleStayRooms(supabase);
  const { tables } = supabase;
  const ana = tables.guests.find((g) => g.id === "g-ana")!;
  tables.guests.push({ ...ana, id: "g-leo", first_name: "Leo", age_years: 6, guest_group: null, invite_token: "token-leo", seating_table_id: null });
  tables.rsvps.push({ id: "r-leo", guest_id: "g-leo", status: "attending", dietary_notes: null, message: null, responded_at: "2026-01-01T00:00:00Z" });
  tables.guest_relationships.push(
    { wedding_id: "wedding-1", from_guest: "g-ana", to_guest: "g-ben", kind: "partner_of" },
    { wedding_id: "wedding-1", from_guest: "g-ben", to_guest: "g-ana", kind: "partner_of" },
    { wedding_id: "wedding-1", from_guest: "g-ana", to_guest: "g-leo", kind: "parent_of" },
  );
  tables.room_blocks = [stay("inn", "Wildflower Inn", 4), stay("house", "Family house", 9)];
  for (const g of tables.guests) if (["g-ana", "g-ben", "g-leo", "g-david"].includes(g.id!)) g.room_block_id = "house";
});

/** Blue: a double and a single bed. Attic: two single beds. */
const furnish = ({ tables }: FakeSupabase) => {
  tables.stay_rooms = [room("blue", "Blue room", 1), room("attic", "Attic", 2, { note: "Steep stairs" })];
  tables.stay_beds = [bed("b-double", "blue", "double", 2), bed("b-single", "blue", "single", 1, 2), bed("a-1", "attic", "single", 1), bed("a-2", "attic", "single", 1, 2)];
};
const spot = (supabase: FakeSupabase, id: string) => {
  const g = supabase.tables.guests.find((x) => x.id === id)!;
  return [g.room_block_id, g.stay_room_id, g.stay_bed_id];
};
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const tap = (page: Page, name: string | RegExp) => page.getByRole("dialog").getByRole("button", { name, exact: typeof name === "string" }).click();
const inFrench = (page: Page) => page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);

test("describes a ten-room house in one go", async ({ page, supabase }) => {
  await page.goto(HOUSE);
  await expect(page.getByText("Optional. Describe the rooms")).toBeVisible();
  await expect(page.getByText("4 of 9 people")).toBeVisible();
  await page.getByRole("button", { name: "Add rooms" }).click();
  const sheet = page.getByRole("dialog", { name: "New room" });
  await expect(sheet.getByLabel("Room name")).toHaveValue("Room 1");

  // Eight alike, then two others without leaving the sheet.
  await tap(page, "Add: double bed");
  for (let i = 0; i < 7; i++) await tap(page, "More: Rooms like this one");
  await expect(sheet.getByText("Room 1 to Room 8")).toBeVisible();
  await tap(page, "Add, then next");
  await expect(sheet.getByText("8 rooms added.")).toBeVisible();
  await expect(sheet.getByLabel("Room name")).toHaveValue("Room 9");
  await tap(page, "Add: bunk bed");
  await tap(page, "Add: baby cot");
  await expect(sheet.getByText("Sleeps 3 people")).toBeVisible();
  await tap(page, "Add, then next");
  await sheet.getByLabel("Room name").fill("Attic");
  await tap(page, "Add: other bed");
  await tap(page, "More: People in other bed");
  await tap(page, "Add and close");

  await expect(page.getByRole("heading", { name: "Rooms (10)" })).toBeVisible();
  await expect(region(page, "Room 9")).toContainText("0 of 3 people · 1 bunk bed, 1 baby cot");
  // Two facts: the beds (16 + 3 + 2) go beyond the 9 typed, which still counts.
  await expect(page.getByText("4 of 9 people")).toBeVisible();
  await expect(page.getByText("Beds described for 21 people, 12 more than your total of 9")).toBeVisible();
  expect(supabase.tables.room_blocks.find((r) => r.id === "house")!.capacity_people).toBe(9);
  expect(supabase.tables.stay_rooms.map((r) => r.name)).toEqual(["Room 1", "Room 2", "Room 3", "Room 4", "Room 5", "Room 6", "Room 7", "Room 8", "Room 9", "Attic"]);
  expect(new Set(supabase.tables.stay_beds.map((b) => b.id)).size).toBe(11);
  await page.reload();
  await expect(page.getByText("4 of 9 people")).toBeVisible();
});

test("a single bed is one person, a double bed one or two", async ({ page, supabase }) => {
  furnish(supabase);
  await page.goto(HOUSE);
  await page.getByRole("button", { name: "Edit Blue room" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("group", { name: "People in single bed" })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "More: People in double bed" })).toBeDisabled();
  await expect(sheet.getByText("Sleeps 3 people")).toBeVisible();
  await expect(sheet.getByText("Set it to 1 if one person has it to themselves.")).toBeVisible();
  await tap(page, "Fewer: People in double bed");
  await expect(sheet.getByText("Sleeps 2 people")).toBeVisible();
  await tap(page, "Save");
  await expect(region(page, "Blue room")).toContainText("0 of 2 people · 1 double bed, 1 single bed");
  expect(supabase.tables.stay_beds.find((b) => b.id === "b-double")!.sleeps).toBe(1);
});

test("gives the couple their room and bed, and keeps them in the house when it goes", async ({ page, supabase }) => {
  furnish(supabase);
  await page.goto(HOUSE);
  await page.getByRole("button", { name: "Put people in Blue room" }).click();
  await tap(page, /^Maya and Daniel.*The couple/);
  await tap(page, "Add 2 people");
  const couple = region(page, "Blue room").getByRole("button", { name: /^Maya and Daniel/ });
  await couple.click();
  await tap(page, /^Double bed.*2 beds left/);
  await expect(couple).toContainText("Double bed");
  await expect(page.getByText("6 of 9 people")).toBeVisible();
  expect(supabase.tables.couple_stays.map((c) => [c.partner, c.room_block_id, c.stay_room_id, c.stay_bed_id])).toEqual([[1, "house", "blue", "b-double"], [2, "house", "blue", "b-double"]]);

  await page.getByRole("button", { name: "Edit Blue room" }).click();
  await tap(page, "Delete this room");
  await tap(page, "Delete");
  await expect(page.getByRole("heading", { name: "No room yet (6)" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Maya and Daniel/ })).toBeVisible();
});

test("on a slow connection, what is typed for the next room is not wiped by the save", async ({ page, supabase }) => {
  await page.route("**/rest/v1/rpc/save_stay_rooms", async (route) => {
    await new Promise((done) => setTimeout(done, 800));
    await route.fallback();
  });
  await page.goto(HOUSE);
  await page.getByRole("button", { name: "Add rooms" }).click();
  const sheet = page.getByRole("dialog", { name: "New room" });
  await tap(page, "Add: double bed");
  await tap(page, "Add, then next");
  // Typed at once, without waiting for the first room to be stored.
  await sheet.getByLabel("Room name").fill("Attic");
  await tap(page, "Add: single bed");
  await expect(sheet.getByText("Room 1 added.")).toBeVisible();
  await expect(sheet.getByLabel("Room name")).toHaveValue("Attic");
  await tap(page, "Add and close");
  await expect(region(page, "Attic")).toContainText("1 single bed");
  expect(supabase.tables.stay_rooms.map((r) => r.name)).toEqual(["Room 1", "Attic"]);
});

test("puts a family in a room, the parents and the child each in their bed", async ({ page, supabase }) => {
  furnish(supabase);
  await page.goto(HOUSE);
  await expect(page.getByRole("heading", { name: "No room yet (4)" })).toBeVisible();
  await page.getByRole("button", { name: /^Ana Costa, Ben Martin and Leo Costa/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Attic/ })).toContainText("1 too many with them");
  await tap(page, /^Blue room.*3 beds left/);
  await expect(region(page, "Blue room")).toContainText("3 of 3 people");
  await expect(region(page, "Blue room")).toContainText("Full");
  await expect(page.getByRole("heading", { name: "No room yet (1)" })).toBeVisible();
  expect(spot(supabase, "g-leo")).toEqual(["house", "blue", null]);

  const family = region(page, "Blue room").getByRole("button", { name: /^Ana Costa/ });
  await family.click();
  await tap(page, "Leo Costa");
  await tap(page, /^Double bed.*2 beds left/);
  await expect(family).toContainText("Ana and Ben: double bed");
  await family.click();
  await tap(page, "Ana Costa");
  await tap(page, "Ben Martin");
  await tap(page, /^Single bed/);
  await expect(family).toContainText("Leo: single bed");
  expect(spot(supabase, "g-ana")).toEqual(["house", "blue", "b-double"]);
  expect(spot(supabase, "g-leo")).toEqual(["house", "blue", "b-single"]);
});

test("fills a room from the house and from the people to house, and says when it is too many", async ({ page, supabase }) => {
  furnish(supabase);
  await page.goto(HOUSE);
  await page.getByRole("button", { name: "Put people in Attic" }).click();
  const sheet = page.getByRole("dialog", { name: "Who sleeps in Attic?" });
  await expect(sheet.getByText("Farid")).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: /^David Okafor/ })).toContainText("Already in this place");
  await tap(page, /^David Okafor/);
  await tap(page, /^Eva Lindqvist/);
  await tap(page, /^Chloé Dubois/);
  await expect(sheet.getByText("1 too many with them")).toBeVisible();
  await tap(page, "Add 3 people");
  await expect(region(page, "Attic")).toContainText("1 too many");
  await expect(region(page, "Attic")).toContainText("Steep stairs");
  expect(spot(supabase, "g-eva")).toEqual(["house", "attic", null]);

  // Two in one single bed: the room says which bed.
  for (const name of [/^David Okafor/, /^Eva Lindqvist/]) {
    await region(page, "Attic").getByRole("button", { name }).click();
    await tap(page, /^Single bed 1/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(region(page, "Attic").getByRole("button", { name })).toContainText("Single bed 1");
  }
  await expect(region(page, "Attic")).toContainText("Single bed 1: 1 too many");
});

test("moving someone, or deleting their room, leaves no bed behind", async ({ page, supabase }) => {
  furnish(supabase);
  Object.assign(supabase.tables.guests.find((g) => g.id === "g-david")!, { stay_room_id: "blue", stay_bed_id: "b-single" });
  Object.assign(supabase.tables.guests.find((g) => g.id === "g-ana")!, { stay_room_id: "attic", stay_bed_id: "a-1" });
  await page.goto(HOUSE);
  // A family split between rooms says where the others are.
  await expect(region(page, "Attic").getByRole("button", { name: /^Ana Costa/ })).toContainText("Ben and Leo: no room yet");
  await region(page, "Blue room").getByRole("button", { name: /^David Okafor/ }).click();
  await tap(page, /^Wildflower Inn/);
  await expect(region(page, "Blue room")).toContainText("0 of 3 people");
  expect(spot(supabase, "g-david")).toEqual(["inn", null, null]);

  await page.getByRole("button", { name: "Edit Attic" }).click();
  await tap(page, "Delete this room");
  await expect(page.getByRole("dialog", { name: "Delete Attic?" })).toContainText("The person who sleeps in it stays in this place, without a room.");
  await tap(page, "Delete");
  await expect(region(page, "Attic")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "No room yet (3)" })).toBeVisible();
  expect(spot(supabase, "g-ana")).toEqual(["house", null, null]);
  expect(supabase.tables.stay_beds.map((b) => b.id)).toEqual(["b-double", "b-single"]);
});

test("changing a room keeps its beds and their people", async ({ page, supabase }) => {
  furnish(supabase);
  Object.assign(supabase.tables.guests.find((g) => g.id === "g-david")!, { stay_room_id: "blue", stay_bed_id: "b-double" });
  await page.goto(HOUSE);
  await page.getByRole("button", { name: "Edit Blue room" }).click();
  await page.getByRole("dialog").getByLabel("Room name").fill("Garden room");
  await tap(page, "Remove single bed");
  await tap(page, "Add: sofa bed");
  await tap(page, "Save");
  await expect(region(page, "Garden room")).toContainText("1 of 4 people · 1 double bed, 1 sofa bed");
  await expect(region(page, "Garden room").getByRole("button", { name: /^David Okafor/ })).toContainText("Double bed");
  expect(supabase.tables.stay_beds.filter((b) => b.room_id === "blue").map((b) => b.id)).toContain("b-double");
});

/** The house with this total typed (null: none). */
const total = ({ tables }: FakeSupabase, people: number | null) => {
  tables.room_blocks.find((r) => r.id === "house")!.capacity_people = people;
};
const house = (page: Page) => page.getByRole("article", { name: "Family house" });

test("a place for 35 stays a place for 35 while its rooms are being described", async ({ page, supabase }) => {
  furnish(supabase);
  total(supabase, 35);
  await page.goto("/guests/stays");
  await expect(house(page)).toContainText("4 of 35 people");
  await expect(house(page)).toContainText("Beds described for 5 of 35 people");
  // Places left are counted against the total.
  await page.getByRole("button", { name: /^Eva Lindqvist/ }).click();
  await page.getByRole("button", { name: "Choose a place for 1 person" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Family house/ })).toContainText("31 beds left");
  await tap(page, /^Family house/);
  await expect(house(page)).toContainText("5 of 35 people");
  await expect(house(page)).not.toContainText("Full");

  // The total can still be changed, or emptied: the beds then count.
  await page.getByRole("link", { name: "Manage Family house" }).click();
  await expect(page.getByText("Beds described for 5 of 35 people")).toBeVisible();
  const field = page.getByLabel("How many people can sleep there");
  await expect(field).toHaveValue("35");
  await field.fill("30");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Beds described for 5 of 30 people")).toBeVisible();
  await field.fill("");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("5 of 5 people")).toBeVisible();
  await expect(page.getByText("Beds described for 5 people")).toBeVisible();
  await expect(page.getByText("Until you type a number, the beds count.")).toBeVisible();
  expect(supabase.tables.room_blocks.find((r) => r.id === "house")!.capacity_people).toBeNull();
});

test("more beds than the total is said, and the couple settle it", async ({ page, supabase }) => {
  furnish(supabase);
  total(supabase, 3);
  await page.goto("/guests/stays");
  await expect(house(page)).toContainText("4 of 3 people");
  await expect(house(page)).toContainText("1 too many");
  await expect(house(page)).toContainText("Beds described for 5 people, 2 more than your total of 3");
  await page.getByRole("link", { name: "Manage Family house" }).click();
  expect(supabase.tables.room_blocks.find((r) => r.id === "house")!.capacity_people).toBe(3);
  // What is being typed elsewhere in the form is neither saved nor lost.
  await page.getByLabel("Private note").fill("Keys at the bakery");
  await page.getByRole("button", { name: "Set the total to 5" }).click();
  await expect(page.getByText("4 of 5 people")).toBeVisible();
  await expect(page.getByText("Beds described for 5 of 5 people")).toBeVisible();
  await expect(page.getByLabel("How many people can sleep there")).toHaveValue("5");
  await expect(page.getByLabel("Private note")).toHaveValue("Keys at the bakery");
  await expect(page.getByRole("button", { name: /^Set the total/ })).toHaveCount(0);
  expect(supabase.tables.room_blocks.find((r) => r.id === "house")).toMatchObject({ capacity_people: 5, note: null });
});

test("without a total, a room without beds makes the beds a minimum, on the list too", async ({ page, supabase }) => {
  furnish(supabase);
  total(supabase, null);
  supabase.tables.stay_beds = supabase.tables.stay_beds.filter((b) => b.room_id === "blue");
  await page.goto(HOUSE);
  await expect(region(page, "Attic")).toContainText("Beds not entered yet");
  await expect(page.getByText("1 room has no beds yet, so this is a minimum.")).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  const card = house(page);
  await expect(card).toContainText("4 people, at least 3 bed spaces");
  await expect(card).toContainText("2 rooms, 4 without a room yet");
  // Four people, three known bed spaces: said, without calling the house full.
  await expect(card).toContainText("1 bed space missing");
  await expect(card).not.toContainText("too many");
  // A place without rooms is still one number.
  await expect(page.getByRole("article", { name: "Wildflower Inn" })).toContainText("0 of 4 people");
});

test("keeps the room being typed when it is not saved, and says so", async ({ page, supabase }) => {
  await page.goto(HOUSE);
  await page.route("**/rest/v1/rpc/save_stay_rooms", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 500, json: { message: "down" } }) : route.fallback()));
  await page.getByRole("button", { name: "Add rooms" }).click();
  await tap(page, "Add: double bed");
  await tap(page, "Add and close");
  const sheet = page.getByRole("dialog", { name: "New room" });
  await expect(sheet.getByText("That change wasn't saved. Try again.")).toBeVisible();
  await expect(sheet.getByText("Sleeps 2 people")).toBeVisible();
  expect(supabase.tables.stay_rooms).toEqual([]);
});

test("reads in French, and fits a 320px phone", async ({ page, supabase }) => {
  furnish(supabase);
  supabase.tables.stay_rooms[0].name = "Chambre d'amis de La Rochefoucauld-Montmorency-Laval";
  Object.assign(supabase.tables.guests.find((g) => g.id === "g-david")!, { stay_room_id: "attic", stay_bed_id: "a-1" });
  await inFrench(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = async (what: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), what).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll(".ds-sheet-body, .ds-sheet-foot")].map((e) => e.scrollWidth - e.clientWidth))), `${what}, sheet`).toBeLessThanOrEqual(0);
  };
  await page.goto(HOUSE);
  await expect(page.getByRole("heading", { name: "Chambres (2)" })).toBeVisible();
  await expect(region(page, "Attic")).toContainText("1 sur 2 personnes · 2 lits simples");
  await expect(page.getByText("Lits décrits pour 5 personnes sur 9")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/\b(room|beds?|people|yet)\b/i);
  await fits("place");
  await page.getByRole("button", { name: "Ajouter des chambres" }).click();
  await expect(page.getByLabel("Nom de la chambre")).toHaveValue("Chambre 3");
  await tap(page, "Ajouter : lits superposés");
  await tap(page, "Ajouter : lits superposés");
  await tap(page, "Ajouter : autre couchage");
  await fits("new room");
  await tap(page, "Ajouter et fermer");
  await expect(region(page, "Chambre 3")).toContainText("0 sur 5 personnes · 2 lits superposés, 1 autre couchage");
  await expect(page.getByText("Lits décrits pour 10 personnes, 1 de plus que votre total de 9")).toBeVisible();
  await expect(page.getByRole("button", { name: "Passer le total à 10" })).toBeVisible();
  await fits("more beds than the total");
  await region(page, "Attic").getByRole("button", { name: /^David Okafor/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Lit simple 2");
  await fits("where");
});
