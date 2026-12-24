import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import { everyoneComes, storeSeatingPlans } from "./support/seating";
import type { FakeSupabase, Row } from "./support/fakeSupabase";

// The choices of the guide (issue #175) that change who sits where. Its
// straight path is in couple-seating.spec.ts.

test.beforeEach(({ supabase }) => {
  storeSeatingPlans(supabase);
  // The couple have their chairs: these tests are about the guests.
  supabase.tables.couple_seats = [1, 2].map((partner) => ({ wedding_id: "wedding-1", partner, seating_table_id: "t-head", seat_index: partner - 1, seat_locked: false }));
});

const guest = (supabase: FakeSupabase, id: string) => supabase.tables.guests.find((g) => g.id === id)!;
const next = (page: Page) => page.locator(".ds-dock button.ds-btn");
const parties = (page: Page) => page.getByRole("heading", { name: /^\d+ part(y|ies)$/ }).locator("xpath=following-sibling::ul[1]").getByRole("button");
const partners = (a: string, b: string): Row[] =>
  [[a, b], [b, a]].map(([from_guest, to_guest]) => ({ id: from_guest + to_guest, wedding_id: "wedding-1", from_guest, to_guest, kind: "partner_of" }));
async function finish(page: Page) {
  await next(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "The tables" })).toBeVisible();
  await next(page).click();
  await expect(page).toHaveURL(/\/guests\/seating$/);
}

