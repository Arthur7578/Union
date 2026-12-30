import { expect, test } from "@playwright/test";
import { answersOf, seedWedding, type Seeded } from "./support/seed";
import { bookPage, openGuestBook, tick, writeAndSend } from "./support/voyage";

// Replying from the voyage's guest book, against the real database: it only
// says thank you once the reply is on file, and nothing the couple asks is
// skipped.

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

test("a reply in the book is recorded for each person, and is ticked when they come back", async ({ page }) => {
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  let book = await openGuestBook(page);
  // This couple takes no "maybe": the book doesn't offer it.
  await expect(bookPage(book).getByRole("radio")).toHaveCount(2);
  await tick(book, /des nôtres/, "Avec joie !");
  await tick(book, /Tom sera aussi/, "À regret");
  await tick(book, /quel jour/, "Samedi 12 juin");
  await tick(book, /venir en Provence/, "En voiture");
  await tick(book, /place libre/, "Oui, avec plaisir");
  await writeAndSend(book, "Sans arachides");
  await expect(bookPage(book).getByRole("heading")).toHaveText(/Merci/);
  expect(await statuses(seeded)).toEqual({ lea: "attending", tom: "declined", pat: null });
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.lea.id)).toEqual({
    [DIET.id]: "Sans arachides",
    [NOTE.id]: "Arrivée : Samedi 12 juin\nTrajet : En voiture\nPlace libre : Oui, avec plaisir",
  });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  book = await openGuestBook(page);
  await expect(bookPage(book).getByRole("radio", { name: "Avec joie !" })).toHaveAttribute("aria-checked", "true");
  await tick(book, /des nôtres/, "À regret");
  await writeAndSend(book, "");
  await expect(bookPage(book).getByRole("heading")).toHaveText(/Merci/);
  expect((await statuses(seeded)).lea).toBe("declined");
});

test("a reply that could not be saved is said, and can be sent again", async ({ page }) => {
  const seeded = await seed();
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const book = await openGuestBook(page);
  await page.route("**/rpc/submit_rsvp_response", (r) => r.abort(), { times: 1 });
  await tick(book, /des nôtres/, "À regret");
  await writeAndSend(book, "Je pense à vous");
  await expect(bookPage(book).getByRole("heading")).toHaveText(/pas partie/);
  expect((await statuses(seeded)).pat).toBeNull();
  await tick(book, /pas partie/, "On réessaie");
  await expect(bookPage(book).getByRole("heading")).toHaveText(/Merci/);
  expect((await statuses(seeded)).pat).toBe("declined");
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toEqual({ [NOTE.id]: "Je pense à vous" });
});

test("a question of the couple's own is asked: Union's form takes over, then the book thanks", async ({ page }) => {
  const seeded = await seed([{ id: "song", kind: "short", title: { fr: "Une chanson ?", en: "A song?" }, required: false }]);
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const book = await openGuestBook(page);
  await tick(book, /des nôtres/, "Avec joie !");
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
  await expect(bookPage(book).getByRole("heading")).toHaveText(/Merci/);
  expect((await statuses(seeded)).pat).toBe("attending");
  expect(await answersOf(seeded, seeded.forms.rsvp, seeded.guests.pat.id)).toMatchObject({ song: "Push Off" });
});

test("once replies are closed the book says so and takes none", async ({ page }) => {
  const seeded = await seed();
  const closed = await seeded.owner.from("forms").update({ closes_at: "2026-01-01T00:00:00Z" }).eq("id", seeded.forms.rsvp);
  if (closed.error) throw closed.error;
  await page.goto(`/guest/${seeded.guests.pat.token}`);
  const book = await openGuestBook(page);
  await expect(bookPage(book).getByRole("heading")).toHaveText(/closes/);
  await expect(bookPage(book).getByRole("radio")).toHaveCount(0);
});
