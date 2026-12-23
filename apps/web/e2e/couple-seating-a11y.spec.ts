import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import { everyoneComes, storeSeatingPlans } from "./support/seating";

// Accessibility of the seating plan and the ceremony: contrast, names and
// roles by axe (WCAG 2 A and AA), and the keyboard by hand. Axe looks at the
// page itself; the app's bars around it belong to every page.

test.beforeEach(({ supabase }) => {
  storeSeatingPlans(supabase);
  everyoneComes(supabase, ["g-chloe", "g-david"]);
  // Every look a chair can have: locked, unsure, no longer coming, free.
  supabase.tables.seating_tables[0].capacity = 6;
  const seat = (id: string, seat_index: number, more = {}) =>
    Object.assign(supabase.tables.guests.find((g) => g.id === id)!, { seating_table_id: "t-1", seat_index, ...more });
  seat("g-ana", 0, { seat_locked: true });
  seat("g-ben", 1);
  seat("g-eva", 2);
  seat("g-farid", 3);
  supabase.tables.seating_elements = [
    { id: "e1", wedding_id: "wedding-1", kind: "bar", x_pct: 20, y_pct: 20, rotation: 0 },
    { id: "e2", wedding_id: "wedding-1", kind: "exit", x_pct: 80, y_pct: 20, rotation: 0 },
  ];
  supabase.tables.seating_wishes = [{ wedding_id: "wedding-1", guest_a: "g-ana", guest_b: "g-chloe", kind: "near" }];
});

async function check(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
}

const views: [string, string, string][] = [
  ["the tables", "/guests/seating", "Seating plan"],
  ["one table", "/guests/seating?table=t-1", "Table Lavender"],
  ["the room", "/guests/seating?view=room", "Seating plan"],
  ["the suggested plan", "/guests/seating?view=proposal", "Suggested plan"],
  ["the wishes", "/guests/seating?view=wishes", "Wishes"],
  ["what to pass on", "/guests/seating?view=share", "Pass on"],
  ["guide, step 1", "/guests/seating?view=guide&step=1", "Groups"],
  ["guide, step 2", "/guests/seating?view=guide&step=2", "The couple's table"],
  ["guide, step 4", "/guests/seating?view=guide&step=4", "Who with whom"],
  ["guide, step 5", "/guests/seating?view=guide&step=5", "The tables"],
  ["the ceremony", "/guests/ceremony", "Ceremony"],
];
for (const [name, path, title] of views)
  test(`no accessibility fault: ${name}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await check(page, name);
  });

test("no accessibility fault: the sheets", async ({ page }) => {
  await page.goto("/guests/seating?table=t-1");
  const open: [string, () => Promise<void>][] = [
    ["a person", () => page.getByRole("button", { name: /^Chair 1, Ana/ }).click()],
    ["an empty chair", () => page.getByRole("button", { name: "Chair 5, free" }).click()],
    ["the table's form", () => page.getByRole("button", { name: "Edit the table" }).click()],
    ["people to seat", () => page.getByRole("button", { name: "Add guests" }).click()],
  ];
  for (const [name, show] of open) {
    await show();
    await expect(page.getByRole("dialog")).toBeVisible();
    await check(page, name);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("no accessibility fault: who to seat, and the chairs to confirm", async ({ page }) => {
  await page.goto("/guests/seating");
  for (const [button, sheet] of [[/^Who to seat/, "Who to seat"], ["See them", "Chairs to confirm"]] as const) {
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("dialog", { name: sheet })).toBeVisible();
    await check(page, sheet);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("no accessibility fault: a guest's tie and role, in the guide", async ({ page }) => {
  await page.goto("/guests/seating?view=guide&step=2");
  await page.getByRole("button", { name: "Add their tie or their role" }).click();
  const who = page.getByRole("dialog", { name: "Which guest?" });
  await expect(who).toBeVisible();
  await check(page, "which guest");
  await who.getByRole("button", { name: /^Chloé Dubois/ }).click();
  await expect(page.getByRole("dialog", { name: "Chloé: tie and role" })).toBeVisible();
  await check(page, "tie and role");
});

test("chairs work with the keyboard, and the focus comes back to them", async ({ page, supabase }) => {
  await page.goto("/guests/seating?table=t-1");
  const ana = page.getByRole("button", { name: /Ana/ });
  await ana.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Ana Costa" })).toBeVisible();
  // The focus is in the sheet, not on the page behind it.
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(ana).toBeFocused();

  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /^Swap chairs/ }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: /chair 6/i }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => supabase.tables.guests.find((g) => g.id === "g-ana")?.seat_index).toBe(5);
});
