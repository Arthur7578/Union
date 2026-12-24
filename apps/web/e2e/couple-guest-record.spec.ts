import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * A guest's own page (/guests/[id]), the record of one person: their link,
 * their reply as the couple records it, what they answered, who they come
 * with, and their details. Named couple-* so it runs on a phone and on
 * desktop.
 */

async function seed() {
  const seeded = await seedWedding({
    rsvpQuestions: [
      { id: "union-rsvp-dietary", kind: "comment", title: { en: "Any dietary needs?" }, required: false },
    ],
    customForms: [
      { key: "song", title: "Your song", perPerson: false, questions: [{ id: "q1", kind: "short", title: { en: "Which song?" }, required: false }] },
    ],
    household: [
      { key: "lea", firstName: "Lea" },
      { key: "hugo", firstName: "Hugo" },
      { key: "ines", firstName: "Ines", rsvp: "declined" },
    ],
  });
  await seeded.owner.from("guests").update({ last_name: "Martin" }).eq("id", seeded.guests.lea.id);
  return seeded;
}

const open = async (page: Page, seeded: Awaited<ReturnType<typeof seed>>, key: string) => {
  await signInAsOwner(page, seeded);
  await page.goto(`/guests/${seeded.guests[key].id}`);
  await expect(page.getByText(`/guest/${seeded.guests[key].token}`)).toBeVisible();
};

test("the record shows the guest, their link and their reply, and records a reply for them", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "lea");
  await expect(page.getByText("Lea Martin", { exact: true })).toBeVisible();
  await expect(page.getByText("Awaiting reply").first()).toBeVisible();

  await page.getByRole("button", { name: "Attending", exact: true }).click();
  await page.getByRole("button", { name: "Record RSVP" }).click();
  await expect(page.getByText("RSVP recorded.")).toBeVisible();
  const { data: rsvp } = await seeded.owner.from("rsvps").select("status").eq("guest_id", seeded.guests.lea.id).single();
  expect(rsvp?.status).toBe("attending");

  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByText("RSVP cleared.")).toBeVisible();
  const { data: gone } = await seeded.owner.from("rsvps").select("status").eq("guest_id", seeded.guests.lea.id);
  expect(gone).toEqual([]);
});

test("the record shows what the guest answered in the RSVP, and the forms they haven't answered", async ({ page }) => {
  const seeded = await seed();
  const replied = await seeded.owner.rpc("submit_rsvp_response", {
    p_token: seeded.guests.lea.token,
    p_form_id: seeded.forms.rsvp,
    p_status: "attending",
    p_companions: [],
    p_answers: [{ guest_id: seeded.guests.lea.id, answers: { "union-rsvp-dietary": "No gluten" } }],
  });
  if (replied.error) throw replied.error;
  await open(page, seeded, "lea");

  await expect(page.getByText("Any dietary needs?")).toBeVisible();
  await expect(page.getByText("No gluten")).toBeVisible();
  await expect(page.getByRole("link", { name: "Your song" })).toBeVisible();
  await expect(page.getByText("Lea hasn't answered this one yet.")).toBeVisible();
});

test("a reply saved before the RSVP asked its questions still shows its dietary note", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("rsvps").update({ dietary_notes: "Vegan" }).eq("guest_id", seeded.guests.ines.id);
  await open(page, seeded, "ines");
  await expect(page.getByText("Can't make it").first()).toBeVisible();
  await expect(page.getByText("Dietary restrictions or allergies")).toBeVisible();
  await expect(page.getByText("Vegan")).toBeVisible();
});

test("the couple edits a guest's details and saves them", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("seating_tables").insert({ wedding_id: seeded.weddingId, name: "Table 1", capacity: 8 });
  await open(page, seeded, "lea");

  await page.getByLabel("First name").fill("Léa");
  await page.getByLabel("Email", { exact: true }).fill("lea.new@example.com");
  await page.getByLabel("Role in the wedding").fill("Witness");
  const tie = page.getByLabel("Family tie to the couple");
  const sister = await tie.locator('option[value="sibling:one"]').textContent();
  expect(sister).toMatch(/^Brother or sister of \S/);
  await tie.selectOption({ label: sister! });
  await page.getByLabel("Seating table").selectOption({ label: "Table 1" });
  await page.getByLabel("Notes (private to you)").fill("Arrives late");
  await page.getByLabel("Language override").selectOption("fr");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  const { data } = await seeded.owner
    .from("guests")
    .select("first_name, email, role, couple_tie, couple_tie_to, notes, locale, seating_table_id")
    .eq("id", seeded.guests.lea.id)
    .single();
  expect(data).toMatchObject({ first_name: "Léa", email: "lea.new@example.com", role: "Witness", couple_tie: "sibling", couple_tie_to: "one", notes: "Arrives late", locale: "fr" });
  expect(data?.seating_table_id).not.toBeNull();
});

