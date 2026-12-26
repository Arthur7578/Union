import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addQuote, seedBudget } from "./support/budget";
import type { FakeSupabase } from "./support/fakeSupabase";
import { expect, test } from "./support/organiser";

// Following the decor and the equipment, from "how do we get it" to "it is
// here": rent or buy on an offer, who handles a line, ordered and received.
// Runs on a phone and desktop, on the in-memory database (constraints: pgTAP).

const lineRow = (page: Page, name: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) });
const offer = (page: Page, who: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: who, exact: true }) });
const steps = (page: Page) => page.getByRole("group", { name: "Filter the lines" });
const status = (supabase: FakeSupabase, line: string) => supabase.tables.budget_quote_lines.filter((l) => l.line_id === line).map((l) => `${l.quote_id} ${l.supply_status}`).sort();

/** On top of the chairs (signed, Lilac), the tables and the cake: a package
 *  from Lilac, an arch made by Robin, and a DJ. */
function seedDecor(supabase: FakeSupabase): void {
  seedBudget(supabase, { signed: true });
  const add = (id: string, name: string, service: string) =>
    supabase.tables.budget_lines.push({ ...supabase.tables.budget_lines[2], id, name, service, created_at: `2026-12-01T11:00:0${supabase.tables.budget_lines.length}Z` });
  add("line-candles", "Candles", "decor");
  add("line-linen", "Tablecloths", "decor");
  add("line-arch", "Arch", "decor");
  add("line-dj", "DJ", "music");
  const chosen_at = "2026-12-01T10:00:08Z";
  addQuote(supabase, "q-set", ["line-candles", "line-linen"], "lilac", 80, { chosen_at, sourcing: "rent" });
  addQuote(supabase, "q-arch", ["line-arch"], "", 20, { supplier_id: null, home_made: true, made_by: "Robin", chosen_at });
}
const openOrders = async (page: Page) => {
  await page.goto("/plan/budget");
  await page.getByRole("button", { name: "Orders" }).click();
};

test("shows what is left to find, make, order and receive, and by whom", async ({ page, supabase }) => {
  seedDecor(supabase);
  supabase.tables.budget_lines[1].handled_by = "Camille";
  await page.goto("/plan/budget");
  const figure = page.getByRole("region", { name: "Forecast" }).locator(".ds-figure");
  const before = await figure.textContent();
  await page.getByRole("button", { name: "Orders" }).click();
  await expect(figure).toHaveText(before!);

  await expect(steps(page).getByRole("button")).toHaveText(["All 6", "To find 2", "To make 1", "To order 3"]);
  await expect(lineRow(page, "Tables")).toContainText("Handled by Camille");
  await expect(lineRow(page, "Candles")).toContainText("Lilac Hire, rented");
  await expect(lineRow(page, "Arch")).toContainText("Home-made by Robin");
  await expect(lineRow(page, "Arch")).toContainText("To make");
  // A DJ is neither ordered nor received; it is said, not lost.
  await expect(lineRow(page, "DJ")).toHaveCount(0);
  await expect(page.getByText("1 line not shown: a service with nothing to order or receive.")).toBeVisible();

  const people = page.getByRole("group", { name: "Who handles it" });
  await people.getByRole("button", { name: "Robin" }).click();
  await expect(steps(page).getByRole("button")).toHaveText(["All 1", "To make 1"]);
  await expect(lineRow(page, "Tables")).toHaveCount(0);
  await people.getByRole("button", { name: "No one yet" }).click();
  await steps(page).getByRole("button", { name: /^To find/ }).click();
  await expect(lineRow(page, "Cake")).toBeVisible();
  await expect(lineRow(page, "Candles")).toHaveCount(0);

  // The view and the usual groupings are kept when coming back.
  await page.getByLabel("Group by").selectOption("Stage");
  await page.reload();
  await expect(page.getByRole("region", { name: "To order" }).getByRole("link")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "To make" }).getByRole("link")).toHaveCount(1);
});

