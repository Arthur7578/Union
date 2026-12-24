import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { seedBudget } from "./support/budget";
import { expect, test } from "./support/organiser";

// The budget: lines, their quotes, the choice, the signature. Only signed
// quotes are committed, and a supplier's delivery counts once. Runs on a phone
// and desktop, on the in-memory database (constraints: pgTAP).

const committed = (page: Page) => page.getByRole("region", { name: "Committed" });
const lineRow = (page: Page, name: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) });
const offer = (page: Page, supplier: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: supplier }) });

test("starts an empty budget from a suggestion, and adds a first quote", async ({ page, supabase }) => {
  await page.goto("/plan/budget");
  await expect(page.getByRole("heading", { name: "Where do you start?" })).toBeVisible();
  await page.getByRole("button", { name: "Flowers" }).click();

  await expect(page.getByRole("heading", { name: "Flowers", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Add a quote" }).click();
  const sheet = page.getByRole("dialog", { name: "New quote" });

  await sheet.getByRole("button", { name: "Add the quote" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Say which vendor it is.");
  await sheet.getByLabel("Vendor", { exact: true }).fill("Moss Studio");
  await sheet.getByLabel("Price for one, tax included (€)").fill("twelve");
  await sheet.getByRole("button", { name: "Add the quote" }).click();
  await expect(sheet.getByRole("alert")).toContainText("This is not a price");
  await sheet.getByLabel("Price for one, tax included (€)").fill("1,250.50");
  await sheet.getByLabel("Delivery by this vendor (€)").fill("0");
  await sheet.getByRole("button", { name: "Add the quote" }).click();

  await expect(sheet).toBeHidden();
  await expect(offer(page, "Moss Studio")).toContainText("€1,250.50");
  await expect(offer(page, "Moss Studio")).toContainText("Delivery included");
  await expect.poll(() => supabase.tables.budget_quotes).toMatchObject([{ unit_price: 1250.5, is_flat: false, to_confirm: false }]);
  expect(supabase.tables.budget_suppliers).toMatchObject([{ name: "Moss Studio", delivery_fee: 0 }]);
  expect(supabase.tables.budget_lines).toMatchObject([{ name: "Flowers", quantity: 1, wedding_id: "wedding-1" }]);
});

test("lists the lines by category with their stage, and filters them", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  await page.goto("/plan/budget");

  await expect(committed(page)).toContainText("€325");
  await expect(committed(page)).toContainText("€90 of it is delivery");
  await expect(lineRow(page, "Chairs")).toContainText("Quantity 100, Lilac Hire");
  await expect(lineRow(page, "Chairs")).toContainText("€235");
  await expect(lineRow(page, "Chairs")).toContainText("Committed");
  await expect(lineRow(page, "Tables")).toContainText("from €150");
  await expect(lineRow(page, "Tables")).toContainText("To choose");
  await expect(lineRow(page, "Cake")).toContainText("To price");
  await expect(page.getByRole("region", { name: "Hire" })).toContainText("€235 committed, 1 to choose");

  await page.getByRole("button", { name: "To choose 2" }).click();
  await expect(lineRow(page, "Chairs")).toHaveCount(0);
  await expect(lineRow(page, "Tables")).toBeVisible();
  await page.getByRole("button", { name: "Chosen 0" }).click();
  await expect(page.getByText("No line at this stage.")).toBeVisible();
});

test("choosing a quote plans it; signing it commits it, delivery once", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");

  // Cheapest first, and an unknown delivery is said, not hidden.
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["Fern & Co", "Lilac Hire"]);
  await expect(offer(page, "Fern & Co")).toContainText("Delivery: to ask");
  await expect(offer(page, "Fern & Co")).toContainText("Price to confirm");
  await expect(offer(page, "Lilac Hire")).toContainText("+ €90 delivery, only once");

  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  const deal = page.getByRole("region", { name: "Lilac Hire: 1 line" });
  await expect(deal).toContainText("€235 + €90 delivery = €325.");
  await expect(deal).toContainText("Planned, not committed yet.");

  await page.getByRole("link", { name: "Next line: Tables" }).click();
  await expect(offer(page, "Lilac Hire")).toContainText("Delivery already counted with your other lines");
  await expect(offer(page, "Fern & Co").getByRole("button", { name: /^Choose/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(committed(page)).toContainText("€0");
  await expect(committed(page)).toContainText("+ €475 chosen, not signed yet");

  await lineRow(page, "Tables").click();
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  await expect(page.getByRole("status")).toContainText("Lilac Hire: quote signed");
  await expect(page.getByRole("region", { name: "Lilac Hire: 2 lines" })).toContainText("Counted as committed.");
  await expect.poll(() => supabase.tables.budget_lines.map((l) => !!l.signed_at)).toEqual([true, true, false]);

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(committed(page)).toContainText("€475");
  await expect(committed(page)).not.toContainText("not signed yet");
});

test("undoes a choice and a signature", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");
  await page.getByRole("button", { name: "Choose Fern & Co" }).click();
  await expect(page.getByRole("region", { name: "Fern & Co: 1 line" })).toContainText("€190 + delivery, amount still to ask.");
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("region", { name: /1 line$/ })).toHaveCount(0);
  await expect.poll(() => supabase.tables.budget_lines[0].chosen_quote_id).toBeNull();

  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  // Signed: the quantity and the choice hold until the signature is taken back.
  await expect(page.getByRole("group", { name: "Quantity" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Choose/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Take the signature back" }).click();
  await expect(page.getByRole("group", { name: "Quantity" })).toBeVisible();
  await expect.poll(() => supabase.tables.budget_lines[0]).toMatchObject({ signed_at: null, chosen_quote_id: "q-chairs-lilac" });
});

test("changes the quantity, edits and deletes a line", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");
  const more = page.getByRole("button", { name: "More: Quantity" });
  await more.click();
  await more.click();
  await expect(offer(page, "Lilac Hire")).toContainText("€239.70");
  await expect.poll(() => supabase.tables.budget_lines[0].quantity).toBe(102);

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Edit the line" });
  await sheet.getByLabel("Quantity").fill("0");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByRole("alert")).toContainText("The quantity goes from 1 to 9,999.");
  await sheet.getByLabel("Quantity").fill("80");
  await sheet.getByLabel("Name").fill("Ceremony chairs");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Ceremony chairs" })).toBeVisible();
  await expect.poll(() => supabase.tables.budget_lines[0]).toMatchObject({ name: "Ceremony chairs", quantity: 80, category: "Hire" });

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("button", { name: "Delete this line" }).click();
  await expect(sheet.getByRole("alert")).toContainText("Delete “Ceremony chairs” and its 2 quotes?");
  await sheet.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/budget$/);
  await expect(lineRow(page, "Tables")).toBeVisible();
  await expect(lineRow(page, "Ceremony chairs")).toHaveCount(0);
  await expect.poll(() => supabase.tables.budget_lines.length).toBe(2);
});

test("edits a quote, refuses the same vendor twice, and deletes a quote", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-tables");
  await page.getByRole("button", { name: "Add a quote" }).click();
  const add = page.getByRole("dialog", { name: "New quote" });
  await add.getByLabel("Vendor", { exact: true }).fill("lilac hire");
  await add.getByRole("button", { name: "Add the quote" }).click();
  await expect(add.getByRole("alert")).toContainText("already has a quote on this line");
  await add.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Edit the quote from Fern & Co" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the quote" });
  await edit.getByLabel("Price for one, tax included (€)").fill("9");
  await edit.getByLabel("Delivery by this vendor (€)").fill("35");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(offer(page, "Fern & Co")).toContainText("€108");
  await expect(offer(page, "Fern & Co")).toContainText("+ €35 delivery, only once");
  await expect.poll(() => supabase.tables.budget_suppliers.find((s) => s.id === "fern")?.delivery_fee).toBe(35);

  await page.getByRole("button", { name: "Choose Fern & Co" }).click();
  await page.getByRole("button", { name: "Edit the quote from Fern & Co" }).click();
  await edit.getByRole("button", { name: "Delete this quote" }).click();
  await expect(offer(page, "Fern & Co")).toHaveCount(0);
  await expect.poll(() => supabase.tables.budget_lines[1].chosen_quote_id).toBeNull();
});

