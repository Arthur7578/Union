import { expect, test } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * Privacy of the timeline (#187): a moment for organisers only, and what the
 * organisers note on a moment guests do see, never reach a guest. Checked on a
 * real database, on everything a link opens: the page in each look and what
 * the server sent for it (more than what is drawn), the calendar file, the
 * group link, and the organiser's own "see as a guest" preview.
 */

const SECRET = /canary/i;

async function seedBothSides() {
  const seeded = await seedWedding({
    wedding: { venue_name: "The Olive Farm", address_city: "Gordes" },
    programme: [
      {
        day: "2027-06-12",
        startsAt: "16:30",
        title: { en: "The ceremony" },
        extra: { is_step: true, duration_minutes: 45, team_note: "Canary cue for the violins", responsible: "Canary usher" },
      },
      {
        day: "2027-06-10",
        startsAt: "08:00",
        title: { en: "Canary delivery" },
        place: { en: "Canary gate" },
        extra: { visibility: "organisers", note: { en: "Canary note" }, team_note: "Canary code", responsible: "Canary driver" },
      },
      { day: "2027-06-14", title: { en: "Canary return" }, extra: { visibility: "organisers" } },
    ],
    household: [{ key: "lea", firstName: "Lea" }],
  });
  const wedding = await seeded.owner.from("weddings").select("join_code").eq("id", seeded.weddingId).single();
  if (wedding.error) throw wedding.error;
  return { seeded, token: seeded.guests.lea.token, joinCode: wedding.data.join_code as string };
}

for (const template of ["classic", "medallion", "carton"] as const) {
  test(`the ${template} page and its data hold the guests' moments alone`, async ({ page }) => {
    const { seeded, token, joinCode } = await seedBothSides();
    const look = await seeded.owner.from("guest_pages").insert({ wedding_id: seeded.weddingId, template });
    if (look.error) throw look.error;

    const response = await page.goto(`/guest/${token}`);
    const sent = await response!.text();
    expect(sent).toContain("The ceremony");
    expect(sent).not.toMatch(SECRET);
    expect(sent).not.toMatch(/2027-06-1[04]/);
    expect(sent).not.toMatch(/is_step|to_review/);
    await expect(page.getByText("The ceremony").first()).toBeAttached();
    expect(await page.content()).not.toMatch(SECRET);

    // The group link sends the same page to anyone holding it.
    const group = await (await page.goto(`/join/${joinCode}`))!.text();
    expect(group).toContain("The ceremony");
    expect(group).not.toMatch(SECRET);
    expect(group).not.toMatch(/2027-06-1[04]/);
    expect(group).not.toMatch(/is_step|to_review/);
    expect(group).not.toContain("Lea");
  });
}

test("the calendar file and the group link keep to the guests' dates", async ({ page, request }) => {
  const { token, joinCode } = await seedBothSides();
  const file = await (await request.get(`/guest/${token}/calendar.ics?lang=en`)).text();
  expect(file).toContain("The ceremony");
  expect(file).toContain("20270612");
  expect(file).not.toMatch(SECRET);
  expect(file).not.toMatch(/2027061[0145]/);

  await page.goto(`/join/${joinCode}`);
  await expect(page.getByText(/June 12, 2027/).first()).toBeAttached();
  expect(await page.content()).not.toMatch(/2027-06-1[04]|June 10|June 14/);
});

test("a moment the couple adds from the timeline stays off their guest's page until they show it", async ({ page }) => {
  const { seeded, token } = await seedBothSides();
  await signInAsOwner(page, seeded);
  await page.goto("/plan/weekend");
  await expect(page.getByText("Your wedding: June 12, 2027")).toBeVisible();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("What", { exact: true }).fill("Oyster bar");
  await sheet.getByLabel("Day").fill("2027-06-13");
  await sheet.getByLabel("Start").fill("11:00");
  await sheet.getByLabel("Note for organisers").fill("Canary fridge");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  expect(await (await page.request.get(`/guest/${token}`)).text()).not.toContain("Oyster bar");

  await page.getByRole("button", { name: /Oyster bar/ }).click();
  await sheet.getByRole("button", { name: /^Guests see it/ }).click();
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Your wedding: June 12 — 13, 2027")).toBeVisible();
  const shown = await (await page.request.get(`/guest/${token}`)).text();
  expect(shown).toContain("Oyster bar");
  expect(shown).not.toMatch(SECRET);

  // The organiser's own preview shows what the guest gets, nothing more
  // (in the look that opens without the envelope).
  await page.goto("/guest/preview?template=medallion");
  await expect(page.getByText("Oyster bar").first()).toBeAttached();
  expect(await page.content()).not.toMatch(SECRET);
});
