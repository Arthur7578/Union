import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addPayment, addQuote, seedBudget } from "./support/budget";
import { expect, test } from "./support/organiser";

// One vendor's page: who to call, place, website, note, payments; their
// contact on the timeline. Offers, signature and the sample conversation are in
// couple-budget.spec.ts. In-memory database (access: vendor_page_payments.test.sql).

const contacts = (page: Page) => page.getByRole("list", { name: "Contacts" }).getByRole("listitem");
const contact = (id: string, extra: object) => ({ id, wedding_id: "wedding-1", supplier_id: "lilac", name: null, role: null, phone: null, email: null, created_at: id, ...extra });

test("holds several contacts, a tap away from a call or an email", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/vendors/lilac");
  await expect(page.getByText("Guests never see it.")).toBeVisible();
  await page.getByRole("button", { name: "Add a contact" }).click();
  const form = page.getByRole("dialog", { name: "New contact" });
  const add = form.getByRole("button", { name: "Add", exact: true });
  await add.click();
  await expect(form.getByRole("alert")).toHaveText("Give a name, a phone number or an email.");
  await form.getByLabel("Name", { exact: true }).fill("Robin");
  await form.getByLabel("Phone", { exact: true }).fill("+33 (0)6 00 00 00 00");
  await form.getByLabel("Email", { exact: true }).fill("robin");
  await add.click();
  await expect(form.getByRole("alert")).toHaveText("This is not an email address.");
  await form.getByLabel("Email", { exact: true }).fill("robin@lilac.example");
  await add.click();
  await expect(page.getByRole("link", { name: "Call Robin" })).toHaveAttribute("href", "tel:+33600000000");
  await expect(page.getByRole("link", { name: "Email Robin" })).toHaveAttribute("href", "mailto:robin@lilac.example");

  await page.getByRole("button", { name: "Add a contact" }).click();
  await form.getByLabel("Role (optional)").fill("On the day");
  await form.getByLabel("Phone", { exact: true }).fill("06 00 00 00 01");
  await add.click();
  await expect(contacts(page)).toHaveCount(2);
  await expect.poll(() => supabase.tables.budget_supplier_contacts).toMatchObject([{ name: "Robin", supplier_id: "lilac" }, { name: null, role: "On the day", email: null }]);

  await page.getByRole("button", { name: "Edit the contact Robin" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete this contact" }).click();
  await expect(contacts(page)).toHaveCount(1);
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(contacts(page)).toHaveCount(2);
});

test("notes where they are, their website and why the couple likes them", async ({ page, supabase }) => {
  seedBudget(supabase);
  supabase.tables.budget_supplier_contacts = [contact("c1", { name: "Robin" })];
  await page.goto("/vendors/lilac");
  await page.getByRole("button", { name: "Edit the vendor" }).click();
  const form = page.getByRole("dialog", { name: "Edit the vendor" });
  await form.getByLabel("Where they are based").fill("Lyon");
  await form.getByLabel("Website").fill("javascript:alert(1)");
  await form.getByLabel("Your note (optional)").fill("Kind on the phone.\nSeen at a friend's wedding.");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toContainText("This is not a website.");
  await form.getByLabel("Website").fill("lilac.example");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Open the website lilac.example" })).toHaveAttribute("href", "https://lilac.example/");
  await expect(page.getByRole("region", { name: "Your note" })).toContainText("Kind on the phone.");
  await expect(page.getByText("Lyon")).toBeVisible();
  // Editing the vendor keeps who to call there.
  await expect(contacts(page)).toHaveCount(1);
  await expect.poll(() => supabase.tables.budget_suppliers[0]).toMatchObject({ place: "Lyon", website: "lilac.example", delivery_fee: 90, services: ["flowers"] });
  // The directory of vendors does not exist: nothing offers it.
  await expect(page.getByText(/directory/i)).toHaveCount(0);
});

test("says what is paid, what is left, and when the payments do not add up", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  await page.goto("/vendors/lilac");
  const payments = page.getByRole("region", { name: "Payments" });
  await expect(payments).toContainText("Paid€0Left to pay€325");
  await payments.getByRole("button", { name: "Add a payment" }).click();
  const form = page.getByRole("dialog", { name: "New payment" });
  await expect(form.getByLabel("Paid to")).toHaveValue("lilac");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  // They made two offers: Union asks which, rather than guess.
  await expect(form.getByRole("alert")).toHaveText("Say which offer it is for.");
  await form.getByLabel("For which offer").selectOption("Chairs · €235");
  await form.getByRole("button", { name: "Deposit", exact: true }).click();
  await form.getByLabel("Amount (€)").fill("100");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(payments).toContainText("€225 of what is signed is not in your payments yet.");
  await payments.getByRole("checkbox", { name: "Mark as paid: Deposit, Chairs, Lilac Hire" }).click();
  await expect(payments).toContainText("Paid€100Left to pay€225");

  // What is left to plan is one tap away.
  const chairs = page.getByRole("region", { name: "2 offers" }).getByRole("listitem").filter({ hasText: "€235" });
  await expect(chairs).toContainText("€100 paid, €225 left to pay");
  await expect(chairs).toContainText("€225 with no payment planned yet");
  await chairs.getByRole("button", { name: "Add a payment for Chairs" }).click();
  await expect(form.getByLabel("For which offer")).toHaveValue("q-chairs-lilac");
  await form.getByLabel("What it is").first().fill("Balance");
  await form.getByRole("button", { name: "What is left to plan: €225" }).click();
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(payments.getByRole("listitem")).toHaveCount(2);
  await expect(payments).not.toContainText("not in your payments");
  await expect(chairs).toContainText("Next: Balance, €225");
  await expect.poll(() => supabase.tables.budget_payments).toMatchObject([
    { label: "Deposit", amount: 100, status: "paid", supplier_id: "lilac", quote_id: "q-chairs-lilac" }, { label: "Balance", amount: 225, status: "due", supplier_id: "lilac", quote_id: "q-chairs-lilac" },
  ]);
});

