import { expect, test, type Page } from "@playwright/test";
import { joinCodeOf, seedWedding, signInAsOwner, type Seeded } from "./support/seed";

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

test("possible duplicates, coming guests without a seat and unsure guests each get an item that opens where to act", async ({ page }) => {
  const seeded = await seed();
  const db = seeded.owner;
  await db.from("weddings").update({ allow_rsvp_maybe: true }).eq("id", seeded.weddingId);
  await db.from("rsvps").update({ status: "maybe" }).eq("guest_id", seeded.guests.hugo.id);
  await db.from("seating_tables").insert({ wedding_id: seeded.weddingId, name: "Table 1", capacity: 8 });
  await db.from("guests").update({ first_name: "Ines", last_name: "Dubois" }).eq("id", seeded.guests.ines.id);
  await db.from("guests").update({ first_name: "Ines", last_name: "Dubois" }).eq("id", seeded.guests.noe.id);
  await signInAsOwner(page, seeded);
  await page.goto("/today");

  const item = (title: string) => guestTasks(page).getByRole("article").filter({ hasText: title });
  // Most pressing first: the nudge, then duplicates and seats; the unsure last.
  await expect(guestTasks(page).getByRole("heading", { level: 3 })).toHaveText([
    "2 guests haven't replied yet",
    "1 possible duplicate",
    "1 guest coming has no seat",
    "1 guest is still unsure",
  ]);
  await expect(item("1 guest is still unsure")).toContainText("Plan for 1–2: 1 confirmed, up to 2 if every maybe comes.");
  await expect(item("1 possible duplicate").getByRole("link", { name: "Review" })).toHaveAttribute("href", "/guests/duplicates");
  await expect(item("1 guest coming has no seat").getByRole("link", { name: "Open the seating plan" })).toHaveAttribute("href", "/guests/seating");
  await item("1 guest is still unsure").getByRole("link", { name: "See them" }).click();
  await expect(page).toHaveURL(/\/guests\?status=maybe$/);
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
  // The guests have loaded: one is confirmed.
  await expect(page.getByRole("link", { name: "1 guest confirmed" })).toBeVisible();
  await expect(guestTasks(page)).toHaveCount(0);
});

test("a nudge to several guests gives them the group link, since Union sent them no email to find theirs in", async ({ page }) => {
  const seeded = await seed();
  const code = await joinCodeOf(seeded);
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  const href = decodeURIComponent((await guestTasks(page).getByRole("link", { name: "Nudge 2" }).getAttribute("href"))!);
  expect(href).toContain(`/join/${code}`);
  expect(href).not.toContain("inside the email we sent");
});

test("a long list of waiting guests is nudged in several emails, none too long for a mail app", async ({ page }) => {
  const seeded = await seedWedding({
    household: Array.from({ length: 90 }, (_, i) => ({ key: `guest${i}`, firstName: `Guest${i}` })),
  });
  await signInAsOwner(page, seeded);
  await page.goto("/today");
  await expect(guestTasks(page).getByText(/go out in \d emails/)).toBeVisible();
  const links = guestTasks(page).getByRole("link", { name: /^Nudge \d+–\d+$/ });
  const count = await links.count();
  expect(count).toBeGreaterThan(1);
  const everyone = new Set<string>();
  for (let i = 0; i < count; i++) {
    const href = (await links.nth(i).getAttribute("href"))!;
    expect(href.length).toBeLessThanOrEqual(1900);
    for (const a of decodeURIComponent(href.slice("mailto:?bcc=".length).split("&")[0]).split(",")) everyone.add(a);
  }
  expect(everyone.size).toBe(90);
  await expect(links.first()).toHaveText(/^Nudge 1–\d+$/);
  await expect(links.last()).toHaveText(/–90$/);

  // Opening the first email, then noting: exactly the guests in it are noted.
  const firstHref = (await links.first().getAttribute("href"))!;
  const inFirst = decodeURIComponent(firstHref.slice("mailto:?bcc=".length).split("&")[0]).split(",").length;
  await links.first().click();
  await guestTasks(page).getByRole("button", { name: "Note as nudged" }).click();
  await expect(guestTasks(page).getByRole("status")).toHaveText(`Noted: ${inFirst} guests nudged today.`);
  const { data } = await seeded.owner.from("guests").select("id").eq("wedding_id", seeded.weddingId).not("rsvp_reminder_sent_at", "is", null);
  expect(data).toHaveLength(inFirst);
});
