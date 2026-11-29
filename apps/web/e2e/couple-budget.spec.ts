import { expect, test } from "./support/organiser";

// Budget as one list of lines (docs/product/organiser-ia.md, step 6): totals
// on top, then every line with planned and committed amounts, its vendor if
// it has one and where it stands. A line with a vendor opens that vendor; the
// Vendors section stays next to it. Sample data. Runs on a phone and desktop.

test("lists every budget line with its amounts, vendor and status, under the totals", async ({ page }) => {
  await page.goto("/plan/budget");

  await expect(page.getByRole("note").first()).toBeVisible(); // the Sample banner
  await expect(page.getByText("Committed of $41,200")).toBeVisible();
  await expect(page.getByText("$16,940", { exact: true })).toBeVisible();

  const lines = page.getByRole("list", { name: "Budget lines" }).getByRole("listitem");
  await expect(lines).toHaveCount(8);
  await expect(lines.first()).toContainText("Venue");
  await expect(lines.first()).toContainText("Wildflower Barn");
  await expect(lines.first()).toContainText("Booked");
  await expect(lines.first()).toContainText("$14,000 of $14,000");

  const florals = lines.filter({ hasText: "Florals" });
  await expect(florals).toContainText("The Wild Stem · Quote $3,300");
  await expect(florals).toContainText("In motion");
  await expect(florals).toContainText("$0 of $3,840");
});

test("keeps lines without a vendor as plain lines", async ({ page }) => {
  await page.goto("/plan/budget");
  const rings = page.getByRole("list", { name: "Budget lines" }).getByRole("listitem").filter({ hasText: "Rings" });

  await expect(rings).toContainText("No vendor");
  await expect(rings).toContainText("To do");
  await expect(rings.getByRole("link")).toHaveCount(0);
});

test("opens the vendor of a line, and keeps the Vendors section", async ({ page }) => {
  await page.goto("/plan/budget");
  await page.getByRole("link", { name: /Florals/ }).click();
  await expect(page).toHaveURL(/\/vendors\/the-wild-stem$/);

  await page.goto("/plan/budget");
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.getByRole("link")).toHaveText(["By line", "Vendors"]);
});
