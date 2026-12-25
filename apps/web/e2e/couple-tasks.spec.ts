import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { FakeSupabase } from "./support/fakeSupabase";
import { expect, test } from "./support/organiser";
import { day, task } from "./support/tasks";

// The couple's tasks: Plan › Coming up holds them all, Today the next ones.
// Runs on a phone and on desktop, on the in-memory database (constraints and
// access: supabase/tests/database/tasks.test.sql).

const field = (page: Page) => page.getByRole("textbox", { name: "New task or point to check" });
const months = (page: Page) => page.locator("main section h2");
const row = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });
const tick = (page: Page, title: string) => page.getByRole("checkbox", { name: `Mark “${title}” as done` });
const stored = (supabase: FakeSupabase, id: string) => supabase.tables.tasks.find((t) => t.id === id);
const filter = (page: Page, group: string, name: string | RegExp) => page.getByRole("group", { name: group }).getByRole("button", { name });

function seedTasks(supabase: FakeSupabase) {
  supabase.tables.tasks = [
    task("menu", "Choose the menu", { due_on: "2099-03-20", owner_name: "Maya", category: "Food" }),
    task("van", "Book the van", { due_on: "2099-03-05", owner_name: "Uncle Leo", status: "waiting", priority: "high" }),
    task("rings", "Order the rings", { due_on: "2020-01-10", owner_name: "Maya" }),
    task("plug", "Is there a plug near the stage?"),
    task("venue", "Visit the venue", { due_on: "2020-01-05", status: "done", owner_name: "Maya" }),
  ];
}

test("starts empty, then takes one task per line without leaving the field", async ({ page, supabase }) => {
  await page.goto("/plan");
  await expect(page.getByRole("heading", { name: "What is left to do?" })).toBeVisible();
  // Nothing invented: what Union will do is said, not shown as done.
  await expect(page.getByText(/this list holds only your own tasks/)).toBeVisible();
  await expect(page.getByText("Sample")).toHaveCount(0);

  await field(page).click();
  for (const title of ["Book the DJ", "Is there parking?", "Call the florist"]) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
    await expect(page.getByText(`Added: ${title}`)).toBeVisible();
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue("");
  }
  await expect(page.getByRole("list", { name: "No date" }).getByRole("listitem")).toHaveText([/Book the DJ/, /Is there parking\?/, /Call the florist/]);
  await expect.poll(() => supabase.tables.tasks).toMatchObject([
    { title: "Book the DJ", status: "todo", due_on: null, owner_name: null, wedding_id: "wedding-1" },
    { title: "Is there parking?" },
    { title: "Call the florist" },
  ]);
  // An empty line adds nothing.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("list", { name: "No date" }).getByRole("listitem")).toHaveCount(3);
});

