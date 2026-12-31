import { expect, test } from "@playwright/test";
import { answersOf, seedWedding, type Seeded } from "./support/seed";
import { driveToTheGate, fireworks, gloveBox, LONG, missed, NO, openReplyCard, reply, YES } from "./support/voyage";

// Replying from the card in the voyage's glove box, against the real database:
// the car only drives in, and the envelope only closes, once the reply is on
// file, and nothing the couple asks is skipped.

const DIET = { id: "union-rsvp-dietary", kind: "comment" as const, title: { fr: "Des allergies ?" }, required: false };
const NOTE = { id: "union-rsvp-note", kind: "comment" as const, title: { fr: "Autre chose ?" }, required: false };

async function seed(more: Array<{ id: string; kind: "short"; title: { fr: string; en: string }; required: boolean }> = []) {
  const seeded = await seedWedding({
    programme: [{ day: "2027-06-12", startsAt: "17:00", title: { fr: "La cérémonie" } }],
    rsvpQuestions: [DIET, NOTE, ...more],
    household: [
      { key: "lea", firstName: "Lea" },
      { key: "tom", firstName: "Tom", relation: "partner_of" },
      // Another guest of the same wedding, on another invitation.
      { key: "pat", firstName: "Pat" },
    ],
  });
  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "voyage" });
  if (look.error) throw look.error;
  return seeded;
}

async function statuses(seeded: Seeded) {
  const { data, error } = await seeded.owner.from("rsvps").select("guest_id, status");
  if (error) throw error;
  return Object.fromEntries(Object.entries(seeded.guests).map(([key, g]) => [key, data.find((r) => r.guest_id === g.id)?.status ?? null]));
}

test("a no is recorded, the guest stays at the gate, and can change their mind", async ({ page }) => {
  test.slow();
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, NO);
  await expect(missed(frame)).toBeVisible(LONG);
  expect(await statuses(seeded)).toEqual({ lea: null, tom: null, pat: "declined" });

  // The box opens again on what was said, and a yes drives the car in.
  const card = await openReplyCard(frame);
  await expect(card.getByRole("radio", { name: NO })).toHaveAttribute("aria-checked", "true");
  await card.getByRole("radio", { name: YES }).click();
  await card.getByRole("button", { name: "Continuer" }).click();
  await expect(frame.locator(".dp.nuit")).toBeAttached(LONG);
  expect((await statuses(seeded)).pat).toBe("attending");
  await expect(fireworks(frame)).toBeAttached();
});

test("a guest who comes back finds their reply ticked, and keeps what they had written", async ({ page }) => {
  const seeded = await seed();
  const { error } = await seeded.owner.rpc("submit_rsvp_response", {
    p_token: seeded.guests.pat.token,
    p_form_id: seeded.forms.rsvp,
    p_status: "attending",
    p_answers: [{ guest_id: seeded.guests.pat.id, answers: { [DIET.id]: "Sans arachides" } }],
  });
  if (error) throw error;
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  const card = await openReplyCard(frame);
  await expect(card.getByRole("radio", { name: YES })).toHaveAttribute("aria-checked", "true");
  await card.getByRole("button", { name: "Continuer" }).click();
  await expect(frame.locator(".dp.nuit")).toBeAttached(LONG);
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toEqual({ [DIET.id]: "Sans arachides" });
});

test("a reply that could not be saved is said, and can be sent again", async ({ page }) => {
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await page.route("**/rpc/submit_rsvp_response", (r) => r.abort(), { times: 1 });
  const card = await reply(frame, NO);
  await expect(frame.getByText("ta réponse n’est pas partie")).toBeVisible();
  expect((await statuses(seeded)).pat).toBeNull();
  await card.getByRole("button", { name: "Continuer" }).click();
  await expect(missed(frame)).toBeVisible(LONG);
  expect((await statuses(seeded)).pat).toBe("declined");
});

test("a guest who comes with someone answers for both, in Union's form", async ({ page }) => {
  test.slow();
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, YES);
  const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
  await expect(rsvp).toBeVisible();
  // Closing it saves nothing: the card is still there, to be sent again.
  await rsvp.getByRole("button", { name: "Close" }).click();
  await expect(rsvp).toBeHidden();
  expect(await statuses(seeded)).toEqual({ lea: null, tom: null, pat: null });
  await frame.getByRole("button", { name: "Continuer" }).click();
  for (const question of ["Des allergies ?", "Autre chose ?"]) {
    await expect(rsvp.getByRole("heading", { name: question })).toBeVisible();
    await rsvp.getByRole("button", { name: "OK", exact: true }).click();
  }
  await expect(rsvp.getByRole("heading", { name: "Will Tom join us?" })).toBeVisible();
  await rsvp.getByRole("button", { name: /Declined/ }).click();
  await rsvp.getByRole("button", { name: "Send", exact: true }).click();
  await rsvp.getByRole("button", { name: "Back to the invitation" }).click();
  await expect(frame.locator(".dp.nuit")).toBeAttached(LONG);
  expect(await statuses(seeded)).toEqual({ lea: "attending", tom: "declined", pat: null });
});

test("a question of the couple's own is asked: Union's form takes over, then the car drives in", async ({ page }) => {
  test.slow();
  const seeded = await seed([{ id: "song", kind: "short", title: { fr: "Une chanson ?", en: "A song?" }, required: false }]);
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, YES);
  const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
  await expect(rsvp).toBeVisible();
  for (const [question, answer, button] of [
    ["Des allergies ?", "", "OK"],
    ["Autre chose ?", "", "OK"],
    ["A song?", "Push Off", "Send"],
  ] as const) {
    await expect(rsvp.getByRole("heading", { name: question })).toBeVisible();
    if (answer) await rsvp.getByRole("textbox").fill(answer);
    await rsvp.getByRole("button", { name: button, exact: true }).click();
  }
  await rsvp.getByRole("button", { name: "Back to the invitation" }).click();
  await expect(frame.locator(".dp.nuit")).toBeAttached(LONG);
  expect((await statuses(seeded)).pat).toBe("attending");
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toMatchObject({ song: "Push Off" });
});

test("once replies are closed the page says so and the box stays shut", async ({ page }) => {
  const seeded = await seed();
  const closed = await seeded.owner.from("forms").update({ closes_at: "2026-01-01T00:00:00Z" }).eq("id", seeded.forms.rsvp);
  if (closed.error) throw closed.error;
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await gloveBox(frame).click();
  await expect(frame.getByText("Les réponses sont closes.")).toBeVisible();
  await expect(frame.locator(".dp.boite")).toHaveCount(0);
});

test("with its animations, a no stays at the gate and a yes ends under the fireworks", async ({ page }) => {
  test.setTimeout(150_000);
  const seeded = await seed();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, NO);
  await expect(missed(frame)).toBeVisible(LONG);
  await expect(frame.locator(".dp.nuit")).toHaveCount(0);
  await reply(frame, YES);
  await expect(frame.locator(".dp.nuit.signe")).toBeAttached(LONG);
  await expect(fireworks(frame)).toBeVisible();
  expect((await statuses(seeded)).pat).toBe("attending");
});