test("does not let a vendor who was paid be deleted with the money", async ({ page, supabase }) => {
  seedBudget(supabase);
  addPayment(supabase, "p1", "Deposit", 50, { supplier_id: "lilac", status: "paid" });
  addPayment(supabase, "p2", "Deposit", 60, { supplier_id: "fern" });
  await page.goto("/vendors/lilac");
  await expect(page.getByRole("region", { name: "Payments" })).toContainText("Nothing is signed with this vendor yet");
  await page.getByRole("button", { name: "Edit the vendor" }).click();
  const form = page.getByRole("dialog", { name: "Edit the vendor" });
  await expect(form).toContainText("To delete them, delete what was paid first.");
  await expect(form.getByRole("button", { name: "Delete this vendor" })).toHaveCount(0);

  await page.goto("/vendors/fern");
  await page.getByRole("button", { name: "Edit the vendor" }).click();
  await form.getByRole("button", { name: "Delete this vendor" }).click();
  await expect(form.getByRole("alert")).toContainText("with 2 offers and 1 planned payment?");
  await form.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/vendors$/);
  await expect.poll(() => supabase.tables.budget_payments.map((p) => p.id)).toEqual(["p1"]);
});

test("gives the vendor's contact on the timeline, to the organisers", async ({ page, supabase }) => {
  seedBudget(supabase);
  supabase.tables.budget_supplier_contacts = [contact("c1", { name: "Robin", phone: "0600000000" })];
  await page.goto("/plan/weekend");
  await page.getByRole("button", { name: /The ceremony/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Vendor", { exact: true }).selectOption("Lilac Hire");
  await expect(sheet.getByRole("link", { name: "Call Robin" })).toHaveAttribute("href", "tel:0600000000");
  await sheet.getByLabel("Vendor", { exact: true }).selectOption("Fern & Co");
  await expect(sheet.getByRole("link", { name: "Call Robin" })).toHaveCount(0);
  await expect(sheet).toContainText("No phone or email for this vendor yet.");
});

test("has no accessibility fault, sheets included, in French", async ({ page, context, supabase, baseURL }) => {
  await context.addCookies([{ name: "union.locale", value: "fr", url: baseURL! }]);
  seedBudget(supabase, { signed: true });
  addQuote(supabase, "q-set", ["line-tables", "line-cake"], "lilac", 300, { name: "Set", chosen_at: "2026-12-01T10:00:08Z" });
  addPayment(supabase, "p1", "Acompte", 50, { supplier_id: "lilac", status: "paid", paid_on: "2026-12-01" });
  addPayment(supabase, "p2", "Solde", 60, { supplier_id: "lilac", due_on: "2026-01-01" });
  Object.assign(supabase.tables.budget_suppliers[0], { website: "lilac.example", note: "Très gentils" });
  supabase.tables.budget_supplier_contacts = [contact("c1", { name: "Robin", phone: "0600000000", email: "robin@lilac.example" })];
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
  };
  await page.goto("/vendors/lilac");
  await expect(page.getByRole("region", { name: "Votre note" })).toBeVisible();
  await check("page");
  for (const name of ["Modifier le prestataire", "Ajouter un contact", "Ajouter un paiement"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await check(name);
    await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).click();
  }
});
