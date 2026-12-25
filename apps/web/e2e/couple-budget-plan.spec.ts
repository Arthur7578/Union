import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addQuote, budgetRpcs, seedBudget } from "./support/budget";
import type { FakeSupabase } from "./support/fakeSupabase";
import { expect, test } from "./support/organiser";

// Planning the budget from the top: the target, the envelopes of the themes,
// planned amounts, home-made offers, and lines filed by theme and moment. Each
// level replaces the one before, never adds to it. Runs on a phone and desktop,
// on the in-memory database (constraints: pgTAP).

const forecast = (page: Page) => page.getByRole("region", { name: "Forecast" });
const figure = (page: Page) => forecast(page).locator(".ds-figure");
const row = (page: Page, name: string) => forecast(page).locator("dl > div").filter({ hasText: name });
const theme = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const lineRow = (page: Page, name: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) });
const offer = (page: Page, who: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: who, exact: true }) });

/** Ceremony then dinner, the dinner at the barn. */
function addProgramme(supabase: FakeSupabase): void {
  Object.assign(supabase.tables.guest_page_moments[0], { title: { en: "The ceremony", fr: "La cérémonie" }, place: { en: "Garden" } });
  supabase.tables.guest_page_moments.push({
    ...supabase.tables.guest_page_moments[0], id: "moment-dinner", starts_at: "20:00:00", title: { en: "Dinner party", fr: "Le dîner" }, place: { en: "Barn" },
  }, {
    ...supabase.tables.guest_page_moments[0], id: "moment-setup", starts_at: "09:00:00", title: { en: "Put the chairs out" }, visibility: "organisers", is_step: null,
  });
}
const setTheme = (supabase: FakeSupabase, name: string, planned_amount: number, complete = false) =>
  Object.assign(supabase.tables.budget_categories.find((c) => c.name === name)!, { planned_amount, complete });

test("starts from a target and an envelope, before any line", async ({ page, supabase }) => {
  budgetRpcs(supabase);
  await page.goto("/plan/budget");
  await page.getByRole("button", { name: "Set a target budget" }).click();
  const target = page.getByRole("dialog", { name: "Target budget" });
  await target.getByLabel("Amount (€)").fill("lots");
  await target.getByRole("button", { name: "Save" }).click();
  await expect(target.getByRole("alert")).toContainText("This is not a price");
  await target.getByLabel("Amount (€)").fill("10 000");
  await target.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Target budget")).toContainText("€10,000");
  await expect(row(page, "Not planned for yet")).toContainText("€10,000");
  // No forecast yet: no margin to boast of.
  await expect(forecast(page)).toContainText("It will show with your first price.");
  await expect(row(page, "Left under the target")).toHaveCount(0);

  // No theme yet: straight to the first one.
  await page.getByRole("button", { name: "Add a theme" }).click();
  const form = page.getByRole("dialog", { name: "New theme" });
  await form.getByRole("button", { name: "Decor and flowers" }).click();
  await form.getByLabel("Envelope (€, optional)").fill("3000");
  await form.getByRole("button", { name: "Add the theme" }).click();
  await page.getByLabel("Group by").selectOption("Theme");
  await expect(theme(page, "Decor and flowers")).toContainText("€0 of €3,000, €3,000 left");
  await expect(theme(page, "Decor and flowers")).toContainText("No line yet: the envelope counts in the forecast.");
  await expect(figure(page)).toHaveText("€3,000");
  await expect(row(page, "Left under the target")).toContainText("€7,000");
  await expect(row(page, "Not planned for yet")).toContainText("€7,000");
  await expect.poll(() => supabase.tables.budget_targets).toMatchObject([{ wedding_id: "wedding-1", amount: 10000 }]);
  await expect.poll(() => supabase.tables.budget_categories).toMatchObject([{ name: "Decor and flowers", planned_amount: 3000, complete: false }]);

  await page.getByRole("button", { name: "Change the target budget" }).click();
  await target.getByLabel("Amount (€)").fill("2500");
  await target.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Over the target")).toContainText("€500");
  await expect(row(page, "Planned beyond the target")).toContainText("€500");
  await page.getByRole("button", { name: "Change the target budget" }).click();
  await target.getByLabel("Amount (€)").fill("");
  await target.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Set a target budget" })).toBeVisible();
  await expect.poll(() => supabase.tables.budget_targets).toMatchObject([{ amount: null }]);
});