test("a family tie is taken away from the record, and the role stays", async ({ page }) => {
  const seeded = await seed();
  const { error } = await seeded.owner.from("guests").update({ role: "Witness", couple_tie: "sibling", couple_tie_to: "one" }).eq("id", seeded.guests.lea.id);
  if (error) throw error;
  await open(page, seeded, "lea");
  const tie = page.getByLabel("Family tie to the couple");
  await expect(tie).toHaveValue("sibling:one");

  await tie.selectOption({ label: "None" });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  const { data } = await seeded.owner.from("guests").select("role, couple_tie, couple_tie_to").eq("id", seeded.guests.lea.id).single();
  expect(data).toEqual({ role: "Witness", couple_tie: null, couple_tie_to: null });

  await page.reload();
  await expect(page.getByLabel("Role in the wedding")).toHaveValue("Witness");
  await expect(tie).toHaveValue("");
});

test("the age is added from the top of the record", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "lea");
  await page.getByRole("button", { name: /Add age/ }).click();
  await page.getByLabel("Age", { exact: true }).fill("7");
  await page.getByLabel("Age", { exact: true }).press("Enter");
  await expect(page.getByText("7 years old")).toBeVisible();
  const { data } = await seeded.owner.from("guests").select("age_years").eq("id", seeded.guests.lea.id).single();
  expect(data?.age_years).toBe(7);
});

test("a guest is linked to their partner, the link shows and can be removed", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "lea");
  await page.getByPlaceholder("Type a name to search or add a partner…").fill("Hug");
  await page.getByRole("button", { name: /^Hugo/ }).click();
  await expect(page.getByRole("link", { name: "Hugo" })).toBeVisible();
  await expect(page.getByText("This guest already has a partner.")).toBeVisible();

  await page.getByRole("button", { name: "Remove link" }).click();
  await expect(page.getByText("No linked guests yet.")).toBeVisible();
  const { data } = await seeded.owner.from("guest_relationships").select("kind").eq("wedding_id", seeded.weddingId);
  expect(data).toEqual([]);
});

test("a new child is created from the record and linked to the guest", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "lea");
  await page.getByPlaceholder("Type a name to search or add a child…").fill("Tom Martin");
  await page.getByRole("button", { name: /as a new guest/ }).click();
  await page.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByRole("link", { name: "Tom Martin" })).toBeVisible();

  const { data: tom } = await seeded.owner.from("guests").select("id").eq("wedding_id", seeded.weddingId).eq("first_name", "Tom").single();
  const { data: link } = await seeded.owner.from("guest_relationships").select("from_guest, kind").eq("to_guest", tom!.id).single();
  expect(link).toEqual({ from_guest: seeded.guests.lea.id, kind: "parent_of" });
});

test("a guest added to a group shows it, and the guest can be removed from the list", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "hugo");
  await page.getByPlaceholder("Search groups or type to create…").fill("Climbing");
  await page.getByRole("button", { name: /Create .Climbing./ }).click();
  await expect(page.getByRole("button", { name: "Remove Climbing" })).toBeVisible();

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Remove guest" }).click();
  await expect(page).toHaveURL(/\/guests$/);
  const { data } = await seeded.owner.from("guests").select("id").eq("id", seeded.guests.hugo.id);
  expect(data).toEqual([]);
});

test("a guest with no phone can't be sent an SMS, and the record says why", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "lea");
  await expect(page.getByRole("button", { name: "SMS invite" })).toBeDisabled();
  await expect(page.getByText(/add a phone number for this guest/)).toBeVisible();
});

