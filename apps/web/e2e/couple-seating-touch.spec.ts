import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import { storeSeatingPlans } from "./support/seating";

// Fingers, not a mouse: the browser may take a touch over to scroll the page,
// which would cut a drag short. Chromium only; Safari on an iPhone has its own
// rules and is checked by hand.
test.use({ hasTouch: true, viewport: { width: 390, height: 600 } });
test.beforeEach(({ supabase }) => storeSeatingPlans(supabase));

type Point = { x: number; y: number };
async function swipe(page: Page, from: Point, to: Point) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= 12; i++) {
    const at = { x: from.x + ((to.x - from.x) * i) / 12, y: from.y + ((to.y - from.y) * i) / 12 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
const centre = async (seat: Locator): Promise<Point> => {
  const box = (await seat.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const seatIndex = (tables: Record<string, Record<string, unknown>[]>, id: string) => tables.guests.find((g) => g.id === id)?.seat_index;

test("a finger drags a name to another chair without scrolling the page", async ({ page, supabase }) => {
  await page.goto("/guests/seating?table=t-1");
  await expect(page.locator(".ds-seat")).toHaveCount(4);
  await swipe(page, await centre(page.locator(".ds-seat").filter({ hasText: "Ana" })), await centre(page.locator(".ds-seat").nth(2)));
  await expect.poll(() => seatIndex(supabase.tables, "g-ana")).toBe(2);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a tap opens the chair, and a swipe beside the chairs scrolls", async ({ page }) => {
  await page.goto("/guests/seating?table=t-1");
  await page.locator(".ds-seat").filter({ hasText: "Ben" }).tap();
  await expect(page.getByRole("dialog", { name: "Ben Martin" })).toBeVisible();
  await page.keyboard.press("Escape");

  // From the middle of the table, not from a name.
  const top = (await page.locator(".ds-table-top").boundingBox())!;
  const from = { x: top.x + top.width / 2, y: top.y + top.height / 2 };
  await swipe(page, from, { x: from.x, y: from.y - 200 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
});
