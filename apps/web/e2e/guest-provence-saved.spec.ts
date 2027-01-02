import { expect, test } from "@playwright/test";
import { answersOf, seedWedding, type Seeded } from "./support/seed";
import { driveIn, driveToTheGate, fireworks, inFrench, LONG, missed, NO, openReplyCard, question, reply, YES } from "./support/provence";

test.beforeEach(({ page }) => inFrench(page));

// Replying from the card in Provence's glove box, against the real database:
// the card asks what Union's RSVP asks, in the same order, and the car only
// drives in, and the envelope only closes, once the reply is on file.

const DIET = { id: "union-rsvp-dietary", kind: "comment" as const, title: { fr: "Des allergies ?" }, required: false };
const NOTE = { id: "union-rsvp-note", kind: "comment" as const, title: { fr: "Autre chose ?" }, required: false };

async function seed(more: NonNullable<Parameters<typeof seedWedding>[0]>["rsvpQuestions"] = []) {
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
  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "provence" });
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
  // No question about the diet of someone who is not coming.
  await reply(frame, NO);
  await question(frame, "Autre chose ?", "Envoyer", { type: "Bises à vous deux" });
  await expect(missed(frame)).toBeVisible(LONG);
  expect(await statuses(seeded)).toEqual({ lea: null, tom: null, pat: "declined" });
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toMatchObject({ [NOTE.id]: "Bises à vous deux" });

  // The box opens again on what was said, and a yes drives the car in.
  const card = await openReplyCard(frame, { again: true });
  await expect(card.getByRole("radio", { name: NO })).toHaveAttribute("aria-checked", "true");
  await question(frame, "Pat, seras-tu", "Continuer", { tick: YES });
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Envoyer");
  await driveIn(frame);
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
  await question(frame, "Pat, seras-tu", "Continuer");
  await expect(card.getByRole("textbox")).toHaveValue("Sans arachides");
  await question(frame, "Des allergies ?", "Continuer");
  await question(frame, "Autre chose ?", "Passer et envoyer");
  await driveIn(frame);
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toEqual({ [DIET.id]: "Sans arachides" });
});

test("a reply that could not be saved is said, and can be sent again", async ({ page }) => {
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await page.route("**/rpc/submit_rsvp_response", (r) => r.abort(), { times: 1 });
  const card = await reply(frame, NO);
  await question(frame, "Autre chose ?", "Passer et envoyer");
  await expect(frame.getByText("ta réponse n’est pas partie")).toBeVisible();
  expect((await statuses(seeded)).pat).toBeNull();
  await card.getByRole("button", { name: "Passer et envoyer" }).click();
  await expect(missed(frame)).toBeVisible(LONG);
  expect((await statuses(seeded)).pat).toBe("declined");
});

test("a guest who comes with someone answers for both, on the card", async ({ page }) => {
  test.slow();
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, YES);
  await question(frame, "Des allergies ?", "Continuer", { type: "Végétarienne" });
  await question(frame, "Autre chose ?", "Passer");
  await question(frame, "Tom nous rejoindra", "Continuer", { tick: YES });
  await question(frame, "Des allergies ?", "Continuer", { type: "Noix" });
  // Nothing is saved before the end.
  expect(await statuses(seeded)).toEqual({ lea: null, tom: null, pat: null });
  await question(frame, "Autre chose ?", "Passer et envoyer");
  await driveIn(frame);
  expect(await statuses(seeded)).toEqual({ lea: "attending", tom: "attending", pat: null });
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.lea.id)).toMatchObject({ [DIET.id]: "Végétarienne" });
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.tom.id)).toMatchObject({ [DIET.id]: "Noix" });
});

test("someone they come with can be skipped", async ({ page }) => {
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, YES);
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Passer");
  await question(frame, "Tom nous rejoindra", "Passer et envoyer");
  await driveIn(frame);
  expect(await statuses(seeded)).toEqual({ lea: "attending", tom: null, pat: null });
});