test("'Rework everything' frees the people already seated, except on a locked chair", async ({ page, supabase }) => {
  everyoneComes(supabase);
  Object.assign(guest(supabase, "g-ana"), { seat_index: 0 });
  Object.assign(guest(supabase, "g-ben"), { seat_index: 1, seat_locked: true });
  // They share a table and should not: only reworking it can part them.
  supabase.tables.seating_wishes = [{ wedding_id: "wedding-1", guest_a: "g-ana", guest_b: "g-ben", kind: "apart" }];
  await page.goto("/guests/seating?view=guide&step=4");
  await expect(page.getByText("Two people to keep apart")).toBeVisible();

  await page.getByRole("button", { name: /^Rework everything/ }).click();
  await expect(page.getByRole("button", { name: /^Rework everything/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Two people to keep apart")).toHaveCount(0);
  await finish(page);

  await expect.poll(() => guest(supabase, "g-ana").seating_table_id).not.toBe("t-1");
  expect(guest(supabase, "g-ana").seating_table_id).not.toBeNull();
  expect(guest(supabase, "g-ben")).toMatchObject({ seating_table_id: "t-1", seat_index: 1, seat_locked: true });
});

test("groups stay together, or are mixed", async ({ page, supabase }) => {
  const base = guest(supabase, "g-ana");
  supabase.tables.seating_tables = supabase.tables.seating_tables.filter((t) => t.id === "t-head");
  supabase.tables.guests = Array.from({ length: 8 }, (_, i) => ({
    ...base, id: `g${i}`, first_name: `${i < 4 ? "Fam" : "Pal"}${i}`, last_name: null, guest_group: i < 4 ? "Family" : "Friends", seating_table_id: null,
  }));
  supabase.tables.rsvps = supabase.tables.guests.map((g) => ({ id: `r-${g.id}`, guest_id: g.id, status: "attending", dietary_notes: null }));
  await page.goto("/guests/seating?view=guide&step=4");
  const fewer = page.getByRole("group", { name: "People per table, at most" }).getByRole("button").first();
  for (let i = 0; i < 4; i++) await fewer.click();

  await expect(parties(page)).toHaveCount(2);
  for (const party of await parties(page).allTextContents()) expect(/Fam\d/.test(party) && /Pal\d/.test(party)).toBe(false);

  await page.getByRole("button", { name: /^Groups mixed/ }).click();
  await expect(parties(page).first()).toContainText(/Pal\d/);
  await expect(parties(page).first()).toContainText(/Fam\d/);
  await finish(page);
  await expect.poll(() => supabase.tables.guests.filter((g) => g.seating_table_id).length).toBe(8);
  const tables = new Set(supabase.tables.guests.map((g) => g.seating_table_id));
  expect(tables.size).toBe(2);
  for (const id of tables) expect(new Set(supabase.tables.guests.filter((g) => g.seating_table_id === id).map((g) => g.guest_group)).size).toBe(2);
});

test("a couple can be split on purpose, and Union stops warning about it", async ({ page, supabase }) => {
  everyoneComes(supabase);
  supabase.tables.guest_relationships.push(...partners("g-david", "g-eva"));
  await page.goto("/guests/seating?view=guide&step=2");
  await page.getByRole("button", { name: /^David Okafor/ }).click();
  const warning = page.getByText("David is here without Eva, their partner.");
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: "That's on purpose" }).click();
  await expect(warning).toHaveCount(0);
  await expect.poll(() => supabase.tables.seating_wishes?.map((w) => w.kind)).toEqual(["split"]);

  await page.goto("/guests/seating?view=guide&step=4");
  await finish(page);
  await expect.poll(() => guest(supabase, "g-eva").seating_table_id).not.toBeNull();
  expect(guest(supabase, "g-david").seating_table_id).toBe("t-head");
  expect(guest(supabase, "g-eva").seating_table_id).not.toBe("t-head");
  await expect(page.getByText(/are a couple at different tables/)).toHaveCount(0);
});

test("one person of a couple moves to a party of their own", async ({ page, supabase }) => {
  everyoneComes(supabase);
  supabase.tables.guest_relationships.push(...partners("g-david", "g-eva"));
  await page.goto("/guests/seating?view=guide&step=4");
  await parties(page).filter({ hasText: "Eva" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /David Okafor, Eva Lindqvist/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "David", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "A new party" }).click();
  await expect(parties(page).filter({ hasText: "Eva" })).not.toContainText("David");
  await finish(page);
  await expect.poll(() => guest(supabase, "g-eva").seating_table_id).not.toBeNull();
  expect(guest(supabase, "g-eva").seating_table_id).not.toBe(guest(supabase, "g-david").seating_table_id);
});

test("every group is listed, whoever has replied", async ({ page }) => {
  // Only Ana and Ben are coming; nobody of the Friends has said yes.
  await page.goto("/guests/seating?view=guide&step=1");
  await expect(page.getByRole("heading", { name: "2 groups" })).toBeVisible();
  const friends = page.locator("button.ds-row", { hasText: "Friends" });
  await expect(friends).toContainText("nobody to seat for now");
  await friends.click();
  await expect(page.getByRole("dialog", { name: "Friends" }).getByRole("button", { name: /^David Okafor/ })).toContainText("Not counted for now");
});

test("a guest with a role of their own is listed with it, named as a role", async ({ page, supabase }) => {
  Object.assign(guest(supabase, "g-ana"), { role: "Flower girl", seating_table_id: null });
  await page.goto("/guests/seating?view=guide&step=2");
  await expect(page.getByRole("heading", { name: "With a role" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ana Costa/ })).toContainText("Role: Flower girl");
});

test("a family tie is added beside the role, and neither replaces the other", async ({ page, supabase }) => {
  // Ana is the only one to choose from: nobody is left without a role, and
  // her tie can still be set.
  Object.assign(guest(supabase, "g-ana"), { role: "Witness", seating_table_id: null });
  await page.goto("/guests/seating?view=guide&step=2");
  const ana = page.getByRole("button", { name: /^Ana Costa/ });
  await expect(ana).toContainText("Witness");

  await page.getByRole("button", { name: "Add their tie or their role" }).click();
  await page.getByRole("dialog", { name: "Which guest?" }).getByRole("button", { name: /^Ana Costa/ }).click();
  const sheet = page.getByRole("dialog", { name: "Ana: tie and role" });
  await expect(sheet.getByLabel("Role in the wedding")).toHaveValue("Witness");
  await sheet.getByLabel("Family tie to the couple").selectOption("parent:one");
  await sheet.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("heading", { name: "Parents" })).toBeVisible();
  await expect(ana).toContainText(/Parent of \S+ · Witness/);
  expect(guest(supabase, "g-ana")).toMatchObject({ role: "Witness", couple_tie: "parent", couple_tie_to: "one" });
});

