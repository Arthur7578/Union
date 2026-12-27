import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addQuote, budgetRpcs, seedBudget } from "./support/budget";
import type { FakeSupabase } from "./support/fakeSupabase";
import { expect, test } from "./support/organiser";

// The budget: lines, the vendors and their offers, packages, the choice, the
// signature, the forecast. Only signed offers are committed, and a vendor's
// delivery counts once. Runs on a phone and desktop, on the in-memory database
// (constraints: pgTAP).

const part = (page: Page, name: string) => page.getByRole("region", { name: "Forecast" }).locator("dl > div").filter({ hasText: name });
const committed = (page: Page) => part(page, "Committed");
const forecast = (page: Page) => page.getByRole("region", { name: "Forecast" });
const lineRow = (page: Page, name: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) });
const offer = (page: Page, supplier: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: supplier, exact: true }) });
const stored = (supabase: FakeSupabase, id: string) => supabase.tables.budget_quotes.find((q) => q.id === id)!;
const chosen = (supabase: FakeSupabase) => supabase.tables.budget_quotes.filter((q) => q.chosen_at).map((q) => q.id);

test("starts from a suggestion, notes a vendor before their quote, then the price", async ({ page, supabase }) => {
  budgetRpcs(supabase);
  await page.goto("/plan/budget");
  await expect(page.getByRole("heading", { name: "Where do you start?" })).toBeVisible();
  await page.getByRole("button", { name: "Flowers" }).click();

  await expect(page.getByRole("heading", { name: "Flowers", level: 1 })).toBeVisible();
  // One service: nothing to count.
  await expect(page.getByRole("group", { name: "Quantity" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const sheet = page.getByRole("dialog", { name: "New vendor or offer" });
  await expect(sheet.getByRole("group", { name: "What the price is for" })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Say which vendor it is.");
  await sheet.getByLabel("Vendor", { exact: true }).fill("Moss Studio");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(offer(page, "Moss Studio")).toContainText("Quote to ask for");
  await expect(offer(page, "Moss Studio").getByRole("button", { name: /^Choose/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Edit the offer from Moss Studio" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the offer" });
  await edit.getByLabel("Price, tax included (€)").fill("twelve");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit.getByRole("alert")).toContainText("This is not a price");
  await edit.getByLabel("Price, tax included (€)").fill("1,250.50");
  await edit.getByLabel("Included", { exact: true }).fill("Bridal bouquet\n\n Six table pieces ");
  await edit.getByLabel("Options, not in the price").fill("Arch, €200");
  await edit.getByLabel("Delivery by this vendor (€)").fill("0");
  await edit.getByRole("button", { name: "Save" }).click();

  await expect(offer(page, "Moss Studio")).toContainText("€1,250.50");
  await expect(offer(page, "Moss Studio")).toContainText("Delivery included");
  await page.getByText("Included (2)").click();
  await expect(page.getByText("Six table pieces")).toBeVisible();
  await expect.poll(() => supabase.tables.budget_quotes).toMatchObject([
    { unit_price: 1250.5, is_flat: true, included: ["Bridal bouquet", "Six table pieces"], options: ["Arch, €200"] },
  ]);
  expect(supabase.tables.budget_suppliers).toMatchObject([{ name: "Moss Studio", delivery_fee: 0 }]);
  expect(supabase.tables.budget_lines).toMatchObject([{ name: "Flowers", service: "flowers", quantity: 1, wedding_id: "wedding-1" }]);
});

test("keeps suggesting the lines still missing, on the list and in the form", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget");
  const also = page.getByRole("region", { name: "Also to plan" });
  await expect(also.getByRole("button", { name: "Venue" })).toBeVisible();
  await expect(also.getByRole("button", { name: "Cake" })).toHaveCount(0);

  await page.getByRole("button", { name: "Add a line" }).click();
  const sheet = page.getByRole("dialog", { name: "New line" });
  await sheet.getByRole("group", { name: "Suggestions" }).getByRole("button", { name: "Catering" }).click();
  await expect(sheet.getByLabel("Name")).toHaveValue("Catering");
  await expect(sheet.getByLabel("Type of service")).toHaveValue("catering");
  await sheet.getByLabel("Name").fill("Dinner for all");
  await sheet.getByRole("button", { name: "Add the line" }).click();
  await expect(page.getByRole("heading", { name: "Dinner for all", level: 1 })).toBeVisible();
  await expect.poll(() => supabase.tables.budget_lines[3]).toMatchObject({ name: "Dinner for all", service: "catering" });
  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(lineRow(page, "Dinner for all")).toBeVisible();
  await expect(also.getByRole("button", { name: "Catering" })).toHaveCount(0);
});

test("lists the lines with their stage, filters them, and groups them as asked", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  await page.goto("/plan/budget");

  await expect(committed(page)).toContainText("€325");
  await expect(forecast(page)).toContainText("Committed: €90 of it is delivery.");
  await expect(lineRow(page, "Chairs")).toContainText("Quantity 100, Lilac Hire");
  await expect(lineRow(page, "Chairs")).toContainText("€235");
  await expect(lineRow(page, "Chairs")).toContainText("Committed");
  await expect(lineRow(page, "Tables")).toContainText("from €150");
  await expect(lineRow(page, "Tables")).toContainText("To choose");
  await expect(lineRow(page, "Cake")).toContainText("To price");
  // By theme once the couple has some.
  const by = page.getByLabel("Group by");
  await expect(by).toHaveValue("category");
  await by.selectOption("Type of service");
  await expect(page.getByRole("region", { name: "Hire", exact: true })).toContainText("€235 committed, 1 to choose");

  await by.selectOption("Theme");
  await expect(page.getByRole("region", { name: "Ceremony" }).getByRole("link")).toHaveCount(1);
  await by.selectOption("Vendor");
  await expect(page.getByRole("region", { name: "Lilac Hire" }).getByRole("link")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Not chosen yet" }).getByRole("link")).toHaveCount(2);
  // Remembered when the couple comes back.
  await page.reload();
  await expect(by).toHaveValue("supplier");
  await by.selectOption("Stage");
  await expect(page.getByRole("region", { name: "To price" })).toContainText("Cake");

  await page.getByRole("button", { name: "To choose 2" }).click();
  await expect(lineRow(page, "Chairs")).toHaveCount(0);
  await expect(lineRow(page, "Tables")).toBeVisible();
  await page.getByRole("button", { name: "Chosen 0" }).click();
  await expect(page.getByText("No line at this stage.")).toBeVisible();
});

test("forecasts one offer per line, never rivals added up", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget");
  // Chairs 190 or 235, tables 150; the cake has no price.
  await expect(committed(page)).toContainText("€0");
  await expect(forecast(page)).toContainText("€340 – €385");
  // The parts add up to the forecast.
  await expect(part(page, "Still to settle")).toContainText("2 lines€340 – €385");
  await expect(part(page, "Chosen")).toHaveCount(0);
  await expect(forecast(page)).toContainText("1 line without a price: not counted.");
  await lineRow(page, "Chairs").click();
  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  await page.getByRole("link", { name: "Back to the budget" }).click();
  // 235 + 90 delivery + 150.
  await expect(forecast(page).locator(".ds-figure")).toHaveText("€475");
  await expect(part(page, "Chosen, to sign")).toContainText("1 line€325");
  await expect(part(page, "Still to settle")).toContainText("1 line€150");
});

test("choosing an offer plans it; signing it commits it, delivery once", async ({ page, supabase }) => {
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
  await expect(offer(page, "Lilac Hire")).toContainText("One price for all 12");
  await expect(offer(page, "Fern & Co").getByRole("button", { name: /^Choose/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(committed(page)).toContainText("€0");
  await expect(part(page, "Chosen, to sign")).toContainText("2 lines€475");

  await lineRow(page, "Tables").click();
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  await expect(page.getByRole("status")).toContainText("Lilac Hire: quote signed");
  await expect(page.getByRole("region", { name: "Lilac Hire: 2 lines" })).toContainText("Counted as committed.");
  await expect.poll(() => supabase.tables.budget_quotes.filter((q) => q.signed_at).map((q) => q.id)).toEqual(["q-chairs-lilac", "q-tables-lilac"]);

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(committed(page)).toContainText("€475");
  await expect(part(page, "Chosen, to sign")).toHaveCount(0);
  // All that has a price is signed: committed and forecast meet.
  await expect(forecast(page).locator(".ds-figure")).toHaveText("€475");
});

test("undoes a choice and a signature", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");
  await page.getByRole("button", { name: "Choose Fern & Co" }).click();
  await expect(page.getByRole("region", { name: "Fern & Co: 1 line" })).toContainText("€190 + delivery, amount still to ask.");
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("region", { name: /1 line$/ })).toHaveCount(0);
  await expect.poll(() => supabase.rpcCalls).toContain("choose_budget_quote");
  await expect.poll(() => chosen(supabase)).toEqual([]);

  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  // Signed: the quantity and the choice hold until the signature is taken back.
  await expect(page.getByRole("group", { name: "Quantity" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Choose/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Take the signature back" }).click();
  await expect(page.getByRole("group", { name: "Quantity" })).toBeVisible();
  await expect.poll(() => stored(supabase, "q-chairs-lilac").signed_at).toBeNull();
  expect(chosen(supabase)).toEqual(["q-chairs-lilac"]);
});

test("a package has one price for its lines, and is taken whole", async ({ page, supabase }) => {
  seedBudget(supabase);
  stored(supabase, "q-tables-lilac").chosen_at = "2026-12-01T10:00:08Z";
  await page.goto("/plan/budget/line-chairs");
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const sheet = page.getByRole("dialog", { name: "New vendor or offer" });
  // The same vendor can make another offer.
  await sheet.getByRole("textbox", { name: "Vendor" }).fill("lilac hire");
  await expect(sheet.getByRole("group", { name: "What the price is for" })).toBeVisible();
  await sheet.getByText("Does this price cover other lines?").click();
  await sheet.getByRole("checkbox", { name: /^Tables/ }).check();
  await expect(sheet.getByText("Lines covered: 2")).toBeVisible();
  await expect(sheet.getByRole("group", { name: "What the price is for" })).toHaveCount(0);
  await sheet.getByLabel("Price of the package, tax included (€)").fill("360");
  await sheet.getByText("What the quote says").click();
  await sheet.getByLabel("Name of the offer (optional)").fill("Full set");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();

  const full = offer(page, "Lilac Hire, Full set");
  await expect(full).toContainText("€360");
  await expect(full).toContainText("Package: Chairs, Tables");
  await expect(full).toContainText("Takes the place of: Lilac Hire (Tables)");
  await page.getByRole("button", { name: "Choose Lilac Hire, Full set" }).click();
  await expect(page.getByRole("region", { name: "Lilac Hire: 2 lines" })).toContainText("€360 + €90 delivery = €450.");
  await expect.poll(() => supabase.tables.budget_quotes.filter((q) => q.chosen_at).map((q) => q.name)).toEqual(["Full set"]);

  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(part(page, "Chosen, to sign")).toContainText("2 lines€450");
  for (const name of ["Chairs", "Tables"]) await expect(lineRow(page, name)).toContainText("Lilac Hire, package of 2 lines at €360");
  await page.getByLabel("Group by").selectOption("Type of service");
  await expect(page.getByRole("region", { name: "Hire", exact: true })).toContainText("2 in a package");

  // Undone from there, the first choice would come back; signed, it blocks others.
  await lineRow(page, "Tables").click();
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  await expect(page.getByRole("button", { name: /^Choose/ })).toHaveCount(0);
});

test("says which signed quote stands in the way of a package", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  addQuote(supabase, "q-set", ["line-chairs", "line-tables"], "fern", 300);
  await page.goto("/plan/budget/line-tables");
  await expect(page.getByText("Shares a line with a signed quote: Lilac Hire (Chairs)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose Fern & Co" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Choose Lilac Hire" })).toBeVisible();
});

test("changes the quantity, edits and deletes a line", async ({ page, supabase }) => {
  seedBudget(supabase);
  addQuote(supabase, "q-set", ["line-chairs", "line-tables"], "fern", 300);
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
  await sheet.getByLabel("Name", { exact: true }).fill("Ceremony chairs");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Ceremony chairs" })).toBeVisible();
  await expect.poll(() => supabase.tables.budget_lines[0]).toMatchObject({ name: "Ceremony chairs", quantity: 80, category: "Ceremony", service: "rental" });

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("button", { name: "Delete this line" }).click();
  await expect(sheet.getByRole("alert")).toContainText("Delete “Ceremony chairs” and its 2 offers?");
  await sheet.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/budget$/);
  await expect(lineRow(page, "Tables")).toBeVisible();
  await expect(lineRow(page, "Ceremony chairs")).toHaveCount(0);
  await expect.poll(() => supabase.tables.budget_quotes.map((q) => q.id)).toEqual(["q-tables-lilac", "q-tables-fern", "q-set"]);
});

test("edits an offer, priced each or as a whole, and deletes it", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-tables");
  await page.getByRole("button", { name: "Edit the offer from Fern & Co" }).click();
  const edit = page.getByRole("dialog", { name: "Edit the offer" });
  await edit.getByRole("button", { name: "One piece" }).click();
  await edit.getByLabel("Price for one, tax included (€)").fill("9");
  await edit.getByLabel("Delivery by this vendor (€)").fill("35");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(offer(page, "Fern & Co")).toContainText("€108");
  await expect(offer(page, "Fern & Co")).toContainText("12 × €9");
  await expect(offer(page, "Fern & Co")).toContainText("+ €35 delivery, only once");
  await expect.poll(() => supabase.tables.budget_suppliers.find((s) => s.id === "fern")?.delivery_fee).toBe(35);

  await page.getByRole("button", { name: "Choose Fern & Co" }).click();
  await page.getByRole("button", { name: "Edit the offer from Fern & Co" }).click();
  await edit.getByRole("button", { name: "Delete this offer" }).click();
  await expect(offer(page, "Fern & Co")).toHaveCount(0);
  await expect(page.getByText("To choose")).toBeVisible();
  await expect.poll(() => stored(supabase, "q-tables-fern")).toBeUndefined();
});

test("adds a vendor with no quote, under each thing they do, then their offer", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/vendors");
  await page.getByRole("button", { name: "Add a vendor" }).click();
  const form = page.getByRole("dialog", { name: "New vendor" });
  await form.getByLabel("Vendor", { exact: true }).fill("fern & co");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(form.getByRole("alert")).toHaveText("This vendor is already in your list.");
  await form.getByLabel("Vendor", { exact: true }).fill("Oak Barn");
  await form.getByRole("button", { name: "Venue" }).click();
  await form.getByRole("button", { name: "Catering" }).click();
  await form.getByRole("button", { name: "Add", exact: true }).click();

  // Their own page opens.
  await expect(page.getByRole("heading", { name: "Oak Barn", level: 1 })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Venue, Catering");
  await expect(page.getByRole("main")).toContainText("Quote to ask for");
  await expect.poll(() => supabase.tables.budget_suppliers[2]).toMatchObject({ name: "Oak Barn", services: ["venue", "catering"], delivery_fee: null });
  await page.getByRole("button", { name: "Add an offer" }).click();
  const offerForm = page.getByRole("dialog", { name: "New vendor or offer" });
  await offerForm.getByRole("button", { name: "Add", exact: true }).click();
  await expect(offerForm.getByRole("alert")).toHaveText("Tick at least one line.");
  await offerForm.getByRole("checkbox", { name: /^Cake/ }).check();
  await offerForm.getByLabel("Price, tax included (€)").fill("400");
  await offerForm.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("region", { name: "1 offer" })).toContainText("€400");
  await page.getByRole("link", { name: "Back to the vendors" }).click();

  // The type of the line joins the vendor's own.
  for (const [group, also] of [["Venue", "Also: Catering, Cake"], ["Catering", "Also: Venue, Cake"], ["Cake", "Also: Venue, Catering"]]) {
    await expect(page.getByRole("region", { name: group, exact: true }).getByRole("link", { name: /^Oak Barn/ })).toContainText(also);
  }
});

test("shows a vendor's offers and one delivery, edits them, signs, and deletes them", async ({ page, supabase }) => {
  seedBudget(supabase);
  stored(supabase, "q-chairs-fern").chosen_at = "2026-12-01T10:00:08Z";
  await page.goto("/vendors");
  const fern = page.getByRole("link", { name: /^Fern & Co/ });
  await expect(fern).toContainText("€190 + delivery");
  await fern.click();
  await page.getByRole("button", { name: "Edit the vendor" }).click();
  const form = page.getByRole("dialog", { name: "Edit the vendor" });
  await form.getByLabel("Delivery by this vendor (€)").fill("60");
  await form.getByRole("button", { name: "Save" }).click();
  const deal = page.getByRole("region", { name: "Fern & Co: 1 line" });
  await expect(deal).toContainText("€190 + €60 delivery = €250");
  await deal.getByRole("button", { name: "Mark the quote as signed" }).click();
  await expect(deal).toContainText("Counted as committed.");
  await expect.poll(() => stored(supabase, "q-chairs-fern").signed_at).toBeTruthy();
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(deal).toContainText("Planned, not committed yet.");

  await page.getByRole("button", { name: "Edit the vendor" }).click();
  await form.getByRole("button", { name: "Delete this vendor" }).click();
  await expect(form.getByRole("alert")).toContainText("Delete Fern & Co, with 2 offers?");
  await form.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/vendors$/);
  await expect(page.getByRole("link", { name: /^Lilac Hire/ }).first()).toBeVisible();
  await expect(fern).toHaveCount(0);
  await expect.poll(() => supabase.tables.budget_quotes.length).toBe(2);
});

test("opens the sample conversation from an offer and from the vendor, and says nothing was sent", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  await page.goto("/plan/budget/line-chairs");
  // Signed or not, an offer leads to its conversation.
  await expect(page.getByRole("link", { name: "Conversation with Lilac Hire" })).toBeVisible();
  await page.getByRole("link", { name: "Conversation with Fern & Co" }).click();
  await expect(page.getByRole("note")).toContainText("A sample conversation, with a made-up florist. Union has not sent Fern & Co anything.");
  await expect(page.getByText("Chairs · €190")).toBeVisible();
  await expect(page.getByText("Rosa · The Wild Stem").first()).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "Chairs", level: 1 })).toBeVisible();

  await page.goto("/vendors/lilac");
  await expect(page.getByRole("link", { name: "Conversation with Lilac Hire, Chairs" })).toHaveAttribute("href", "/vendors/lilac/conversation?offer=q-chairs-lilac");
  await page.getByRole("link", { name: /^Conversation *Sample/ }).click();
  await expect(page).toHaveURL(/\/vendors\/lilac\/conversation$/);
  await expect(page.getByRole("note")).toContainText("Union has not sent Lilac Hire anything.");
});

