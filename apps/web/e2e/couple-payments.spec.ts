import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addPayment, seedBudget } from "./support/budget";
import { expect, test } from "./support/organiser";
import { day, task } from "./support/tasks";

// Budget › Payments, the payments due on Today, and what Union points out in
// the budget. In-memory database (constraints: vendor_page_payments.test.sql).

const group = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const labels = (page: Page, name: string) => group(page, name).getByRole("listitem");

test("starts empty, then takes a payment to a shop, with who pays, and no vendor invented", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/payments");
  await expect(page.getByText("Union pays nobody and sends no reminder.")).toBeVisible();
  await page.getByRole("button", { name: "Add a payment" }).click();
  const form = page.getByRole("dialog", { name: "New payment" });
  const add = form.getByRole("button", { name: "Add", exact: true });
  await add.click();
  await expect(form.getByRole("alert")).toHaveText("Say what the payment is.");
  await form.getByRole("textbox", { name: "What it is" }).fill("Cake ingredients");
  await form.getByLabel("Amount (€)").fill("0");
  await add.click();
  await expect(form.getByRole("alert")).toContainText("Give the amount.");
  await form.getByLabel("Amount (€)").fill("42.50");
  await form.getByLabel("For which line of the budget").selectOption("Cake");
  await form.getByRole("button", { name: "Paid", exact: true }).click();
  await form.getByLabel("Paid on (optional)").fill("2026-12-02");
  await form.getByRole("textbox", { name: "Who pays (optional)" }).fill("Daniel's parents");
  await add.click();
  await expect(labels(page, "Already paid")).toContainText("Cake ingredients, Cake");
  await expect(page.getByText("Paid: €42.50. Nothing is signed for it")).toBeVisible();
  await expect(group(page, "Who pays")).toContainText("Daniel's parents€42.50 paid");
  await expect.poll(() => supabase.tables.budget_payments).toMatchObject([
    { supplier_id: null, line_id: "line-cake", amount: 42.5, status: "paid", paid_on: "2026-12-02", payer_name: "Daniel's parents" },
  ]);
  expect(supabase.tables.budget_suppliers).toHaveLength(2);
  // It is not in the forecast, and Union says so.
  await page.getByRole("link", { name: "By line" }).click();
  await expect(page.getByRole("link", { name: /€42.50 in your payments is not in the forecast/ })).toHaveAttribute("href", "/plan/budget/payments");
});

