import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import { dragTo, everyoneComes, storeSeatingPlans } from "./support/seating";
import type { FakeSupabase } from "./support/fakeSupabase";

// The seating plan (issue #175), on a phone and on desktop. The fixture: Maya
// and Daniel marry; Ana and Ben come and share Table Lavender; Farid does not
// come; Chloé, David and Eva have not replied. Ana and Ben have a table but no
// chair, like every guest seated before chairs existed.

test.beforeEach(({ supabase }) => storeSeatingPlans(supabase));

const seatOf = (supabase: FakeSupabase, id: string) => {
  const g = supabase.tables.guests.find((x) => x.id === id)!;
  return g.seating_table_id ? [g.seating_table_id, g.seat_index] : null;
};
const seatedAt = (supabase: FakeSupabase, table: string) =>
  supabase.tables.guests.filter((g) => g.seating_table_id === table).map((g) => g.id).sort();
const chair = (page: Page, text: string | RegExp) => page.locator(".ds-seat").filter({ hasText: text });
const centre = async (page: Page, text: string) => {
  const box = (await chair(page, text).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const card = (page: Page, name: string) => page.getByRole("link", { name: new RegExp(`^${name}`) });

test("counts the couple among people to seat, and leaves out those who have not replied", async ({ page }) => {
  await page.goto("/guests/seating");
  // Ana, Ben, and the couple themselves.
  await expect(page.getByText("2 of 7 people seated")).toBeVisible();
  await expect(card(page, "Table Lavender")).toContainText("2/4");
  await expect(card(page, "Table Lavender")).toContainText("Ana, Ben");

  await page.getByRole("button", { name: /^Uncertain replies/ }).click();
  const sheet = page.getByRole("dialog", { name: "Uncertain replies" });
  await expect(sheet.getByText("Chloé Dubois")).toBeVisible();
  await expect(sheet.getByText("Farid Haddad")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
});

test("the couple chooses whose reply counts, and is told of the chairs left unconfirmed", async ({ page, supabase }) => {
  await page.goto("/guests/seating");
  await expect(page.getByText("2 of 7 people seated")).toBeVisible();
  // The total is everyone who may come; the rule only says who is to seat now.
  const standing = page.locator(".ds-legend").first();
  // Free chairs are no news while people are still to be seated.
  await expect(page.getByText(/free chair|left empty/)).toHaveCount(0);
  await expect(standing.getByRole("listitem")).toHaveText(["2 to seat", "3 without a reply, not to seat yet"]);
  // Chloé, David and Eva have not replied; Farid declined. The page says who is left out.
  await expect(page.getByRole("button", { name: /^Who to seat/ })).toContainText("2 coming and the couple. Not counted: 3 without a reply.");
  await page.getByRole("button", { name: /^Who to seat/ }).click();
  const rule = page.getByRole("dialog", { name: "Who to seat" });
  // Those coming are ticked for good, and the total follows each tick.
  await expect(rule.getByRole("button", { name: /^Coming/ })).toHaveAttribute("aria-pressed", "true");
  await expect(rule.getByText("Union seats 4 of 7 people, couple included")).toBeVisible();
  await rule.getByRole("button", { name: /^No reply yet/ }).click();
  await expect(rule.getByRole("button", { name: /^No reply yet/ })).toHaveAttribute("aria-pressed", "true");
  await expect(rule.getByText("Union seats 7 of 7 people, couple included")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("2 of 7 people seated")).toBeVisible();
  await expect(standing.getByRole("listitem")).toHaveText(["5 to seat"]);
  await expect.poll(() => supabase.tables.seating_plans?.[0]).toMatchObject({ count_maybe: false, count_pending: true });

  await page.getByRole("link", { name: "Suggest a plan" }).click();
  await page.getByRole("button", { name: "Use this plan" }).click();
  await expect(page.getByText("7 of 7 people seated")).toBeVisible();
  await expect(page.locator(".ds-note").filter({ hasText: "not confirmed" })).toHaveCount(0);
  // Everyone has a chair: now the ones left over are worth a word.
  await expect(page.locator(".ds-note").filter({ hasText: "Everyone has a seat" })).toContainText(/\d+ chairs left empty/);
  await expect.poll(() => supabase.tables.guests.filter((g) => g.seating_table_id).length).toBe(5);

  // Later: only those coming. Nobody loses their chair, but each is listed.
  await page.reload();
  await expect(page.getByText("7 of 7 people seated")).toBeVisible();
  await page.getByRole("button", { name: /^Who to seat/ }).click();
  await rule.getByRole("button", { name: /^No reply yet/ }).click();
  await page.keyboard.press("Escape");
  const alert = page.locator(".ds-note").filter({ hasText: "3 chairs held by people who have not confirmed" });
  await expect(alert).toContainText("3 without a reply");
  expect(supabase.tables.guests.filter((g) => g.seating_table_id).length).toBe(5);

  await alert.getByRole("button").click();
  const list = page.getByRole("dialog", { name: "Chairs to confirm" });
  await list.getByRole("button", { name: "Free Chloé's chair" }).click();
  await expect.poll(() => seatOf(supabase, "g-chloe")).toBeNull();
  await list.getByRole("button", { name: /^Free them all/ }).click();
  await expect.poll(() => supabase.tables.guests.filter((g) => g.seating_table_id).map((g) => g.id)).toEqual(["g-ana", "g-ben"]);
  await expect(alert).toHaveCount(0);
});

test("a choice that cannot be stored goes back, and says so in the sheet", async ({ page }) => {
  await page.goto("/guests/seating");
  await page.route("**/rest/v1/seating_plans*", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 400, body: "{}" }) : route.fallback()));
  await page.getByRole("button", { name: /^Who to seat/ }).click();
  const rule = page.getByRole("dialog", { name: "Who to seat" });
  await rule.getByRole("button", { name: /^No reply yet/ }).click();
  await expect(rule.getByRole("status")).toHaveText("This choice could not be saved.");
  await expect(rule.getByRole("button", { name: /^No reply yet/ })).toHaveAttribute("aria-pressed", "false");
});