test("a planned amount stands for a line, then is what its offers are compared with", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Edit the line" });
  await sheet.getByLabel("Planned amount for the line (€, optional)").fill("400");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Planned: €400")).toBeVisible();
  await expect.poll(() => supabase.tables.budget_lines[2].planned_amount).toBe(400);

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(lineRow(page, "Cake")).toContainText("Planned: €400");
  // Chairs 190 or 235, tables 150, cake 400.
  await expect(figure(page)).toHaveText("€740 – €785");
  await expect(row(page, "Still to settle")).toContainText("3 lines€740 – €785");
  await expect(forecast(page)).not.toContainText("not counted");

  await lineRow(page, "Cake").click();
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const quote = page.getByRole("dialog", { name: "New vendor or offer" });
  await quote.getByRole("textbox", { name: "Vendor" }).fill("Fern & Co");
  await quote.getByLabel("Price, tax included (€)").fill("440");
  await quote.getByRole("button", { name: "Add", exact: true }).click();
  await expect(offer(page, "Fern & Co")).toContainText("€40 over what you planned");
  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(figure(page)).toHaveText("€780 – €825");
});

test("lines replace the envelope, go over it, and end it once everything is in", async ({ page, supabase }) => {
  seedBudget(supabase);
  setTheme(supabase, "Ceremony", 210);
  setTheme(supabase, "Dinner", 500);
  await page.goto("/plan/budget");
  // Chairs 190 or 235 of 210; tables 150 of 500.
  await expect(theme(page, "Ceremony")).toContainText("€190 – €235 of €210, may go over by €25");
  await expect(theme(page, "Dinner")).toContainText("€150 of €500, €350 left");
  await expect(figure(page)).toHaveText("€710 – €735");
  await expect(forecast(page)).toContainText("left in your envelopes, not detailed yet.");

  await page.getByRole("button", { name: "Edit the theme Dinner" }).click();
  const form = page.getByRole("dialog", { name: "Edit the theme" });
  await form.getByRole("checkbox", { name: /Everything is in/ }).check();
  await form.getByLabel("Name").fill("ceremony");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText("You already have this theme.");
  await form.getByLabel("Name").fill("Tables and hire");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(theme(page, "Tables and hire")).toContainText("€150 of €500, €350 not used");
  await expect(theme(page, "Tables and hire")).toContainText("Tables");
  await expect(figure(page)).toHaveText("€360 – €385");
  await expect.poll(() => supabase.tables.budget_lines[1].category).toBe("Tables and hire");

  // Only offers count in this view; the envelopes stay with the themes.
  await page.getByLabel("Group by").selectOption("Type of service");
  await expect(page.getByText("of €500")).toHaveCount(0);
  await page.getByLabel("Group by").selectOption("Theme");
  await page.getByRole("button", { name: "Edit the theme Tables and hire" }).click();
  await form.getByRole("button", { name: "Delete this theme" }).click();
  await expect(form.getByRole("alert")).toContainText("Its 1 line will stay.");
  await form.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(theme(page, "Tables and hire")).toHaveCount(0);
  await expect(theme(page, "To sort")).toContainText("Tables");
  await expect.poll(() => supabase.tables.budget_lines[1].category).toBeNull();
});

test("manages the themes from one place: adds, renames, and deletes one into another", async ({ page, supabase }) => {
  seedBudget(supabase);
  setTheme(supabase, "Ceremony", 210);
  await page.goto("/plan/budget");
  // Within reach whatever the lines are grouped by.
  await page.getByLabel("Group by").selectOption("Stage");
  await page.getByRole("button", { name: "Manage themes" }).click();
  const all = page.getByRole("dialog", { name: "Manage themes" });
  await expect(all.getByRole("button", { name: /^Ceremony/ })).toContainText("1 line, envelope €210");
  await all.getByRole("button", { name: "Add a theme" }).click();
  const fresh = page.getByRole("dialog", { name: "New theme" });
  await fresh.getByRole("button", { name: "Equipment hire" }).click();
  await fresh.getByRole("button", { name: "Add the theme" }).click();
  await expect(all.getByRole("button", { name: /^Equipment hire/ })).toContainText("0 lines, no envelope");

  await all.getByRole("button", { name: /^Dinner/ }).click();
  const form = page.getByRole("dialog", { name: "Edit the theme" });
  await form.getByLabel("Name").fill("Reception");
  await form.getByRole("button", { name: "Save" }).click();
  await all.getByRole("button", { name: /^Ceremony/ }).click();
  await form.getByRole("button", { name: "Delete this theme" }).click();
  await expect(form.getByRole("alert")).toContainText("Its envelope of €210 goes with it.");
  await form.getByLabel("Move its lines to").selectOption("Equipment hire");
  await form.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(all.getByRole("button", { name: /^Ceremony/ })).toHaveCount(0);
  await expect(all.getByRole("button", { name: /^Equipment hire/ })).toContainText("1 line");
  await expect.poll(() => supabase.tables.budget_lines.map((l) => l.category)).toEqual(["Equipment hire", "Reception", null]);
  await expect.poll(() => supabase.tables.budget_categories.map((c) => c.name).sort()).toEqual(["Equipment hire", "Reception"]);
  await all.getByRole("button", { name: "Close" }).click();
  await expect(all).toBeHidden();
});