test("a family tie is taken away from the guide, and the role stays", async ({ page, supabase }) => {
  Object.assign(guest(supabase, "g-ana"), { role: "Witness", couple_tie: "parent", couple_tie_to: "one", seating_table_id: null });
  await page.goto("/guests/seating?view=guide&step=2");
  const ana = page.getByRole("button", { name: /^Ana Costa/ });
  await expect(ana).toContainText("Parent of Maya · Witness");

  await page.getByRole("button", { name: "Add their tie or their role" }).click();
  await page.getByRole("dialog", { name: "Which guest?" }).getByRole("button", { name: /^Ana Costa/ }).click();
  const sheet = page.getByRole("dialog", { name: "Ana: tie and role" });
  const tie = sheet.getByLabel("Family tie to the couple");
  await expect(tie).toHaveValue("parent:one");
  await tie.selectOption({ label: "None" });
  await sheet.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("heading", { name: "Parents" })).toHaveCount(0);
  await expect(ana).toContainText("Witness");
  await expect(ana).not.toContainText("Parent of");
  // Both columns are emptied: a tie is never half set.
  await expect
    .poll(() => { const { role, couple_tie, couple_tie_to } = guest(supabase, "g-ana"); return { role, couple_tie, couple_tie_to }; })
    .toEqual({ role: "Witness", couple_tie: null, couple_tie_to: null });
});

test("a guest can be in several groups, and is listed in each", async ({ page, supabase }) => {
  everyoneComes(supabase);
  await page.goto("/guests/seating?view=guide&step=1");
  const row = (group: string) => page.locator("button.ds-row", { hasText: group });
  // Chloé is a friend first, and family too.
  await expect(row("Family")).toContainText("Chloé");
  await expect(row("Friends")).toContainText("Chloé");

  await row("Friends").click();
  await page.getByRole("dialog").getByRole("button", { name: /^David/ }).click();
  const family = page.getByRole("dialog", { name: "David's groups" }).getByRole("button", { name: "Family" });
  await expect(family).toHaveAttribute("aria-pressed", "false");
  await family.click();
  await expect(family).toHaveAttribute("aria-pressed", "true");
  const his = () => supabase.tables.guest_group_members.filter((m) => m.guest_id === "g-david").map((m) => m.group_id).sort();
  expect(his()).toEqual(["group-family", "group-friends"]);
  expect(guest(supabase, "g-david").guest_group).toBe("Friends");
  await family.click();
  await expect(family).toHaveAttribute("aria-pressed", "false");
  expect(his()).toEqual(["group-friends"]);
});

test("'Suggest a plan' shows the plan, and changes nothing until it is accepted", async ({ page, supabase }) => {
  everyoneComes(supabase);
  Object.assign(guest(supabase, "g-ana"), { seat_index: 0 });
  Object.assign(guest(supabase, "g-ben"), { seat_index: 1 });
  const seated = () => supabase.tables.guests.filter((g) => g.seating_table_id).length;
  const start = seated();
  await page.goto("/guests/seating");
  await page.getByRole("link", { name: "Suggest a plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Suggested plan" })).toBeVisible();
  const lavender = page.locator("li.ds-row").filter({ hasText: "Table Lavender" });
  await expect(lavender).toContainText("Already there: Ana, Ben");
  expect(supabase.rpcCalls).not.toContain("save_seating_plan");
  expect(seated()).toBe(start);

  // Adjusting opens the guide on the same parties.
  await page.getByRole("button", { name: "Adjust" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Who with whom" })).toBeVisible();
  await page.goBack();

  await page.getByRole("button", { name: "Use this plan" }).click();
  await expect(page).toHaveURL(/\/guests\/seating$/);
  // Everyone but Farid, who declined.
  await expect.poll(() => supabase.tables.guests.filter((g) => !g.seating_table_id).map((g) => g.id)).toEqual(["g-farid"]);
  expect(guest(supabase, "g-ana")).toMatchObject({ seating_table_id: "t-1", seat_index: 0 });
  expect(guest(supabase, "g-ben")).toMatchObject({ seating_table_id: "t-1", seat_index: 1 });
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(seated).toBe(start);
});

test("the suggestion says when the couple's table is not set, and never moves a released table", async ({ page, supabase }) => {
  everyoneComes(supabase);
  supabase.tables.couple_seats = [];
  Object.assign(guest(supabase, "g-ana"), { seat_index: 0 });
  Object.assign(guest(supabase, "g-ben"), { seat_index: 1 });
  await page.goto("/guests/seating?view=guide&step=4");
  await page.getByRole("button", { name: /^Rework everything/ }).click();
  await page.getByRole("link", { name: "Later" }).click();
  await page.getByRole("link", { name: "Suggest a plan" }).click();
  await expect(page.locator("li.ds-row").filter({ hasText: "Table Lavender" })).toContainText("Already there: Ana, Ben");
  await page.getByRole("link", { name: "Set their table" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The couple's table" })).toBeVisible();
});