test("freeing a chair can be undone from the sheet itself", async ({ page, supabase }) => {
  for (const id of ["g-chloe", "g-david"]) Object.assign(supabase.tables.guests.find((g) => g.id === id)!, { seating_table_id: "t-2" });
  await page.goto("/guests/seating");
  await page.getByRole("button", { name: "See them" }).click();
  const list = page.getByRole("dialog", { name: "Chairs to confirm" });
  await list.getByRole("button", { name: "Free Chloé's chair" }).click();
  await expect.poll(() => seatOf(supabase, "g-chloe")).toBeNull();
  await list.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => seatOf(supabase, "g-chloe")).not.toBeNull();
});

test("lists the couple first, and seats people at the chosen table", async ({ page, supabase }) => {
  everyoneComes(supabase);
  await page.goto("/guests/seating");
  await page.getByRole("button", { name: /to seat$/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator(".ds-group .ds-row").first()).toContainText("Maya, Daniel");
  await sheet.getByRole("button", { name: /Maya, Daniel/ }).click();
  await sheet.getByRole("button", { name: /Eva Lindqvist/ }).click();
  await sheet.locator(".ds-sheet-foot button").click();
  await page.getByRole("dialog").getByRole("button", { name: /^Head table/ }).click();

  await expect(card(page, "Head table")).toContainText("3/6");
  await expect.poll(() => supabase.tables.couple_seats?.length).toBe(2);
  expect(seatedAt(supabase, "t-head")).toEqual(["g-eva"]);
});

test("a name dragged onto another chair takes it, and undo puts it back", async ({ page, supabase }) => {
  await page.goto("/guests/seating?table=t-1");
  await expect(chair(page, "Ana")).toBeVisible();
  const [ana, ben] = [await centre(page, "Ana"), await centre(page, "Ben")];
  await dragTo(page, ana, ben);

  await expect(page.getByRole("status")).toContainText("Ana");
  await expect.poll(async () => (await centre(page, "Ana")).x).toBeCloseTo(ben.x, 0);
  await expect.poll(() => seatOf(supabase, "g-ana")).toEqual(["t-1", 1]);
  expect(seatOf(supabase, "g-ben")).toEqual(["t-1", 0]);
  // Dragging does not lock.
  expect(supabase.tables.guests.find((g) => g.id === "g-ana")?.seat_locked).toBe(false);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => seatOf(supabase, "g-ana")).toEqual(["t-1", 0]);
});