test("a package over two themes counts once, against both envelopes together", async ({ page, supabase }) => {
  seedBudget(supabase);
  setTheme(supabase, "Ceremony", 200);
  setTheme(supabase, "Dinner", 500);
  addQuote(supabase, "q-set", ["line-chairs", "line-tables"], "fern", 600, { chosen_at: "2026-12-01T10:00:08Z" });
  await page.goto("/plan/budget");
  for (const [name, other] of [["Ceremony", "Dinner"], ["Dinner", "Ceremony"]]) {
    await expect(theme(page, name)).toContainText("€600 of €700, €100 left");
    await expect(theme(page, name)).toContainText(`Envelope counted together with ${other}.`);
    await expect(theme(page, name)).toContainText(`The package from Fern & Co (€600) also covers ${other}: its price is counted once, whole.`);
  }
  await expect(figure(page)).toHaveText("€700");
});

test("weighs making it against a vendor, then follows how far it is", async ({ page, supabase }) => {
  seedBudget(supabase);
  supabase.tables.budget_lines[2].planned_amount = 100;
  await page.goto("/plan/budget/line-cake");
  await page.getByRole("button", { name: "Make it ourselves" }).click();
  const sheet = page.getByRole("dialog", { name: "Make it ourselves" });
  // No vendor, no delivery to fill in.
  await expect(sheet.getByLabel("Vendor")).toHaveCount(0);
  await expect(sheet.getByLabel(/Delivery/)).toHaveCount(0);
  await sheet.getByLabel("Who makes it (optional)").fill("Robin");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  const home = offer(page, "Home-made by Robin");
  // Not known yet is not zero: it cannot be chosen.
  await expect(home).toContainText("Materials to estimate");
  await expect(home.getByRole("button", { name: /^Choose/ })).toHaveCount(0);
  await home.getByRole("button", { name: "Edit the offer from Home-made by Robin" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the home-made offer" });
  await edit.getByLabel("Cost of materials (€)").fill("0");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(home).toContainText("€0");
  await expect(home).toContainText("€100 under what you planned");
  await expect(home).toContainText("your time is not counted");
  await expect(home.getByRole("link")).toHaveCount(0);

  await page.getByRole("button", { name: "Choose Home-made by Robin" }).click();
  const made = page.getByRole("region", { name: "Home-made by Robin" });
  await expect(made).toContainText("Nothing to buy. No vendor or quote needed.");
  await expect(page.getByRole("button", { name: "Mark the quote as signed" })).toHaveCount(0);
  await made.getByRole("button", { name: "In progress" }).click();
  await expect(made.getByRole("button", { name: "In progress" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => supabase.tables.budget_quotes.find((q) => q.home_made)).toMatchObject({
    supplier_id: null, made_by: "Robin", unit_price: 0, progress: "doing", signed_at: null,
  });

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(lineRow(page, "Cake")).toContainText("Home-made by Robin, in progress");
  await expect(row(page, "Home-made")).toContainText("1 line€0");
  await expect(row(page, "Chosen, to sign")).toHaveCount(0);
  await expect(forecast(page)).not.toContainText("without a price");
  await page.getByRole("button", { name: "Chosen 1" }).click();
  await expect(lineRow(page, "Cake")).toBeVisible();
  await page.goto("/vendors");
  await expect(page.getByRole("button", { name: /^Lilac Hire/ }).first()).toBeVisible();
  await expect(page.getByText("Home-made")).toHaveCount(0);
});

test("sorts several lines at once, by theme and moment, and shows a shared one under each", async ({ page, supabase }) => {
  seedBudget(supabase);
  addProgramme(supabase);
  await page.goto("/plan/budget");
  await page.getByRole("button", { name: "Sort several lines" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort several lines" });
  await sheet.getByRole("button", { name: "Sort", exact: true }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Tick at least one line.");
  await sheet.getByRole("checkbox", { name: /^Chairs/ }).check();
  await sheet.getByRole("checkbox", { name: /^Tables/ }).check();
  await sheet.getByRole("button", { name: "Sort 2 lines" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Choose a theme or a moment.");
  await sheet.getByLabel("Put under the theme").selectOption("New theme…");
  await sheet.getByRole("textbox", { name: "Name of the new theme" }).fill("Hire and furniture");
  // The big steps only, not every small action of the organisers.
  await expect(sheet.getByRole("button", { name: "Put the chairs out" })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Dinner party" }).click();
  await sheet.getByRole("button", { name: "Sort 2 lines" }).click();
  await expect(theme(page, "Hire and furniture").getByRole("link")).toHaveCount(2);
  await expect.poll(() => supabase.tables.budget_lines.map((l) => l.category)).toEqual(["Hire and furniture", "Hire and furniture", null]);
  await expect.poll(() => supabase.tables.budget_line_moments?.map((m) => `${m.line_id} ${m.moment_id}`)).toEqual(["line-chairs moment-dinner", "line-tables moment-dinner"]);

  // The chairs move from the ceremony to the dinner.
  await lineRow(page, "Chairs").click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit the line" });
  await edit.getByRole("group", { name: "Moments (optional)" }).getByRole("button", { name: "The ceremony" }).click();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The ceremony (Garden), Dinner party (Barn)")).toBeVisible();
  await page.getByRole("link", { name: "Back to the budget" }).click();
  await page.getByLabel("Group by").selectOption("Moment");
  await expect(theme(page, "The ceremony")).toContainText("Garden");
  await expect(theme(page, "The ceremony")).toContainText("shared with: Dinner party");
  await expect(theme(page, "Dinner party").getByRole("link")).toHaveCount(2);
  await expect(theme(page, "Dinner party")).toContainText("1 shared, not added here, 1 to choose");
  await expect(theme(page, "No moment")).toContainText("Cake");
  // Shown twice, counted once.
  await expect(figure(page)).toHaveText("€340 – €385");

  await theme(page, "The ceremony").getByRole("link", { name: /^Chairs/ }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await edit.getByRole("group", { name: "Moments (optional)" }).getByRole("button", { name: "Dinner party" }).click();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => supabase.tables.budget_line_moments.map((m) => `${m.line_id} ${m.moment_id}`).sort()).toEqual(["line-chairs moment-ceremony", "line-tables moment-dinner"]);
});

test("reads in French, without an accessibility fault", async ({ page, supabase }) => {
  seedBudget(supabase);
  addProgramme(supabase);
  setTheme(supabase, "Ceremony", 100);
  setTheme(supabase, "Dinner", 500);
  supabase.tables.budget_targets = [{ wedding_id: "wedding-1", amount: 1000 }];
  addQuote(supabase, "q-home", ["line-cake"], "", 25, { supplier_id: null, home_made: true, made_by: "Robin", chosen_at: "2026-12-01T10:00:08Z" });
  await page.context().addCookies([{ name: "union.locale", value: "fr", url: "http://127.0.0.1" }]);
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
  };
  await page.goto("/plan/budget");
  await expect(page.getByText("Budget cible", { exact: true })).toBeVisible();
  await expect(theme(page, "Ceremony")).toContainText("dépassée de");
  await check("list");
  await page.getByLabel("Grouper par").selectOption("Moment");
  await expect(theme(page, "Sans moment")).toBeVisible();
  await page.getByLabel("Grouper par").selectOption("Thème");
  for (const [button, title] of [["Ranger plusieurs postes", "Ranger plusieurs postes"], ["Gérer les thèmes", "Gérer les thèmes"], ["Modifier le budget cible", "Budget cible"], ["Modifier le thème Dinner", "Modifier le thème"]]) {
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("dialog", { name: title })).toBeVisible();
    await check(title);
    await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).click();
  }
  await page.goto("/plan/budget/line-cake");
  await expect(page.getByRole("region", { name: "Fait maison par Robin" })).toContainText("de fournitures. Pas besoin de prestataire ni de devis.");
  await check("home-made");
});