test("lists the vendors with one delivery each, changes it and signs from there", async ({ page, supabase }) => {
  seedBudget(supabase);
  supabase.tables.budget_lines[0].chosen_quote_id = "q-chairs-fern";
  await page.goto("/vendors");
  const fern = offer(page, "Fern & Co");
  await expect(fern).toContainText("€190 + delivery");
  await expect(offer(page, "Lilac Hire")).toContainText("A price for 2 lines");

  await fern.getByRole("button", { name: "Edit the delivery of Fern & Co" }).click();
  const sheet = page.getByRole("dialog", { name: "Delivery, Fern & Co" });
  await sheet.getByLabel("Delivery by this vendor (€)").fill("60");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(fern).toContainText("€250");
  await fern.getByRole("button", { name: "Mark the quote as signed: Fern & Co" }).click();
  await expect(fern.getByRole("button", { name: /as signed/ })).toHaveCount(0);
  await expect(fern).toContainText("Committed");
  await expect.poll(() => supabase.tables.budget_lines[0].signed_at).toBeTruthy();
});

test("keeps a change that could not be saved, across pages, until it is", async ({ page, context, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");
  await expect(offer(page, "Lilac Hire")).toBeVisible();
  let offline = true;
  await context.route("**/rest/v1/budget_lines*", (route) =>
    offline && route.request().method() === "PATCH" ? route.abort() : route.fallback(),
  );
  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Not saved yet." });
  await expect(alert).toBeVisible();
  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(lineRow(page, "Chairs")).toContainText("Chosen");
  await expect(alert).toBeVisible();

  offline = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).toBeHidden();
  await expect.poll(() => supabase.tables.budget_lines[0].chosen_quote_id).toBe("q-chairs-lilac");
});

test("says so when someone else changed the choice before the signature", async ({ page, supabase }) => {
  seedBudget(supabase);
  supabase.tables.budget_lines[0].chosen_quote_id = "q-chairs-lilac";
  await page.goto("/plan/budget/line-chairs");
  await expect(page.getByRole("region", { name: "Lilac Hire: 1 line" })).toBeVisible();
  supabase.tables.budget_lines[0].chosen_quote_id = "q-chairs-fern";
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Someone else changed the budget" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fern & Co: 1 line" })).toContainText("Planned, not committed yet.");
  expect(supabase.tables.budget_lines[0].signed_at).toBeNull();
});

test("says when the line is gone", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/nowhere");
  await expect(page.getByText("This line is no longer in the budget.")).toBeVisible();
});

test("has no accessibility fault, sheets included", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  supabase.tables.budget_lines[1].chosen_quote_id = "q-tables-lilac";
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
  };
  for (const [path, sign] of [["/plan/budget", "Chairs"], ["/plan/budget/line-chairs", "Fern & Co"], ["/plan/budget/line-tables", "Fern & Co"], ["/vendors", "Fern & Co"]]) {
    await page.goto(path);
    await expect(page.getByText(sign).first()).toBeVisible();
    await check(path);
  }
  for (const [path, button] of [["/plan/budget", "Add a line"], ["/plan/budget/line-tables", "Add a quote"]]) {
    await page.goto(path);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await check(button);
  }
});