test("chairs can be swapped, locked and freed without dragging", async ({ page, supabase }) => {
  await page.goto("/guests/seating?table=t-1");
  await chair(page, "Ana").click();
  await page.getByRole("button", { name: /^Swap chairs/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /chair 3/i }).click();
  await expect.poll(() => seatOf(supabase, "g-ana")).toEqual(["t-1", 2]);

  await chair(page, "Ana").click();
  await page.getByRole("button", { name: "Lock their chair" }).click();
  await expect.poll(() => supabase.tables.guests.find((g) => g.id === "g-ana")?.seat_locked).toBe(true);

  await chair(page, "Ben").click();
  await page.getByRole("button", { name: "Take off the table" }).click();
  await expect.poll(() => seatOf(supabase, "g-ben")).toBeNull();
  await expect(chair(page, "Ben")).toHaveCount(0);
});

test("an empty chair tells who is beside it and puts the best matches first", async ({ page, supabase }) => {
  everyoneComes(supabase);
  supabase.tables.guest_relationships.push(
    { id: "p1", wedding_id: "wedding-1", from_guest: "g-ana", to_guest: "g-eva", kind: "partner_of" },
    { id: "p2", wedding_id: "wedding-1", from_guest: "g-eva", to_guest: "g-ana", kind: "partner_of" },
  );
  await page.goto("/guests/seating?table=t-1");
  await page.locator(".ds-seat.is-empty").last().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator(".ds-neighbours")).toContainText("Ana");
  await expect(sheet.locator(".ds-group .ds-row").first()).toContainText("Eva Lindqvist");
  await sheet.getByRole("button", { name: /Eva Lindqvist/ }).click();
  await expect.poll(() => seatOf(supabase, "g-eva")).toEqual(["t-1", 3]);
});

test("Improve shows before and after, and changes nothing until it is accepted", async ({ page, supabase }) => {
  everyoneComes(supabase);
  supabase.tables.seating_tables[0].capacity = 6;
  ["g-ana", "g-chloe", "g-david", "g-ben"].forEach((id, i) =>
    Object.assign(supabase.tables.guests.find((g) => g.id === id)!, { seating_table_id: "t-1", seat_index: i }));
  supabase.tables.seating_wishes = [{ wedding_id: "wedding-1", guest_a: "g-ana", guest_b: "g-david", kind: "near" }];
  await page.goto("/guests/seating?table=t-1");
  await page.getByRole("button", { name: "Improve" }).click();
  await expect(page.getByRole("heading", { name: "What changes" })).toBeVisible();
  expect(supabase.rpcCalls).not.toContain("save_seating_plan");

  await page.locator(".ds-dock .ds-btn").last().click();
  await expect.poll(() => supabase.rpcCalls).toContain("save_seating_plan");
  const [a, d] = [seatOf(supabase, "g-ana")![1] as number, seatOf(supabase, "g-david")![1] as number];
  expect([1, 5]).toContain(Math.abs(a - d));
});

