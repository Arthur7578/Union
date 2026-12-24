import { expect, test, type Page } from "@playwright/test";
import { seedWedding, type Seeded } from "./support/seed";

/**
 * The email a guest without one gives in the RSVP (#77): asked whether it is
 * right before it is saved, a likely typo offered its fix, and said back on
 * the thank-you screen with who can change it. Each test reads the guest back
 * as the organiser. Runs on a phone (playwright.config.ts, project "phone").
 */

const rsvpCard = (page: Page) => page.getByRole("article", { name: "Attendance RSVP" });

/** Opens the RSVP from the reply bar (first reply) or from "Change my reply". */
async function openRsvp(page: Page, seeded: Seeded, mode: "reply" | "edit" = "reply") {
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  if (mode === "reply") await page.getByRole("button", { name: "Reply", exact: true }).click();
  else await rsvpCard(page).getByRole("button", { name: "Change my reply" }).click();
  const dialog = page.getByRole("dialog", { name: "Attendance RSVP" });
  await dialog.getByRole("button", { name: "Start", exact: true }).click();
  return dialog;
}

type Dialog = Awaited<ReturnType<typeof openRsvp>>;

/** Types the email and moves on to the "is it right?" step. */
async function giveEmail(dialog: Dialog, email: string) {
  await expect(dialog.getByRole("heading", { level: 2, name: "Your email" })).toBeVisible();
  await dialog.getByRole("textbox").fill(email);
  await dialog.getByRole("button", { name: "OK", exact: true }).click();
}

async function emailOnFile(seeded: Seeded) {
  const { data, error } = await seeded.owner
    .from("guests")
    .select("email, email_source")
    .eq("id", seeded.guests.lea.id)
    .single();
  if (error) throw error;
  return data;
}

test("a guest confirms their email before it is saved, and sees it on the thank-you screen", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", email: false }] });
  const dialog = await openRsvp(page, seeded);

  await giveEmail(dialog, "lea@example.test");
  await expect(dialog.getByRole("heading", { level: 2, name: "Is this email correct?" })).toBeVisible();
  await expect(dialog.getByText("lea@example.test", { exact: true })).toBeVisible();
  // Nothing saved until the guest says it's right.
  expect((await emailOnFile(seeded)).email).toBeNull();

  await dialog.getByRole("button", { name: "Yes, it's correct", exact: true }).click();
  await expect(dialog.getByRole("heading", { level: 2, name: "Lea, will you join us?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Attending", exact: true }).click();

  await expect(dialog.getByRole("heading", { level: 2, name: "See you soon, Lea!" })).toBeVisible();
  await expect(
    dialog.getByText("Maya & Daniel will write to you at lea@example.test. Wrong address? Ask them to change it: only they can."),
  ).toBeVisible();
  expect(await emailOnFile(seeded)).toEqual({ email: "lea@example.test", email_source: "guest" });
});

test("a likely typo is offered its fix", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", email: false }] });
  const dialog = await openRsvp(page, seeded);

  await giveEmail(dialog, "lea@gmial.com");
  await expect(dialog.getByRole("heading", { level: 2, name: "Did you mean lea@gmail.com?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Use lea@gmail.com", exact: true }).click();
  await expect(dialog.getByRole("heading", { level: 2, name: "Lea, will you join us?" })).toBeVisible();

  await expect.poll(async () => (await emailOnFile(seeded)).email).toBe("lea@gmail.com");
});

test("a guest goes back and fixes their email before it is saved", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", email: false }] });
  const dialog = await openRsvp(page, seeded);

  await giveEmail(dialog, "lea@exemple.test");
  await dialog.getByRole("button", { name: "No, let me fix it", exact: true }).click();
  await giveEmail(dialog, "lea@example.test");
  await dialog.getByRole("button", { name: "Yes, it's correct", exact: true }).click();
  await expect(dialog.getByRole("heading", { level: 2, name: "Lea, will you join us?" })).toBeVisible();

  await expect.poll(async () => (await emailOnFile(seeded)).email).toBe("lea@example.test");
});

test("coming back, a guest is not asked again and sees their email, masked, on the thank-you screen", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", email: false }] });
  let dialog = await openRsvp(page, seeded);
  await giveEmail(dialog, "lea@example.test");
  await dialog.getByRole("button", { name: "Yes, it's correct", exact: true }).click();
  await dialog.getByRole("button", { name: "Attending", exact: true }).click();
  await expect(dialog.getByRole("heading", { level: 2, name: "See you soon, Lea!" })).toBeVisible();

  dialog = await openRsvp(page, seeded, "edit");
  await expect(dialog.getByRole("heading", { level: 2, name: "Lea, will you join us?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Declined", exact: true }).click();
  await expect(dialog.getByRole("heading", { level: 2, name: /^Thank you, Lea/ })).toBeVisible();
  await expect(dialog.getByText(/will write to you at l•••@example\.test\./)).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 2, name: "Your email" })).toHaveCount(0);
});

test("a guest whose email the couple entered is neither asked for it nor told it", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const dialog = await openRsvp(page, seeded);

  await expect(dialog.getByRole("heading", { level: 2, name: "Lea, will you join us?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Attending", exact: true }).click();
  await expect(dialog.getByRole("heading", { level: 2, name: "See you soon, Lea!" })).toBeVisible();
  await expect(dialog.getByText(/will write to you at/)).toHaveCount(0);
});
