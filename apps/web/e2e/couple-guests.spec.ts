import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * The couple's Guests tab: three segments (List, Invitation, Hosting), each
 * its own route, opening on the List. Named couple-* so it runs on a phone
 * and on desktop (playwright.config.ts).
 */

async function seed() {
  return seedWedding({
    household: [
      { key: "lea", firstName: "Lea", rsvp: "attending" },
      { key: "hugo", firstName: "Hugo", rsvp: "declined" },
      { key: "ines", firstName: "Ines" },
      { key: "noe", firstName: "Noe" },
    ],
  });
}

const listRows = (page: Page) => page.getByRole("list", { name: "Guest list" }).getByRole("link");
const segments = (page: Page) => page.getByRole("navigation", { name: "Guests" });

test("Guests opens on the list, which filters by reply, keeps it in the URL, and searches", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/guests");

  await expect(page.getByRole("heading", { level: 1, name: "Guests" })).toBeVisible();
  await expect(segments(page).getByRole("link", { name: "List" })).toHaveAttribute("aria-current", "page");
  await expect(listRows(page)).toHaveCount(4);
  // One person, one answer: singular wording on each row.
  await expect(listRows(page).filter({ hasText: "Hugo" })).toContainText("Can't come");
  await expect(page.getByText("4 invited · 1 coming")).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage groups & roles" })).toHaveAttribute("href", "/guests/groups");

  await page.getByRole("button", { name: /^Waiting/ }).click();
  await expect(page).toHaveURL(/\/guests\?status=waiting$/);
  await expect(listRows(page)).toHaveCount(2);

  await page.getByRole("button", { name: /^All/ }).click();
  await expect(page).toHaveURL(/\/guests$/);
  await page.getByRole("searchbox", { name: "Find a guest" }).fill("hug");
  await expect(listRows(page)).toHaveCount(1);
  await listRows(page).first().click();
  await expect(page).toHaveURL(new RegExp(`/guests/${seeded.guests.hugo.id}$`));
});

test("the list shows only the waiting guests with no email when asked to, and says so on each", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("guests").update({ email: null }).eq("id", seeded.guests.noe.id);
  await signInAsOwner(page, seeded);
  await page.goto("/guests?status=waiting&email=missing");

  await expect(listRows(page)).toHaveCount(1);
  await expect(listRows(page).first()).toContainText("Noe");
  await expect(listRows(page).first()).toContainText("No email: send their link");
  await page.getByRole("button", { name: "No email, remove filter" }).click();
  await expect(page).toHaveURL(/\/guests\?status=waiting$/);
  await expect(listRows(page)).toHaveCount(2);
});

test("possible duplicates show as a banner on the list, which opens the review", async ({ page }) => {
  const seeded = await seed();
  // Two entries for the same person.
  await seeded.owner.from("guests").update({ first_name: "Ines", last_name: "Dubois" }).eq("id", seeded.guests.ines.id);
  await seeded.owner.from("guests").update({ first_name: "Ines", last_name: "Dubois" }).eq("id", seeded.guests.noe.id);
  await signInAsOwner(page, seeded);
  await page.goto("/guests");

  const banner = page.getByRole("link", { name: /1 possible duplicate/ });
  await expect(banner).toHaveAttribute("href", "/guests/duplicates");
  await banner.click();
  await expect(page).toHaveURL(/\/guests\/duplicates$/);
});

test("a waiting guest the couple nudged says when, and no banner shows without duplicates", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("guests").update({ rsvp_reminder_sent_at: new Date().toISOString() }).eq("id", seeded.guests.ines.id);
  await signInAsOwner(page, seeded);
  await page.goto("/guests?status=waiting");

  await expect(listRows(page).filter({ hasText: "Ines" })).toContainText("Nudged today");
  await expect(listRows(page).filter({ hasText: "Noe" })).not.toContainText("Nudged");
  await expect(page.getByRole("link", { name: /possible duplicate/ })).toHaveCount(0);
});