test("a guest who is no longer coming is flagged, and frees the chair", async ({ page, supabase }) => {
  Object.assign(supabase.tables.guests.find((g) => g.id === "g-farid")!, { seating_table_id: "t-2", seat_index: 0 });
  await page.goto("/guests/seating");
  await expect(page.locator(".ds-note").filter({ hasText: "Farid" })).toContainText("Table Olive");
  await page.goto("/guests/seating?table=t-2");
  await page.locator(".ds-note").filter({ hasText: "Farid" }).getByRole("button").click();
  await expect.poll(() => seatOf(supabase, "g-farid")).toBeNull();
});

test("tables are added, edited and removed; their guests go back to the list", async ({ page, supabase }) => {
  await page.goto("/guests/seating");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Table Sage");
  await page.getByRole("button", { name: "Rectangular" }).click();
  await page.locator(".ds-sheet-foot button").click();
  await expect(card(page, "Table Sage")).toContainText("0/8");
  await expect.poll(() => supabase.tables.seating_tables.find((t) => t.name === "Table Sage")).toMatchObject({ shape: "rect", capacity: 8 });

  await card(page, "Table Lavender").click();
  await page.getByRole("button", { name: "Edit the table" }).click();
  const sheet = page.getByRole("dialog");
  // Two people are seated: no fewer than two chairs.
  const less = sheet.getByRole("group", { name: "Number of chairs" }).getByRole("button").first();
  await less.click();
  await less.click();
  await expect(less).toBeDisabled();
  await sheet.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/guests\/seating$/);
  await expect(card(page, "Table Lavender")).toHaveCount(0);
  await expect.poll(() => seatOf(supabase, "g-ana")).toBeNull();
});