test("keeps the date and the person for the next ones, and splits a pasted list", async ({ page, supabase }) => {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Set a date or a person" }).click();
  await page.getByLabel("Date").fill("2099-03-12");
  // The couple is offered; anyone else can be typed.
  await page.getByRole("group", { name: "Who does it: names in use" }).getByRole("button", { name: "Daniel" }).click();
  await field(page).fill("Rent the speakers");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(field(page)).toBeFocused();

  await field(page).evaluate((input) => {
    const data = new DataTransfer();
    data.setData("text", "- Buy candles\n\n2. Print the menus\n[ ] Test the lights\n");
    input.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(page.getByText("3 tasks added, one per line.")).toBeVisible();
  await expect(page.getByRole("list", { name: "March 2099" }).getByRole("listitem")).toHaveText([/Rent the speakers/, /Buy candles/, /Print the menus/, /Test the lights/]);
  await expect.poll(() => supabase.tables.tasks.map((t) => [t.due_on, t.owner_name])).toEqual(Array(4).fill(["2099-03-12", "Daniel"]));
});

test("groups by month then no date, late ones standing out, and filters by person and by done", async ({ page, supabase }) => {
  seedTasks(supabase);
  await page.goto("/plan");
  await expect(months(page)).toHaveText(["January 2020", "March 2099", "No date"]);
  await expect(page.getByText("4 to do · 1 late")).toBeVisible();
  await expect(row(page, "Order the rings").getByText("Late", { exact: true })).toBeVisible();
  await expect(page.getByText("Late", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("list", { name: "March 2099" }).getByRole("listitem")).toHaveText([
    /Book the van.*High priority · March 5 · Uncle Leo · Waiting/, /Choose the menu.*March 20 · Maya · Food/,
  ]);

  await filter(page, "Whose tasks", "Uncle Leo").click();
  await expect(months(page)).toHaveText(["March 2099"]);
  // A task added to someone's list is theirs.
  await field(page).fill("Return the van");
  await field(page).press("Enter");
  await expect(row(page, "Return the van")).toContainText("Uncle Leo");
  await filter(page, "Whose tasks", "No one yet").click();
  await expect(months(page)).toHaveText(["No date"]);

  await filter(page, "Whose tasks", "Everyone").click();
  await filter(page, "Which tasks", /^Done/).click();
  await expect(page.getByRole("main").getByRole("checkbox")).toHaveCount(1);
  await expect(tick(page, "Visit the venue")).toBeChecked();
  await expect(page.getByText("Late", { exact: true })).toHaveCount(0);
});

test("marks a task done in one tap, and gives it back as it was", async ({ page, supabase }) => {
  seedTasks(supabase);
  await page.goto("/plan");
  await tick(page, "Book the van").click();
  await expect(tick(page, "Book the van")).toHaveCount(0);
  await expect.poll(() => stored(supabase, "van")?.status).toBe("done");
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Book the van")).toContainText("Waiting");
  await expect.poll(() => stored(supabase, "van")?.status).toBe("waiting");

  // Later, from the done ones.
  await filter(page, "Which tasks", /^Done/).click();
  await tick(page, "Visit the venue").click();
  await expect(page.getByText("Nothing done here yet.")).toBeVisible();
  await expect.poll(() => stored(supabase, "venue")?.status).toBe("todo");
});

test("changes everything about a task, for a helper with no account, then deletes it and takes that back", async ({ page, supabase }) => {
  seedTasks(supabase);
  await page.goto("/plan");
  await page.getByRole("button", { name: /^Is there a plug/ }).click();
  const sheet = page.getByRole("dialog", { name: "The task" });
  await sheet.getByLabel("Task", { exact: true }).fill(" ");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Write what there is to do.");
  await sheet.getByLabel("Task", { exact: true }).fill("Find a plug near the stage");
  await sheet.getByRole("group", { name: "Where it stands" }).getByRole("button", { name: "In progress" }).click();
  await sheet.getByLabel("Date").fill("2099-03-01");
  // Typed in small letters: still the same person.
  await sheet.getByRole("textbox", { name: "Who does it" }).fill("uncle leo");
  await sheet.getByRole("group", { name: "Priority" }).getByRole("button", { name: "High" }).click();
  await sheet.getByRole("textbox", { name: "Category" }).fill("Sound");
  await sheet.getByLabel("Note").fill("Ask the venue");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
  await expect(row(page, "Find a plug")).toContainText("High priority · March 1 · Uncle Leo · In progress · Sound");
  await expect.poll(() => stored(supabase, "plug")).toMatchObject({
    title: "Find a plug near the stage", status: "doing", due_on: "2099-03-01", owner_name: "Uncle Leo", priority: "high", category: "Sound", note: "Ask the venue",
  });

  await page.getByRole("button", { name: /^Find a plug/ }).click();
  await sheet.getByRole("button", { name: "Delete this task" }).click();
  await expect(row(page, "Find a plug")).toHaveCount(0);
  await expect.poll(() => stored(supabase, "plug")).toBeUndefined();
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Find a plug")).toBeVisible();
  await expect.poll(() => stored(supabase, "plug")).toMatchObject({ note: "Ask the venue", owner_name: "Uncle Leo" });
});

test("keeps on screen what could not be saved, and saves it on retry", async ({ page, supabase }) => {
  let down = true;
  await page.route("**/rest/v1/tasks*", (route) =>
    down && route.request().method() === "POST" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"down"}' }) : route.fallback(),
  );
  await page.goto("/plan");
  await field(page).fill("Book the DJ");
  await field(page).press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Not saved yet." })).toBeVisible();
  await expect(row(page, "Book the DJ")).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Not saved yet.")).toHaveCount(0);
  await expect.poll(() => supabase.tables.tasks).toMatchObject([{ title: "Book the DJ" }]);
});

test("says when the tasks could not load, rather than showing none", async ({ page }) => {
  let down = true;
  await page.route("**/rest/v1/tasks*", (route) =>
    down ? route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"down"}' }) : route.fallback(),
  );
  await page.goto("/plan");
  await expect(page.getByText("Your tasks could not be loaded.")).toBeVisible();
  await expect(page.getByText("What is left to do?")).toHaveCount(0);
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "What is left to do?" })).toBeVisible();
});