test("keeps the old addresses working: the sample florist, an offer's conversation, the old form", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/vendors/the-wild-stem");
  await expect(page).toHaveURL(/\/vendors\/the-wild-stem\/conversation$/);
  await expect(page.getByText("Union is negotiating")).toBeVisible();
  await page.goto("/vendors/lilac?offer=q-chairs-lilac");
  await expect(page).toHaveURL(/\/vendors\/lilac\/conversation\?offer=q-chairs-lilac$/);
  await expect(page.getByText("Chairs · €235")).toBeVisible();
  await page.goto("/vendors/new");
  await expect(page).toHaveURL(/\/vendors$/);
  await page.goto("/vendors/nobody");
  await expect(page.getByText("This vendor is no longer in your list.")).toBeVisible();
});

test("keeps a change that could not be saved, across pages, until it is", async ({ page, context, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/line-chairs");
  await expect(offer(page, "Lilac Hire")).toBeVisible();
  let offline = true;
  await context.route("**/rest/v1/rpc/choose_budget_quote", (route) => (offline ? route.abort() : route.fallback()));
  await page.getByRole("button", { name: "Choose Lilac Hire" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Not saved yet." });
  await expect(alert).toBeVisible();
  await page.getByRole("link", { name: "Back to the budget" }).click();
  await expect(lineRow(page, "Chairs")).toContainText("Chosen");
  await expect(alert).toBeVisible();

  offline = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).toBeHidden();
  await expect.poll(() => chosen(supabase)).toEqual(["q-chairs-lilac"]);
});

test("says so when someone else changed the choice before the signature", async ({ page, context, supabase }) => {
  seedBudget(supabase);
  stored(supabase, "q-chairs-lilac").chosen_at = "2026-12-01T10:00:08Z";
  await page.goto("/plan/budget/line-chairs");
  await expect(page.getByRole("region", { name: "Lilac Hire: 1 line" })).toBeVisible();
  Object.assign(stored(supabase, "q-chairs-lilac"), { chosen_at: null });
  Object.assign(stored(supabase, "q-chairs-fern"), { chosen_at: "2026-12-01T10:00:09Z" });
  // The database's own answer: only a chosen offer can be signed.
  await context.route("**/rest/v1/budget_quotes*", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 400, headers: { "access-control-allow-origin": "*" }, json: { code: "23514", message: "budget_quotes_signed_is_chosen" } })
      : route.fallback(),
  );
  await page.getByRole("button", { name: "Mark the quote as signed" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Someone else changed the budget" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fern & Co: 1 line" })).toContainText("Planned, not committed yet.");
});

test("says when the line is gone", async ({ page, supabase }) => {
  seedBudget(supabase);
  await page.goto("/plan/budget/nowhere");
  await expect(page.getByText("This line is no longer in the budget.")).toBeVisible();
});

test("has no accessibility fault, sheets included", async ({ page, supabase }) => {
  seedBudget(supabase, { signed: true });
  addQuote(supabase, "q-set", ["line-tables", "line-cake"], "lilac", 300, { name: "Set", included: ["Linen"], chosen_at: "2026-12-01T10:00:08Z" });
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
  };
  for (const [path, sign] of [["/plan/budget", "Chairs"], ["/plan/budget/line-chairs", "Fern & Co"], ["/plan/budget/line-tables", "Fern & Co"], ["/vendors", "Fern & Co"]]) {
    await page.goto(path);
    await expect(page.getByText(sign).first()).toBeVisible();
    await check(path);
  }
  for (const [path, button] of [["/plan/budget", "Add a line"], ["/plan/budget/line-tables", "Add a vendor"], ["/plan/budget/line-tables", "Edit the offer from Lilac Hire, Set"], ["/vendors", "Add a vendor"]]) {
    await page.goto(path);
    await page.getByRole("button", { name: button }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await check(`${path} ${button}`);
  }
});
