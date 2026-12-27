import { expect, test, type Page } from "@playwright/test";
import { answersOf, seedWedding, type Seeded } from "./support/seed";

// Replying from the card look, against the real database: what a guest says
// is recorded for the right people and comes back on a reload. The look
// itself is covered by guest-carton.spec.ts (demo link).

async function seed() {
  const seeded = await seedWedding({
    programme: [{ day: "2027-08-01", startsAt: "15:00", title: { en: "The ceremony", fr: "La cérémonie" } }],
    rsvpQuestions: [{ id: "diet", kind: "short", title: { en: "Any allergies?" }, required: false }],
    household: [
      { key: "lea", firstName: "Lea" },
      { key: "tom", firstName: "Tom", relation: "partner_of" },
      // Another guest of the same wedding, on another invitation.
      { key: "pat", firstName: "Pat" },
    ],
  });
  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "carton" });
  if (look.error) throw look.error;
  return seeded;
}

async function open(page: Page, seeded: Seeded) {
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
}

async function statuses(seeded: Seeded) {
  const { data, error } = await seeded.owner.from("rsvps").select("guest_id, status");
  if (error) throw error;
  return Object.fromEntries(Object.entries(seeded.guests).map(([key, g]) => [key, data.find((r) => r.guest_id === g.id)?.status ?? null]));
}

test("a reply from the card look is recorded for each person, comes back, and can be changed", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded);
  const part = page.locator("#s-reponse");
  await part.getByRole("button", { name: "Attending", exact: true }).click();

  const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
  await rsvp.getByRole("textbox").fill("Nuts");
  await rsvp.getByRole("button", { name: "OK", exact: true }).click();
  await expect(rsvp.getByRole("heading", { name: "Will Tom join us?" })).toBeVisible();
  await rsvp.getByRole("button", { name: "Declined", exact: true }).click();
  await expect(rsvp.getByRole("button", { name: "Back to the invitation" })).toBeVisible();
  expect(await statuses(seeded)).toEqual({ lea: "attending", tom: "declined", pat: null });
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.lea.id)).toEqual({ diet: "Nuts" });

  await open(page, seeded);
  await expect(part.getByRole("button", { name: "Attending", exact: true })).toHaveCount(0);
  await expect(part).toContainText("Thank you");
  await part.getByRole("button", { name: "Change my reply" }).click();
  await expect(rsvp).toBeVisible();
});

test("the first of the month reads \"1er\" on a French card and over the programme", async ({ page }) => {
  const seeded = await seed();
  await page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);
  await open(page, seeded);
  await expect(page.locator("#s-weekend")).toContainText("1er août");
  await expect(page.locator(".ctn")).not.toContainText(/\b1 août/);
});
