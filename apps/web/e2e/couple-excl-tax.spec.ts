import AxeBuilder from "@axe-core/playwright";
import { seedBudget } from "./support/budget";
import type { FakeSupabase } from "./support/fakeSupabase";
import { expect, test } from "./support/organiser";

// A price typed without tax: what it comes to shows before saving, what was
// typed is found again, and saving twice never adds the tax twice. Every sum
// stays tax included. Phone and desktop, on the in-memory database (the rule
// tying both prices: supabase/tests/database/offer_price_excl_tax.test.sql).

const newest = (supabase: FakeSupabase) => supabase.tables.budget_quotes.at(-1)!;

test("asks nothing more for a price tax included", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const sheet = page.getByRole("dialog", { name: "New vendor or offer" });
  await expect(sheet.getByRole("checkbox", { name: "This price excludes tax" })).not.toBeChecked();
  await expect(sheet.getByLabel("VAT rate (%)")).toHaveCount(0);
  await sheet.getByRole("textbox", { name: "Vendor" }).fill("Moss Bakery");
  await sheet.getByLabel("Price, tax included (€)").fill("400");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Moss Bakery" })).toContainText("€400");
  await expect.poll(() => newest(supabase)).toMatchObject({ unit_price: 400, price_excl_tax: null, tax_rate: null });
});

test("converts a price without tax, keeps what was typed, and never converts it twice", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const sheet = page.getByRole("dialog", { name: "New vendor or offer" });
  await sheet.getByRole("textbox", { name: "Vendor" }).fill("Moss Bakery");
  await sheet.getByLabel("Price, tax included (€)").fill("400");
  await sheet.getByText("This price excludes tax").click();
  await expect(sheet.getByLabel("Price, tax excluded (€)")).toHaveValue("400");
  await expect(sheet.getByLabel("VAT rate (%)")).toHaveValue("20");
  await expect(sheet.getByRole("status")).toHaveText("€480 tax included, of which €80 is VAT");
  await sheet.getByRole("button", { name: "10%" }).click();
  await expect(sheet.getByRole("status")).toHaveText("€440 tax included, of which €40 is VAT");
  await sheet.getByLabel("VAT rate (%)").fill("200");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet.getByRole("alert")).toContainText("The VAT rate goes from 0 to 100");
  await sheet.getByLabel("VAT rate (%)").fill("5.5");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("button", { name: "Add", exact: true }).click();

  const offer = page.getByRole("listitem").filter({ hasText: "Moss Bakery" });
  await expect(offer).toContainText("€422");
  await expect(offer).toContainText("Quoted at €400 excl. tax, VAT 5.5%");
  const typed = { unit_price: 422, price_excl_tax: 400, tax_rate: 5.5 };
  await expect.poll(() => newest(supabase)).toMatchObject(typed);

  // Opened again and saved for something else: the same price.
  await page.reload();
  await page.getByRole("button", { name: "Edit the offer from Moss Bakery" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the offer" });
  await expect(edit.getByLabel("Price, tax excluded (€)")).toHaveValue("400");
  await expect(edit.getByLabel("VAT rate (%)")).toHaveValue("5.5");
  await edit.getByLabel("Note (optional)").fill("Two tiers");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => newest(supabase)).toMatchObject({ note: "Two tiers", ...typed });

  // Unticked, the amount is taken as it reads.
  await page.getByRole("button", { name: "Edit the offer from Moss Bakery" }).click();
  await edit.getByText("This price excludes tax").click();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => newest(supabase)).toMatchObject({ unit_price: 400, price_excl_tax: null, tax_rate: null });
});

test("rounds the tax on the whole, and starts the vendor's next offer the same way", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");
  await page.getByRole("button", { name: "Edit the offer from Lilac Hire" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the offer" });
  await edit.getByLabel("Price for one, tax included (€)").fill("0.99");
  await edit.getByText("This price excludes tax").click();
  // 100 × 1.19 would be 119.
  await expect(edit.getByRole("status").first()).toHaveText("For all 100: €118.80 tax included, of which €19.80 is VAT");
  await edit.getByRole("button", { name: "Save" }).click();
  const offer = page.getByRole("listitem").filter({ hasText: "Lilac Hire" });
  await expect(offer).toContainText("€118.80");
  await expect(offer).toContainText("100 × €0.99 excl. tax");

  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const sheet = page.getByRole("dialog", { name: "New vendor or offer" });
  await sheet.getByRole("textbox", { name: "Vendor" }).fill("Fern & Co");
  await expect(sheet.getByRole("checkbox", { name: "This price excludes tax" })).not.toBeChecked();
  await sheet.getByRole("textbox", { name: "Vendor" }).fill("Lilac Hire");
  // Their latest priced offer, for the tables, is tax included.
  await expect(sheet.getByRole("checkbox", { name: "This price excludes tax" })).not.toBeChecked();
  Object.assign(supabase.tables.budget_quotes.find((q) => q.id === "q-tables-lilac")!, { unit_price: 165, price_excl_tax: 150, tax_rate: 10 });
  await page.reload();
  await page.getByRole("button", { name: "Add a vendor" }).click();
  await sheet.getByRole("textbox", { name: "Vendor" }).fill("Lilac Hire");
  await expect(sheet.getByRole("checkbox", { name: "This price excludes tax" })).toBeChecked();
  await expect(sheet.getByLabel("VAT rate (%)")).toHaveValue("10");
});

test("never asks about tax for what the couple makes", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Make it ourselves" }).click();
  await expect(page.getByLabel("Cost of materials (€)")).toBeVisible();
  await expect(page.getByText("This price excludes tax")).toHaveCount(0);
});
