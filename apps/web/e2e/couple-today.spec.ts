import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner, type Seeded } from "./support/seed";

/**
 * Today's "Needs you": the one to-do list of the app. Its guest items come
 * from the couple's real guests (docs/product/organiser-ia.md). Named
 * couple-* so it runs on a phone and on desktop.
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

const guestTasks = (page: Page) => page.getByRole("list", { name: "About your guests" });

async function remindedAt(seeded: Seeded, keys: string[]) {
  const { data } = await seeded.owner
    .from("guests")
    .select("rsvp_reminder_sent_at")
    .in("id", keys.map((k) => seeded.guests[k].id));
  return (data ?? []).map((r) => r.rsvp_reminder_sent_at);
}

test("without an email sender, nudging opens the couple's mail app and records nothing until they say so", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/today");

  await expect(guestTasks(page).getByRole("heading", { name: "2 guests haven't replied yet" })).toBeVisible();
  const nudge = guestTasks(page).getByRole("link", { name: "Nudge 2" });
  const href = await nudge.getAttribute("href");
  expect(href).toMatch(/^mailto:\?bcc=/);
  expect(decodeURIComponent(href!)).toContain("ines-");
  expect(decodeURIComponent(href!)).toContain("noe-");

  await nudge.click();
  await expect(guestTasks(page).getByText("Sent? Note them as nudged")).toBeVisible();
  // Opening the mail app is not sending: nobody is marked as nudged yet.
  expect(await remindedAt(seeded, ["ines", "noe"])).toEqual([null, null]);

  // Noting it is optional...
  await guestTasks(page).getByRole("button", { name: "Not now" }).click();
  expect(await remindedAt(seeded, ["ines", "noe"])).toEqual([null, null]);

  // ...and, when they choose to, it marks the guests who were in the email.
  await guestTasks(page).getByRole("link", { name: "Nudge 2" }).click();
  await guestTasks(page).getByRole("button", { name: "Note as nudged" }).click();
  await expect(guestTasks(page).getByText("Noted: 2 guests nudged today.")).toBeVisible();
  expect((await remindedAt(seeded, ["ines", "noe"])).every((v) => v !== null)).toBe(true);
  // The card calms down instead of asking again.
  await expect(guestTasks(page).getByText("You nudged them today. Give them a few days.")).toBeVisible();
  await expect(guestTasks(page).getByRole("link", { name: "Nudge again" })).toBeVisible();
});

test("waiting guests with no email get their own item, which opens just them in the guest list", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("guests").update({ email: null }).eq("id", seeded.guests.noe.id);
  await signInAsOwner(page, seeded);
  await page.goto("/today");

  await expect(guestTasks(page).getByRole("link", { name: "Nudge 1" })).toBeVisible();
  const item = guestTasks(page).getByRole("article").filter({ hasText: "1 waiting guest has no email" });
  await item.getByRole("link", { name: "See them" }).click();
  await expect(page).toHaveURL(/\/guests\?status=waiting&email=missing$/);
  await expect(page.getByRole("list", { name: "Guest list" }).getByRole("link")).toHaveCount(1);
});

test("a wedding where every guest has answered has no guest item to do", async ({ page }) => {
  const seeded = await seedWedding({
    household: [
      { key: "lea", firstName: "Lea", rsvp: "attending" },
      { key: "hugo", firstName: "Hugo", rsvp: "declined" },
    ],
  });
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  await expect(page.getByText("Approve the florist's final quote")).toBeVisible();
  await expect(guestTasks(page)).toHaveCount(0);
});