test("a guest allowed a partner adds them on the card, and answers for them", async ({ page }) => {
  test.slow();
  const seeded = await seed();
  const allowed = await seeded.owner.from("guests").update({ can_add_partner: true }).eq("id", seeded.guests.pat.id);
  if (allowed.error) throw allowed.error;
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  const card = await reply(frame, YES);
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Passer");
  await question(frame, "Quelqu’un d’autre", "Continuer", { tick: "Mon ou ma partenaire" });
  await card.getByRole("button", { name: "Continuer" }).click();
  await expect(frame.getByText("Il nous faut son prénom.")).toBeVisible();
  await card.getByRole("textbox", { name: "Prénom" }).fill("Maureen");
  await card.getByRole("button", { name: "Continuer" }).click();
  await question(frame, "Maureen nous rejoindra", "Continuer", { tick: YES });
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Passer et envoyer");
  await driveIn(frame);
  const { data, error } = await seeded.owner.from("guests").select("first_name, rsvps(status)").eq("wedding_id", seeded.weddingId).eq("first_name", "Maureen");
  if (error) throw error;
  expect(JSON.stringify(data)).toContain("attending");
});

test("a question of the couple's own is asked, and a required one is not skipped", async ({ page }) => {
  test.slow();
  const seeded = await seed([{ id: "song", kind: "short", title: { fr: "Une chanson ?", en: "A song?" }, required: true }]);
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await reply(frame, YES);
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Passer");
  await question(frame, "Une chanson ?", "Envoyer");
  await expect(frame.getByText("Il nous faut une réponse ici.")).toBeVisible();
  await question(frame, "Une chanson ?", "Envoyer", { type: "Push Off" });
  await driveIn(frame);
  expect((await statuses(seeded)).pat).toBe("attending");
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toMatchObject({ song: "Push Off" });
});

test("once replies are closed the page says so and the box stays shut", async ({ page }) => {
  const seeded = await seed();
  const closed = await seeded.owner.from("forms").update({ closes_at: "2026-01-01T00:00:00Z" }).eq("id", seeded.forms.rsvp);
  if (closed.error) throw closed.error;
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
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
  await question(frame, "Autre chose ?", "Passer et envoyer");
  await expect(missed(frame)).toBeVisible(LONG);
  await expect(frame.locator(".dp.nuit")).toHaveCount(0);
  await reply(frame, YES, { again: true });
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Passer et envoyer");
  await driveIn(frame);
  await expect(frame.locator(".dp.nuit.signe")).toBeAttached(LONG);
  await expect(fireworks(frame)).toBeVisible();
  expect((await statuses(seeded)).pat).toBe("attending");
});

test("the card follows the RSVP form: its words, its order, and as many choices as the couple wrote", async ({ page }) => {
  test.slow();
  const SONGS = "songs";
  const seeded = await seed([
    { id: SONGS, kind: "multi", title: { fr: "Quelles chansons ?" }, required: false, options: Array.from({ length: 10 }, (_, i) => ({ id: `s${i + 1}`, label: { fr: `Chanson ${i + 1}` } })) },
  ]);
  const { owner, weddingId } = seeded;
  const edits = [
    await owner.from("weddings").update({ allow_rsvp_maybe: true }).eq("id", weddingId),
    await owner.from("forms").update({ rsvp_copy: { title: { fr: "Votre présence" }, label_attending: { fr: "Je serai là !" }, answer_order: ["attending", "maybe", "declined"] } }).eq("id", seeded.forms.rsvp),
    await owner.from("guest_pages").update({ look_words: { provence: { yes_title: { fr: "Youpi, tu viens !" } } } }).eq("wedding_id", weddingId),
  ];
  for (const { error } of edits) if (error) throw error;

  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const frame = await driveToTheGate(page);
  await expect(frame.getByRole("heading", { name: "Votre présence" })).toBeVisible(LONG);
  const card = await openReplyCard(frame);
  await expect(card.getByRole("radio")).toHaveText([/^Je serai là/, "Je ne sais pas encore", "Non, malheureusement"]);
  await card.getByRole("radio", { name: "Je serai là" }).click();
  await card.getByRole("button", { name: "Continuer" }).click();
  await question(frame, "Des allergies ?", "Passer");
  await question(frame, "Autre chose ?", "Passer");
  await expect(card.getByRole("heading", { name: "Quelles chansons" })).toBeVisible();
  for (const name of ["Chanson 1", "Chanson 10"]) await card.getByRole("checkbox", { name, exact: true }).click();
  await card.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(frame.getByText("Youpi, tu viens")).toBeVisible(LONG);
  expect((await statuses(seeded)).pat).toBe("attending");
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toMatchObject({ [SONGS]: ["s1", "s10"] });
});
