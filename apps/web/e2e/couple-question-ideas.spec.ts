import { expect, test } from "./support/organiser";

// Ready-made questions in the form builder: one tap adds the question,
// written in both languages, and the couple saves it like their own.

const FORM = "form-rsvp";

test("the couple adds ready-made questions to their RSVP and saves them", async ({ page, supabase }) => {
  supabase.tables.forms.push({
    id: FORM,
    wedding_id: supabase.tables.weddings[0].id,
    title: "RSVP",
    kind: "rsvp",
    purpose: "primary",
    published: true,
    per_person: false,
    opens_at: null,
    closes_at: null,
    questions: [],
    rsvp_copy: {},
    guest_copy: {},
    created_at: "2026-10-01T10:00:00Z",
  });
  await page.goto(`/guests/forms/${FORM}`);
  const ideas = page.getByRole("group", { name: "Ready-made questions" });
  // A one-day wedding isn't asked which days.
  await expect(ideas.getByRole("button", { name: "Which days will you be there?" })).toHaveCount(0);
  await ideas.getByRole("button", { name: "How are you coming?" }).click();
  await ideas.getByRole("button", { name: "Which song will get you dancing?" }).click();
  // Asked once: no longer offered.
  await expect(ideas.getByRole("button", { name: "How are you coming?" })).toHaveCount(0);
  await expect(page.getByPlaceholder("Question title (English)").first()).toHaveValue("How are you coming?");

  await page.getByRole("button", { name: /^Save/ }).first().click();
  await expect
    .poll(() => supabase.tables.forms[0].questions)
    .toMatchObject([
      { kind: "single", title: { fr: "Comment venez-vous ?", en: "How are you coming?" }, required: false },
      { kind: "short", title: { fr: "La chanson qui vous fera danser ?" } },
    ]);
});