test("orders the schedule, and one tap marks a payment paid, with the way back", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  addPayment(supabase, "p1", "Second", 25, { supplier_id: "lilac", due_on: day(40) });
  addPayment(supabase, "p2", "Overdue", 100, { supplier_id: "lilac", due_on: day(-3) });
  addPayment(supabase, "p3", "Someday", 200, { supplier_id: "lilac", status: "check" });
  await page.goto("/plan/budget/payments");
  await expect(labels(page, "To pay")).toHaveCount(2);
  await expect(labels(page, "To pay").nth(0)).toContainText("Overdue");
  await expect(labels(page, "To pay").nth(0)).toContainText("Late");
  await expect(labels(page, "To pay").nth(1)).not.toContainText("Late");
  await expect(labels(page, "No date")).toContainText("To check");
  const card = group(page, "Committed");
  await expect(card).toContainText("€325Paid€0Left to pay€325");

  await page.getByRole("checkbox", { name: "Mark as paid: Overdue, Lilac Hire" }).click();
  await expect(card).toContainText("Paid€100Left to pay€225");
  await expect(labels(page, "Already paid")).toContainText("paid on");
  await expect.poll(() => supabase.tables.budget_payments[1]).toMatchObject({ status: "paid", paid_on: day(0) });
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(card).toContainText("Paid€0Left to pay€325");
  await expect.poll(() => supabase.tables.budget_payments[1]).toMatchObject({ status: "due", paid_on: null });

  await page.getByRole("button", { name: /^Second/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete this payment" }).click();
  await expect(labels(page, "To pay")).toHaveCount(1);

  // The committed amount and the forecast do not move with what is paid.
  await page.getByRole("link", { name: "By line" }).click();
  await expect(group(page, "Forecast")).toContainText("Paid€0Left to pay€325");
});

test("says what a deposit was for and what is left, even before the price is known", async ({ page, supabase }) => {
  seedBudget(supabase);
  // As with a venue: several offers, a deposit already paid, and no price written down.
  addPayment(supabase, "p1", "Deposit", 1500, { supplier_id: "fern", quote_id: "q-tables-fern", status: "paid", paid_on: "2026-07-01" });
  addPayment(supabase, "p2", "Second payment", 1000, { supplier_id: "fern", quote_id: "q-tables-fern", due_on: day(-1) });
  addPayment(supabase, "p3", "Extra", 10, { supplier_id: "fern" });
  await page.goto("/plan/budget/payments");
  const offers = group(page, "Where each offer stands");
  await expect(offers.getByRole("listitem")).toHaveCount(1);
  await expect(offers).toContainText("Fern & Co · Quote to ask for");
  await expect(offers).toContainText("€1,500 paid. Add the price to see what is left.");
  await expect(offers).toContainText("Next: Second payment, €1,000");
  await expect(labels(page, "Already paid")).toContainText("Deposit, Tables");
  // One that says nothing shows it, and can be put right.
  await expect(labels(page, "No date")).toContainText("offer not said");
  await page.getByRole("button", { name: /^Extra/ }).click();
  const form = page.getByRole("dialog", { name: "Edit the payment" });
  await form.getByLabel("For which offer").selectOption("Chairs · €190");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(labels(page, "No date")).toContainText("Extra, Chairs");
  await expect.poll(() => supabase.tables.budget_payments[2].quote_id).toBe("q-chairs-fern");

  // Union points at the price, on the line's own page.
  await page.getByRole("link", { name: "By line" }).click();
  await page.getByRole("link", { name: /^Fern & Co, Tables: €1,500 paid, but no price/ }).click();
  await expect(page.getByRole("heading", { name: "Tables", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Payments" }).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Edit the offer from Fern & Co" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the offer" });
  await expect(edit).toContainText("To delete it, delete what was paid first.");
  await edit.getByLabel("Price, tax included (€)").fill("5000");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("€1,500 paid, €3,500 left to pay")).toBeVisible();
  await expect(page.getByText("€2,500 with no payment planned yet")).toBeVisible();
  await page.goto("/plan/budget");
  await expect(page.getByRole("link", { name: /^Fern & Co, Tables: €1,500 paid, but not marked as signed/ })).toBeVisible();
});

test("adds a payment from a line, for the offer chosen there", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  await page.goto("/plan/budget/line-chairs");
  await page.getByRole("region", { name: "Payments" }).getByRole("button", { name: "Add a payment" }).click();
  const form = page.getByRole("dialog", { name: "New payment" });
  await expect(form.getByLabel("Paid to")).toHaveValue("lilac");
  await expect(form.getByLabel("For which offer")).toHaveValue("q-chairs-lilac");
  await form.getByRole("button", { name: "Deposit", exact: true }).click();
  await form.getByLabel("Amount (€)").fill("100");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("€0 paid, €325 left to pay")).toBeVisible();
  await expect.poll(() => supabase.tables.budget_payments).toMatchObject([{ supplier_id: "lilac", quote_id: "q-chairs-lilac", amount: 100 }]);
});

test("shows payments due among the tasks on Today, never copied into them", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  supabase.tables.tasks = [task("t1", "Call the town hall", { due_on: day(1) })];
  addPayment(supabase, "p1", "Deposit", 100, { supplier_id: "lilac", due_on: day(-1) });
  addPayment(supabase, "p2", "Balance", 225, { supplier_id: "lilac", due_on: day(30) });
  await page.goto("/today");
  const list = page.getByRole("list", { name: "Your tasks and payments" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").nth(0)).toContainText("Pay Lilac Hire: Deposit");
  await expect(list.getByRole("listitem").nth(1)).toContainText("Call the town hall");
  await expect(page.getByText("1 payment late")).toBeVisible();
  await list.getByRole("checkbox", { name: "Mark as paid: Deposit, Lilac Hire" }).click();
  await expect(page.getByText("1 payment late")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Your tasks" }).getByRole("listitem")).toHaveCount(1);
  await expect.poll(() => supabase.tables.budget_payments[0].status).toBe("paid");
  expect(supabase.tables.tasks).toHaveLength(1);
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await list.getByRole("link", { name: /Pay Lilac Hire/ }).click();
  await expect(page.getByRole("heading", { name: "Payments", level: 1 })).toBeVisible();
});

test("says first what Union will point out, then only what the figures show", async ({ page, supabase }) => {
  await page.goto("/plan/budget");
  await expect(page.getByText("Once your first prices are in, Union will point out here")).toBeVisible();

  seedBudget(supabase, { signed: true });
  supabase.tables.budget_quotes.find((q) => q.id === "q-tables-fern")!.unit_price = 80;
  supabase.tables.budget_quotes.find((q) => q.id === "q-tables-fern")!.chosen_at = "2026-12-01T10:00:08Z";
  supabase.tables.budget_categories[0].planned_amount = 200;
  supabase.tables.budget_targets = [{ wedding_id: "wedding-1", amount: 300 }];
  supabase.tables.budget_lines.push({ ...supabase.tables.budget_lines[2], id: "line-arch", name: "Arch", service: "decor" });
  addPayment(supabase, "p1", "Deposit", 100, { supplier_id: "lilac" });
  await page.reload();
  const notes = group(page, "What Union noticed");
  // A few at a time; the cake is left to the suggested tasks.
  await expect(notes.getByRole("listitem")).toHaveCount(3);
  await notes.getByRole("button", { name: "See 2 more" }).click();
  await expect(notes.getByRole("listitem")).toContainText([
    "Your target is exceeded by at least €105", "Ceremony: envelope exceeded by at least €35", "Lilac Hire: €225 signed but not in your payments",
    "Delivery to ask: Fern & Co", "No offer yet: Arch",
  ]);
  await expect(notes).not.toContainText("Cake");
  await expect(notes).not.toContainText(/saving/i);
  // Each leads to where it is fixed.
  await notes.getByRole("button", { name: /^Your target/ }).click();
  await expect(page.getByRole("dialog", { name: "Target budget" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await notes.getByRole("button", { name: /^Ceremony/ }).click();
  await expect(page.getByRole("dialog", { name: "Edit the theme" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(notes.getByRole("link", { name: /^No offer yet/ })).toHaveAttribute("href", "/plan/budget/line-arch");
  await notes.getByRole("link", { name: /^Delivery to ask/ }).click();
  await expect(page.getByRole("heading", { name: "Fern & Co", level: 1 })).toBeVisible();
});

test("has no accessibility fault, the form included", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  addPayment(supabase, "p1", "Deposit", 100, { supplier_id: "lilac", due_on: day(-1), payer_name: "Maya", note: "Transfer" });
  addPayment(supabase, "p2", "Balance", 225, { supplier_id: "lilac", status: "paid" });
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
  };
  await page.goto("/plan/budget/payments");
  await expect(page.getByRole("region", { name: "Who pays" })).toBeVisible();
  await check("page");
  await page.getByRole("button", { name: /^Deposit/ }).click();
  await expect(page.getByRole("dialog", { name: "Edit the payment" })).toBeVisible();
  await check("form");
  await page.goto("/today");
  await expect(page.getByText("Pay Lilac Hire: Deposit")).toBeVisible();
  await check("today");
});
