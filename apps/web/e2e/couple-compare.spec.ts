import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addQuote, seedBudget, seedComparison } from "./support/budget";
import { expect, test } from "./support/organiser";

// Vendors against each other: a total never without what it covers, the same
// lines anywhere, the cheapest way once deliveries are in, two or three side
// by side, and an offer chosen from there. Phone and desktop, on the in-memory
// database. The sums themselves: lib/compare.test.ts.

const vendor = (page: Page, name: string) => page.getByRole("region", { name: "Everything with one vendor" }).getByRole("listitem").filter({ has: page.getByRole("heading", { name, exact: true }) });
const side = (page: Page) => page.getByRole("region", { name: "Side by side" });
const mix = (page: Page) => page.getByRole("region", { name: "The cheapest way, line by line" });
const cell = (page: Page, name: string) => page.getByRole("table").getByRole("button", { name });
const phone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;

test("opens from the vendors and the budget, where vendors meet, each total with what it covers", async ({ page, supabase }) => {
  seedComparison(supabase);
  await page.goto("/plan/budget");
  await expect(page.getByRole("link", { name: "Compare vendors" })).toHaveAttribute("href", "/vendors/compare");
  await page.goto("/vendors");
  await page.getByRole("link", { name: "Compare vendors" }).click();
  await expect(page.getByRole("heading", { name: "Compare vendors", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Compare on")).toHaveValue("category:Decor");

  await expect(vendor(page, "Lilac Hire")).toContainText("€460");
  await expect(vendor(page, "Lilac Hire")).toContainText("5 of 6 lines, €90 delivery included");
  await expect(vendor(page, "Lilac Hire")).toContainText("1 price to confirm");
  await expect(vendor(page, "Lilac Hire")).toContainText("Same lines, the cheapest way: €440 + delivery (€20 less)");
  // The table set counts whole, the unknown delivery is said.
  await expect(vendor(page, "Moss Studio")).toContainText("€345");
  await expect(vendor(page, "Moss Studio")).toContainText("4 of 6 lines");
  // Two offers for the vases: one counts.
  await expect(vendor(page, "Fern & Co")).toContainText("€265 + delivery");
  await expect(vendor(page, "Fern & Co")).toContainText("The cheapest for these lines, before their delivery");
  await expect(vendor(page, "Reed Events")).toContainText("No price yet");
  await expect(vendor(page, "Reed Events")).toContainText("1 price to ask for");

  await expect(mix(page)).toContainText("€440 + delivery");
  await expect(mix(page)).toContainText("Lilac Hire, 4 lines");
  await expect(mix(page)).toContainText("Taking the lowest price on every line comes to €450 + delivery: €10 more");
  await expect(mix(page)).toContainText("Delivery to ask: Fern & Co.");
  await expect(mix(page)).toContainText("No price yet for: Arch");
});

test("sets two or three side by side on the lines they all price", async ({ page, supabase }) => {
  seedComparison(supabase);
  await page.goto("/vendors/compare");
  await expect(side(page)).toContainText("On the 4 lines they all price");
  await expect(side(page).locator("dl > div").filter({ hasText: "Lilac Hire" })).toContainText("€410");
  await expect(side(page).locator("dl > div").filter({ hasText: "Lilac Hire" })).toContainText("+€65");

  await side(page).getByRole("button", { name: "Fern & Co" }).click();
  // Moss sells the cloths only with the runners, which Fern does not have.
  await expect(side(page)).toContainText("On the 2 lines they all price");
  await expect(side(page)).toContainText("Vases, Candles");
  await expect(side(page)).toContainText("Delivery to ask: Fern & Co.");
  await expect(side(page).getByRole("button", { name: "Reed Events" })).toBeDisabled();
  await expect(page).toHaveURL(/with=lilac%2Cmoss%2Cfern/);

  await side(page).getByRole("button", { name: "Lilac Hire" }).click();
  await side(page).getByRole("button", { name: "Moss Studio" }).click();
  await expect(side(page)).toContainText("Pick at least two.");
  await side(page).getByRole("button", { name: "Reed Events" }).click();
  await expect(side(page)).toContainText("They have no line in common with a price");
});

test("shows each price by line: lowest, by piece, in a package, to ask, or none", async ({ page, supabase }) => {
  seedComparison(supabase);
  await page.goto("/vendors/compare?with=lilac,moss,fern");
  await expect(cell(page, "Fern & Co, Vases")).toContainText("€40Lowest€2 each+ 1 other offer");
  await expect(cell(page, "Lilac Hire, Vases")).toContainText("€3 each");
  await expect(cell(page, "Lilac Hire, Vases")).not.toContainText("Lowest");
  await expect(cell(page, "Moss Studio, Tablecloths")).toContainText("In a package€150 for 2 lines");
  await expect(cell(page, "Fern & Co, Candles")).toContainText("≈ €1.58 each");
  await expect(page.getByRole("row", { name: /Arch/ })).toContainText("No offer");

  // A phone keeps to the ones picked, and says when the lowest is not among them.
  await page.goto("/vendors/compare?with=lilac,reed");
  const vases = page.getByRole("row", { name: /Vases/ });
  if (phone(page)) {
    await expect(cell(page, "Fern & Co, Vases")).toHaveCount(0);
    await expect(vases).toContainText("Lowest: €40, Fern & Co");
  } else {
    await expect(cell(page, "Fern & Co, Vases")).toBeVisible();
    await expect(vases.getByText("Lowest: €40, Fern & Co")).toBeHidden();
  }
  await expect(cell(page, "Reed Events, Lanterns")).toContainText("Price to ask");
});

test("chooses an offer from the comparison, and takes it back", async ({ page, supabase }) => {
  seedComparison(supabase);
  await page.goto("/vendors/compare?with=lilac,moss");
  await cell(page, "Moss Studio, Tablecloths").click();
  const sheet = page.getByRole("dialog", { name: "Moss Studio, Tablecloths" });
  await expect(sheet).toContainText("Package: Tablecloths, Table runners");
  await expect(sheet.getByRole("link", { name: "Conversation with Moss Studio, Table set" })).toHaveAttribute("href", "/vendors/moss/conversation?offer=table-moss");
  await sheet.getByRole("button", { name: "Choose Moss Studio, Table set" }).click();
  await expect(sheet).toBeHidden();
  await expect(cell(page, "Moss Studio, Table runners")).toContainText("Chosen");
  const chosen = () => supabase.tables.budget_quotes.filter((q) => q.chosen_at).map((q) => q.id);
  await expect.poll(chosen).toEqual(["table-moss"]);
  // Another in its place says so first; the comparison itself has not moved.
  await expect(vendor(page, "Moss Studio")).toContainText("€345");
  await cell(page, "Lilac Hire, Tablecloths").click();
  await expect(page.getByRole("dialog")).toContainText("Takes the place of: Moss Studio (Tablecloths, Table runners)");
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect.poll(chosen).toEqual([]);

  await cell(page, "Moss Studio, Vases").click();
  await page.getByRole("dialog").getByRole("link", { name: "Open the line" }).click();
  await expect(page.getByRole("heading", { name: "Vases", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(side(page)).toContainText("Moss Studio");
  await expect(page).toHaveURL(/with=lilac/);
});

test("compares on another theme, a service or everything, signed lines aside", async ({ page, supabase }) => {
  seedComparison(supabase);
  Object.assign(supabase.tables.budget_quotes.find((q) => q.id === "vases-lilac")!, { chosen_at: "2026-12-01T10:00:08Z", signed_at: "2026-12-01T10:00:09Z" });
  await page.goto("/vendors/compare?on=service:decor");
  await expect(page.getByText("1 line already signed, not compared.")).toBeVisible();
  await expect(vendor(page, "Lilac Hire")).toContainText("4 of 5 lines, delivery already counted with your other lines");
  await page.getByLabel("Compare on").selectOption("category:Place");
  await expect(page.getByText("The Barn is the only one with an offer here.")).toBeVisible();
  await expect(mix(page)).toHaveCount(0);
  await expect(side(page)).toHaveCount(0);
  await page.getByLabel("Compare on").selectOption("all");
  await expect(vendor(page, "The Barn")).toContainText("1 of 6 lines");
  await expect(vendor(page, "The Barn")).toContainText("Nobody else has priced these lines");
});

test("lets a home-made offer compete, and leaves out a package that reaches further", async ({ page, supabase }) => {
  seedComparison(supabase);
  addQuote(supabase, "home-lanterns", ["line-lanterns"], "", 15, { supplier_id: null, home_made: true, made_by: "Robin" });
  addQuote(supabase, "barn-all", ["line-hall", "line-lanterns"], "barn", 4100, { name: "Hall and lanterns" });
  await page.goto("/vendors/compare?on=category:Decor");
  await expect(vendor(page, "Home-made")).toContainText("€15");
  await expect(page.getByText("Home-made: materials only, your time is not counted.")).toBeVisible();
  await expect(page.getByText(/Not counted, because the package also covers lines outside this comparison: The Barn/)).toBeVisible();
  // Without the lanterns to fetch from Lilac, their delivery is no longer worth it.
  await expect(mix(page)).toContainText("€330 + delivery");
});

test("says what to do without any offer, and with one vendor shows no link to compare", async ({ page, supabase }) => {
  await page.goto("/vendors/compare");
  await expect(page.getByText("No offer to compare yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "See the budget lines" })).toHaveAttribute("href", "/plan/budget");
  seedBudget(supabase);
  supabase.tables.budget_quotes = supabase.tables.budget_quotes.filter((q) => q.supplier_id === "lilac");
  await page.goto("/vendors");
  await expect(page.getByText("Lilac Hire").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Compare vendors" })).toHaveCount(0);
});

test("holds many vendors without widening the page", async ({ page, supabase }) => {
  seedComparison(supabase);
  for (let i = 1; i <= 6; i++) {
    supabase.tables.budget_suppliers.push({ ...supabase.tables.budget_suppliers[0], id: `more-${i}`, name: `Hire company ${i}` });
    addQuote(supabase, `vases-more-${i}`, ["line-vases"], `more-${i}`, 100 + i);
  }
  await page.goto("/vendors/compare");
  const totals = page.getByRole("region", { name: "Everything with one vendor" }).getByRole("listitem");
  await expect(totals).toHaveCount(5);
  await page.getByRole("button", { name: "See the 5 others" }).click();
  await expect(totals).toHaveCount(10);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  if (!phone(page)) {
    // The last column is reached by scrolling the table, its lines held.
    await cell(page, "Hire company 6, Vases").click();
    await expect(page.getByRole("dialog", { name: "Hire company 6, Vases" })).toBeVisible();
  }
});

test("reads in French at 320 px, without an accessibility fault nor a page wider than the screen", async ({ page, supabase }) => {
  seedComparison(supabase);
  await page.context().addCookies([{ name: "union.locale", value: "fr", url: "http://127.0.0.1" }]);
  if (phone(page)) await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/vendors/compare?with=lilac,moss,fern");
  await expect(page.getByRole("region", { name: "Côte à côte" })).toContainText("Sur les 2 postes où tous ont un prix");
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
  };
  await check("page");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("table").getByRole("button", { name: "Moss Studio, Vases" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await check("sheet");
});