test("the list shows one group when asked to, and keeps it in the URL", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("guests").update({ guest_group: "Family" }).in("id", [seeded.guests.lea.id, seeded.guests.ines.id]);
  await seeded.owner.from("guests").update({ guest_group: "Friends" }).eq("id", seeded.guests.hugo.id);
  await signInAsOwner(page, seeded);
  await page.goto("/guests");

  const picker = page.getByRole("combobox", { name: "Show one group" });
  await picker.selectOption("Family");
  await expect(page).toHaveURL(/\/guests\?group=Family$/);
  await expect(listRows(page)).toHaveCount(2);
  await expect(listRows(page).filter({ hasText: "Hugo" })).toHaveCount(0);

  // With a reply filter, both apply.
  await page.getByRole("button", { name: /^Waiting/ }).click();
  await expect(listRows(page)).toHaveCount(1);
  await expect(listRows(page).first()).toContainText("Ines");

  await picker.selectOption("");
  await expect(page).toHaveURL(/\/guests\?status=waiting$/);
  await expect(listRows(page)).toHaveCount(2);
});

test("a waiting guest who opened their invitation says so, and Waiting counts who opened", async ({ page }) => {
  // Ines opened her invitation; Noe never did.
  const seeded = await seedWedding({
    household: [
      { key: "lea", firstName: "Lea", rsvp: "attending" },
      { key: "ines", firstName: "Ines" },
      { key: "noe", firstName: "Noe", welcomeSeen: false },
    ],
  });
  await signInAsOwner(page, seeded);
  await page.goto("/guests?status=waiting");

  await expect(listRows(page).filter({ hasText: "Ines" })).toContainText("Opened the invitation, no reply yet");
  await expect(listRows(page).filter({ hasText: "Noe" })).not.toContainText("Opened");
  await expect(page.getByText("1 opened their invitation · 1 hasn't yet")).toBeVisible();
  // Only under Waiting: the other filters don't carry the split.
  await page.getByRole("button", { name: /^All/ }).click();
  await expect(page.getByText(/opened their invitation ·/)).toHaveCount(0);
});

test("Hosting says how many coming guests have no seat once the plan has tables", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("seating_tables").insert({ wedding_id: seeded.weddingId, name: "Table 1", capacity: 8 });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/hosting");
  await expect(segments(page).getByRole("link", { name: "Hosting" })).toHaveAttribute("aria-current", "page");
  // Lea is coming and has no table.
  await expect(page.getByRole("link", { name: /^Seating plan/ })).toContainText("1 without a seat");
});

test("the old list address still opens the list, with its filters", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/list?status=waiting");
  await expect(page).toHaveURL(/\/guests\?status=waiting$/);
  await expect(listRows(page)).toHaveCount(2);
});

test("the Invitation and Hosting segments lead to their pages", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/guests");

  await segments(page).getByRole("link", { name: "Invitation" }).click();
  await expect(page).toHaveURL(/\/guests\/invitation$/);
  await expect(segments(page).getByRole("link", { name: "Invitation" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 2, name: "What your guests see" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Forms/ })).toHaveAttribute("href", "/guests/forms");
  // One way in to the guest page: its look, its content and the invitation card are all behind it.
  await expect(page.getByRole("link", { name: /^Your guest page/ })).toHaveAttribute("href", "/guests/modules");
  await expect(page.getByRole("link", { name: /^Guest page content|^The faire-part/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^Group link/ })).toHaveAttribute("href", "/guests/group-link");

  await segments(page).getByRole("link", { name: "Hosting" }).click();
  await expect(page).toHaveURL(/\/guests\/hosting$/);
  await expect(page.getByRole("link", { name: /^Seating plan/ })).toHaveAttribute("href", "/guests/seating");
  await expect(page.getByRole("link", { name: /^Ceremony/ })).toHaveAttribute("href", "/guests/ceremony");
  await expect(page.getByRole("link", { name: /^Stays/ })).toHaveAttribute("href", "/guests/stays");
});

test("a wedding with no guests yet is offered every way to start", async ({ page }) => {
  const seeded = await seedWedding({ household: [] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests");

  await expect(page.getByRole("heading", { level: 2, name: "No guests yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Share the group link" })).toHaveAttribute("href", "/guests/group-link");
  await expect(page.getByRole("link", { name: "Import a list" })).toHaveAttribute("href", "/guests/import");
});

test("a group given on a guest's record shows in the list's group picker and filters the list", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto(`/guests/${seeded.guests.hugo.id}`);
  await page.getByPlaceholder("Search groups or type to create…").fill("Climbing");
  await page.getByRole("button", { name: /Create .Climbing./ }).click();
  await expect(page.getByRole("button", { name: "Remove Climbing" })).toBeVisible();

  await page.goto("/guests");
  await page.getByRole("combobox", { name: "Show one group" }).selectOption("Climbing");
  await expect(listRows(page)).toHaveCount(1);
  await expect(listRows(page).first()).toContainText("Hugo");
});