test("the record is titled with the guest's name", async ({ page }) => {
  const seeded = await seed();
  await open(page, seeded, "lea");
  await expect(page.getByRole("heading", { level: 1, name: "Lea Martin" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the list" }).click();
  await expect(page).toHaveURL(/\/guests$/);
});

test("a couple using Union in French reads the whole record in French", async ({ page, context }) => {
  const seeded = await seed();
  await context.addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);
  await open(page, seeded, "ines");
  await expect(page.getByText("Ne vient pas").first()).toBeVisible();
  for (const heading of ["Lien d'invitation", "Réponse", "Réponses aux formulaires", "Liens de parenté", "Coordonnées"]) {
    await expect(page.getByRole("heading", { level: 2, name: heading, exact: true })).toBeVisible();
  }
  await expect(page.getByLabel("Prénom", { exact: true })).toHaveValue("Ines");
  // Languages read as French words inside a French sentence.
  await expect(page.getByText(/sinon en anglais, la langue de votre mariage/)).toBeVisible();
  await expect(page.getByText(/sinon en English/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Enregistrer", exact: true })).toBeVisible();
  await expect(page.getByPlaceholder("Cherchez un groupe ou tapez pour le créer…")).toBeVisible();
  // None of the English the page used to carry.
  for (const english of ["Invitation link", "Form answers", "Relationships", "Save changes", "Remove guest"]) {
    await expect(page.getByText(english, { exact: true })).toHaveCount(0);
  }
});

test("the invite email is written in the guest's language, whatever the couple's", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("guests").update({ locale: "fr" }).eq("id", seeded.guests.lea.id);
  await open(page, seeded, "lea");
  const href = decodeURIComponent((await page.getByRole("link", { name: "Email invite" }).getAttribute("href"))!);
  expect(href).toMatch(/^mailto:lea-/);
  expect(href).toContain("Bonjour Lea");
  expect(href).toContain(`/guest/${seeded.guests.lea.token}`);
  expect(href).toContain("Maya & Daniel");
});

test("an SMS invite is previewed, edited and sent through the wedding's sender", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("weddings").update({ sms_sender: "Union" }).eq("id", seeded.weddingId);
  await seeded.owner.from("guests").update({ phone: "+33612345678" }).eq("id", seeded.guests.lea.id);
  let sent: { guestId?: string; message?: string } = {};
  await page.route("**/api/send-sms", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { recipient: "+33612345678" } });
  });
  await open(page, seeded, "lea");

  await page.getByRole("button", { name: "SMS invite" }).click();
  const dialog = page.getByRole("dialog", { name: "Send SMS invite" });
  await expect(dialog).toBeVisible();
  // Escape closes it without sending.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "SMS invite" }).click();
  const message = dialog.getByLabel("Message");
  await expect(message).toHaveValue(new RegExp(`/guest/${seeded.guests.lea.token}`));
  await message.fill("Hello Lea, your link is waiting");
  await dialog.getByRole("button", { name: "Confirm send" }).click();
  await expect(page.getByText("SMS sent to +33612345678.")).toBeVisible();
  expect(sent).toMatchObject({ guestId: seeded.guests.lea.id, message: "Hello Lea, your link is waiting" });
});

test("a failed SMS says why inside the dialog and keeps it open", async ({ page }) => {
  const seeded = await seed();
  await seeded.owner.from("weddings").update({ sms_sender: "Union" }).eq("id", seeded.weddingId);
  await seeded.owner.from("guests").update({ phone: "+33612345678" }).eq("id", seeded.guests.lea.id);
  await page.route("**/api/send-sms", (route) => route.fulfill({ status: 400, json: { error: "No Brevo key set" } }));
  await open(page, seeded, "lea");
  await page.getByRole("button", { name: "SMS invite" }).click();
  await page.getByRole("button", { name: "Confirm send" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("No Brevo key set");
});

test("the record shows a custom form answered by the guest and for the child they answer for", async ({ page }) => {
  const seeded = await seedWedding({
    customForms: [
      { key: "song", title: "Your song", perPerson: true, questions: [{ id: "q1", kind: "short", title: { en: "Which song?" }, required: false }] },
    ],
    household: [
      { key: "lea", firstName: "Lea" },
      { key: "tom", firstName: "Tom", relation: "parent_of" },
    ],
  });
  for (const [key, song] of [["lea", "Respect"], ["tom", "Baby Shark"]] as const) {
    const res = await seeded.owner.rpc("submit_form_response", {
      p_token: seeded.guests.lea.token,
      p_form_id: seeded.forms.song,
      p_for_guest_id: seeded.guests[key].id,
      p_answers: { q1: song },
    });
    if (res.error) throw res.error;
  }
  await open(page, seeded, "lea");
  const card = page.getByRole("article", { name: "Your song" });
  await expect(card).toContainText("1 of 1 answered");
  await expect(card).toContainText("Respect");
  await expect(card.getByRole("link", { name: "Tom" })).toBeVisible();
  await expect(card).toContainText("Baby Shark");
});