test("marks a delivery from the list, part of a package included, and takes it back", async ({ page, supabase }) => {
  seedDecor(supabase);
  await openOrders(page);
  await page.getByRole("button", { name: "Update several" }).click();
  const sheet = page.getByRole("dialog", { name: "Update several lines" });
  await sheet.getByRole("button", { name: "Update", exact: true }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Choose what to change.");
  await sheet.getByLabel("Mark as").selectOption("Returned");
  // Only what is rented goes back, and only a vendor's thing is received.
  await expect(sheet.getByRole("checkbox")).toHaveCount(3);
  await sheet.getByLabel("Mark as").selectOption("Received");
  await expect(sheet.getByRole("checkbox", { name: /^Arch/ })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Update", exact: true }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Tick at least one line.");
  await sheet.getByRole("checkbox", { name: "All of: Lilac Hire" }).check();
  await sheet.getByRole("checkbox", { name: /^Tablecloths/ }).uncheck();
  await sheet.getByRole("button", { name: "Update 2 lines" }).click();
  await expect(sheet).toBeHidden();
  await expect(lineRow(page, "Chairs")).toContainText("Received");
  await expect(lineRow(page, "Tablecloths")).toContainText("To order");
  // Signed or not, paid or not: received is a fact of its own.
  await expect.poll(() => status(supabase, "line-candles")).toEqual(["q-set received"]);
  expect(status(supabase, "line-chairs")).toEqual(["q-chairs-fern todo", "q-chairs-lilac received"]);
  expect(supabase.tables.budget_quotes.find((q) => q.id === "q-set")!.signed_at).toBeNull();

  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(lineRow(page, "Chairs")).toContainText("To order");
  await expect.poll(() => status(supabase, "line-candles")).toEqual(["q-set todo"]);
});

test("gives several lines to someone, who makes what is home-made", async ({ page, supabase }) => {
  seedDecor(supabase);
  await openOrders(page);
  await page.getByRole("button", { name: "Update several" }).click();
  const sheet = page.getByRole("dialog", { name: "Update several lines" });
  await sheet.getByRole("textbox", { name: "Now handled by (optional)" }).fill("Camille");
  await sheet.getByRole("checkbox", { name: /^Cake/ }).check();
  await sheet.getByRole("checkbox", { name: /^Arch/ }).check();
  await sheet.getByRole("button", { name: "Update 2 lines" }).click();
  await expect(lineRow(page, "Cake")).toContainText("Handled by Camille");
  await expect(lineRow(page, "Arch")).toContainText("Home-made by Camille");
  await expect.poll(() => supabase.tables.budget_quotes.find((q) => q.id === "q-arch")!.made_by).toBe("Camille");
  expect(supabase.tables.budget_lines.find((l) => l.id === "line-cake")!.handled_by).toBe("Camille");
});

test("follows one line: who handles it, rent or buy, then ordered, received and returned", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-tables");
  // Nothing chosen: nothing to order yet.
  await expect(page.getByRole("group", { name: "Order and delivery" })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit the line" });
  await edit.getByRole("textbox", { name: "Who handles it (optional)" }).fill("Robin");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Handled by Robin")).toBeVisible();
  await expect.poll(() => supabase.tables.budget_lines[1].handled_by).toBe("Robin");

  await offer(page, "Lilac Hire").getByRole("button", { name: /^Edit/ }).click();
  const quote = page.getByRole("dialog", { name: "Edit the offer" });
  await quote.getByRole("group", { name: "Rent or buy (optional)" }).getByRole("button", { name: "Rent", exact: true }).click();
  await quote.getByRole("button", { name: "Save" }).click();
  await expect(offer(page, "Lilac Hire")).toContainText("Rented");
  await expect.poll(() => supabase.tables.budget_quotes.find((q) => q.id === "q-tables-lilac")!.sourcing).toBe("rent");

  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  const supply = page.getByRole("group", { name: "Order and delivery" });
  await expect(supply.getByRole("button")).toHaveText(["To order", "Ordered", "Received", "Returned"]);
  await expect(supply.getByRole("button", { name: "To order" })).toHaveAttribute("aria-pressed", "true");
  await supply.getByRole("button", { name: "Received" }).click();
  await expect(supply.getByRole("button", { name: "Received" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => status(supabase, "line-tables")).toEqual(["q-tables-fern todo", "q-tables-lilac received"]);

  // Making it starts from the name already there.
  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await edit.getByRole("textbox", { name: "Who handles it (optional)" }).fill("Camille");
  await edit.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Make it ourselves" }).click();
  await expect(page.getByRole("dialog", { name: "Make it ourselves" }).getByLabel("Who makes it (optional)")).toHaveValue("Camille");
});

test("asks nothing of this about a service", async ({ page, supabase }) => {
  seedDecor(supabase);
  addQuote(supabase, "q-dj", ["line-dj"], "fern", 900, { chosen_at: "2026-12-01T10:00:08Z" });
  await page.goto("/plan/budget/line-dj");
  await expect(offer(page, "Fern & Co")).toBeVisible();
  await expect(page.getByRole("group", { name: "Order and delivery" })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog").getByLabel("Name")).toBeVisible();
  await expect(page.getByRole("dialog").getByLabel("Who handles it (optional)")).toHaveCount(0);

  // With services only, the budget looks as it did.
  supabase.tables.budget_lines = supabase.tables.budget_lines.filter((l) => l.id === "line-dj");
  await page.goto("/plan/budget");
  await expect(lineRow(page, "DJ")).toBeVisible();
  await expect(page.getByRole("button", { name: "Orders" })).toHaveCount(0);
});

test("a vendor's page says what has arrived, and takes in a delivery", async ({ page, supabase }) => {
  seedDecor(supabase);
  await page.goto("/vendors/lilac");
  await page.getByRole("button", { name: "Update what arrived" }).click();
  const sheet = page.getByRole("dialog", { name: "Update several lines" });
  await expect(sheet.getByLabel("Mark as")).toHaveValue("received");
  await sheet.getByRole("checkbox", { name: /^Candles/ }).check();
  await sheet.getByRole("button", { name: "Update 1 line" }).click();
  await expect(page.getByText("Candles: received, Tablecloths: to order")).toBeVisible();
  await expect.poll(() => status(supabase, "line-candles")).toEqual(["q-set received"]);
  await expect(page.getByRole("link", { name: /^Conversation with Lilac Hire/ }).first()).toBeVisible();
});

test("reads in French at 320 px, without an accessibility fault", async ({ page, supabase }) => {
  seedDecor(supabase);
  supabase.tables.budget_lines[1].handled_by = "Camille";
  await page.setViewportSize({ width: 320, height: 720 });
  await page.context().addCookies([{ name: "union.locale", value: "fr", url: "http://127.0.0.1" }]);
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)}`)), where).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
    const cut = await page.locator(".ds-segments button").evaluateAll((all) => all.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
    expect(cut, where).toEqual([]);
  };
  await page.goto("/plan/budget");
  await page.getByRole("button", { name: "Commandes" }).click();
  await expect(lineRow(page, "Tables")).toContainText("Géré par Camille");
  await check("list");
  await page.getByRole("button", { name: "Mettre à jour plusieurs postes" }).click();
  await expect(page.getByRole("dialog", { name: "Mettre à jour plusieurs postes" })).toBeVisible();
  await check("sheet");
  await page.goto("/plan/budget/line-candles");
  await expect(page.getByRole("group", { name: "Commande et réception" }).getByRole("button")).toHaveText(["À commander", "Commandé", "Reçu", "Rendu"]);
  await check("line");
});