test("shows the next tasks on Today, late first, and marks one done from there", async ({ page, supabase }) => {
  supabase.tables.tasks = [
    task("far", "Far away", { due_on: day(30) }),
    task("week", "This week", { due_on: day(7) }),
    task("now", "Right now", { due_on: day(0), owner_name: "Uncle Leo" }),
    task("late", "Overdue", { due_on: day(-3) }),
    task("urgent", "Urgent, no date", { priority: "high" }),
    task("someday", "Someday"),
  ];
  await page.goto("/today");
  const mine = page.getByRole("list", { name: "Your tasks" });
  await expect(mine.getByRole("listitem")).toHaveText([/Overdue.*Late/, /Right now.*Today · Uncle Leo/, /This week/, /Urgent, no date/]);
  await expect(page.getByText("1 task late")).toBeVisible();
  await tick(page, "Overdue").click();
  await expect(mine.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByText("No task late")).toBeVisible();
  await expect.poll(() => stored(supabase, "late")?.status).toBe("done");

  // The same list, on the other page.
  await page.getByRole("link", { name: "See all tasks (5)" }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(row(page, "Someday")).toBeVisible();
  await expect(tick(page, "Overdue")).toHaveCount(0);
});

test("Today says how things stand only when it knows, and explains itself until then", async ({ page, supabase }) => {
  await page.goto("/today");
  const start = page.getByRole("article").filter({ hasText: "What matters now will show here" });
  await expect(start).toContainText("it cannot say how things stand");
  await expect(start.getByRole("link", { name: "Add your tasks" })).toHaveAttribute("href", "/plan");
  // No task logged is not "on track".
  await expect(page.getByText(/On track|No task late/)).toHaveCount(0);

  // Undated tasks say nothing about being late either.
  supabase.tables.tasks = [task("someday", "Someday")];
  await page.reload();
  await expect(page.getByText("No task late or due in the next 7 days.")).toBeVisible();
  await expect(page.getByText("No task late", { exact: true })).toHaveCount(0);

  supabase.tables.tasks = [task("someday", "Someday", { status: "done" })];
  await page.reload();
  await expect(page.getByText("Everything you wrote down is done.")).toBeVisible();
});

test("switches a task to another person in one tap, suggests by first letters, and clears in one tap", async ({ page, supabase }) => {
  seedTasks(supabase);
  await page.goto("/plan");
  await page.getByRole("button", { name: /^Choose the menu/ }).click();
  const sheet = page.getByRole("dialog", { name: "The task" });
  const who = sheet.getByRole("textbox", { name: "Who does it" });
  const names = sheet.getByRole("group", { name: "Who does it: names in use" }).getByRole("button");
  await expect(who).toHaveValue("Maya");
  await expect(names).toHaveText(["Maya", "Daniel", "Uncle Leo"]);
  await names.filter({ hasText: "Uncle Leo" }).click();
  await expect(who).toHaveValue("Uncle Leo");
  await expect(names.filter({ hasText: "Uncle Leo" })).toHaveAttribute("aria-pressed", "true");

  await sheet.getByRole("button", { name: "Clear: Who does it" }).click();
  await expect(who).toHaveValue("");
  await expect(who).toBeFocused();
  await page.keyboard.type("le");
  await expect(names).toHaveText(["Uncle Leo"]);
  await who.fill("Aunt Rosa");
  await expect(names).toHaveCount(0);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Choose the menu")).toContainText("Aunt Rosa");
  await expect.poll(() => stored(supabase, "menu")?.owner_name).toBe("Aunt Rosa");
});

test("keeps one filled button on Coming up", async ({ page, supabase }) => {
  seedTasks(supabase);
  await page.goto("/plan");
  await page.getByRole("button", { name: "Set a date or a person" }).click();
  await page.getByRole("group", { name: "Who does it: names in use" }).getByRole("button", { name: "Daniel" }).click();
  const filled = await page.getByRole("main").getByRole("button").evaluateAll((all) => {
    const fill = getComputedStyle(all.find((b) => b.textContent === "Add")!).backgroundColor;
    return all.filter((b) => getComputedStyle(b).backgroundColor === fill).map((b) => b.textContent);
  });
  expect(filled).toEqual(["Add"]);
});

test("fits a 320px phone in French with long names, and passes the accessibility checks", async ({ page, supabase }) => {
  seedTasks(supabase);
  supabase.tables.tasks.push(task("long", "Vérifier-que-tout-le-monde-a-bien-reçu-l’adresse-exacte", { due_on: "2020-02-01", owner_name: "Marie-Alexandrine de la Tour", priority: "high" }));
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/account");
  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" }).click();
  await page.goto("/plan");
  await expect(months(page)).toHaveText(["Janvier 2020", "Février 2020", "Mars 2099", "Sans date"]);
  await expect(page.getByText("5 à faire · 2 en retard")).toBeVisible();
  await page.getByRole("button", { name: "Préciser une date ou une personne" }).click();
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: /^Vérifier-que/ }).click();
  await expect(page.getByRole("dialog", { name: "La tâche" })).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
});