test("the guide goes from guests to a plan", async ({ page, supabase }) => {
  everyoneComes(supabase);
  supabase.tables.seating_tables = [];
  for (const g of supabase.tables.guests) g.seating_table_id = null;
  await page.goto("/guests/seating");
  await page.getByRole("link", { name: "Start" }).click();

  // 1. Groups: Eva has none, and joins one.
  await expect(page.getByRole("heading", { level: 1, name: "Groups" })).toBeVisible();
  await page.getByRole("button", { name: "Friends", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eva Lindqvist" }).click();
  await page.locator(".ds-sheet-foot button").click();
  await expect.poll(() => supabase.tables.guests.find((g) => g.id === "g-eva")?.guest_group).toBe("Friends");
  const next = page.locator(".ds-dock button.ds-btn");
  await next.click();

  // 2. The couple's table is there, with them at it. Ana joins.
  await expect(page.getByRole("button", { name: /^Maya/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Ana Costa/ }).click();
  await expect(page.getByText(/^3 taken/)).toBeVisible();
  await next.click();

  // 3. Ben and Chloé must not share a table.
  await page.getByRole("button", { name: "Add: Keep apart" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Ben Martin/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Chloé Dubois/ }).click();
  await expect(page.getByText("Ben and Chloé")).toBeVisible();
  await next.click();

  // 4. Two parties because of that wish; 5. one table each.
  await expect(page.getByRole("heading", { name: "2 parties" })).toBeVisible();
  await next.click();
  await expect(page.getByText("New table")).toHaveCount(2);
  await next.click();

  await expect(page.getByText("7 of 7 people seated")).toBeVisible();
  await expect.poll(() => supabase.tables.seating_tables.length).toBe(3);
  const [ben, chloe] = [seatOf(supabase, "g-ben")!, seatOf(supabase, "g-chloe")!];
  expect(ben[0]).not.toBe(chloe[0]);
  expect(supabase.tables.couple_seats).toHaveLength(2);
  // The phone's back button returns to the guide, not out of the module.
  await page.goBack();
  await expect(page).toHaveURL(/view=guide&step=5/);
});

test("the guide never moves people already seated unless asked", async ({ page, supabase }) => {
  everyoneComes(supabase);
  await page.goto("/guests/seating?view=guide&step=4");
  await expect(page.getByText("Kept at Table Lavender")).toBeVisible();
  const next = page.locator(".ds-dock button.ds-btn");
  await next.click();
  await expect(page.getByRole("heading", { level: 1, name: "The tables" })).toBeVisible();
  await next.click();
  await expect.poll(() => seatOf(supabase, "g-eva")).not.toBeNull();
  expect(seatOf(supabase, "g-ana")).toEqual(["t-1", 0]);
  expect(seatOf(supabase, "g-ben")).toEqual(["t-1", 1]);
});

test("the room: add an item, move a table, and open it", async ({ page, supabase }) => {
  await page.goto("/guests/seating");
  await page.getByRole("link", { name: "Room" }).click();
  await page.getByRole("button", { name: "Edit the room" }).click();
  await page.getByRole("button", { name: "+ Bar" }).click();
  await expect.poll(() => supabase.tables.seating_elements?.map((e) => e.kind)).toEqual(["bar"]);

  const olive = page.locator(".ds-room").getByRole("button", { name: /^Table Olive/ });
  // Clear of the buttons and the message at the bottom of the screen.
  await olive.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await olive.boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + 30 };
  await dragTo(page, from, { x: from.x + 50, y: from.y - 60 });
  await expect.poll(() => supabase.tables.seating_tables.find((t) => t.id === "t-2")?.x_pct as number).toBeGreaterThan(55);
  // The keyboard moves it too.
  const x = supabase.tables.seating_tables.find((t) => t.id === "t-2")!.x_pct as number;
  await olive.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => supabase.tables.seating_tables.find((t) => t.id === "t-2")?.x_pct as number).toBeLessThan(x);

  await page.getByRole("button", { name: "Done" }).click();
  await olive.click();
  await expect(page.getByRole("heading", { level: 1, name: "Table Olive" })).toBeVisible();
});

test("passes on the place cards and the caterer's sheet", async ({ page }) => {
  await page.goto("/guests/seating");
  await page.getByRole("link", { name: "Pass on the plan" }).click();
  const ben = page.getByRole("button", { name: /Ben Martin/ });
  await expect(ben).toContainText("2");
  await expect(ben).toContainText("Vegetarian");
  await ben.click();
  await expect(page.getByText("1 of 2 placed")).toBeVisible();
  await page.getByRole("button", { name: "Caterer" }).click();
  await expect(page.getByText("2 adults")).toBeVisible();
  await expect(page.getByText("Ben, chair 2: Vegetarian")).toBeVisible();
});

test("shows the latest version when someone else saved in between", async ({ page, supabase }) => {
  await page.goto("/guests/seating?table=t-1");
  await expect(chair(page, "Ana")).toBeVisible();
  supabase.tables.seating_plans = [{ wedding_id: "wedding-1", revision: 7, max_per_table: 8 }];
  supabase.tables.seating_tables[0].name = "Table Renamed";
  await chair(page, "Ana").click();
  await page.getByRole("button", { name: "Take off the table" }).click();
  await expect(page.getByRole("status")).toContainText("Someone else changed the plan");
  await expect(page.getByRole("heading", { level: 1, name: "Table Renamed" })).toBeVisible();
  await expect(chair(page, "Ana")).toBeVisible();
  expect(seatOf(supabase, "g-ana")![0]).toBe("t-1");
});

test("says when a change is not saved, and saves it on retry", async ({ page, supabase }) => {
  await page.goto("/guests/seating?table=t-1");
  await expect(chair(page, "Ana")).toBeVisible();
  await page.route("**/rpc/save_seating_plan", (route) => route.fulfill({ status: 500, body: "{}" }), { times: 1 });
  await chair(page, "Ana").click();
  await page.getByRole("button", { name: "Take off the table" }).click();
  const alert = page.locator(".ds-note[role=alert]");
  await expect(alert).toContainText("not saved");
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).toHaveCount(0);
  await expect.poll(() => seatOf(supabase, "g-ana")).toBeNull();
});
