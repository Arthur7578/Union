import { expect, test } from "./support/organiser";

// The reply as the couple set it: the order of its answers, and, for a look
// that speaks for itself, its sentences. Both are saved in their own place.

const FORM = "form-rsvp";

type Tables = Record<string, Array<Record<string, unknown>>>;

function setUp(tables: Tables, template: string, rsvp_copy: object = {}) {
  tables.weddings[0].allow_rsvp_maybe = true;
  tables.guest_pages = [{ wedding_id: tables.weddings[0].id, template, look_words: { carton: { kept: { en: "Kept" } } } }];
  tables.forms.push({
    id: FORM, wedding_id: tables.weddings[0].id, title: "RSVP", kind: "rsvp", purpose: "primary", published: true, per_person: false,
    opens_at: null, closes_at: null, questions: [], rsvp_copy, guest_copy: {}, created_at: "2026-10-01T10:00:00Z",
  });
}

test("the couple changes the order of the answers, and each keeps its words", async ({ page, supabase }) => {
  setUp(supabase.tables as Tables, "classic", { label_declined: { en: "Can't make it" } });
  await page.goto(`/guests/forms/${FORM}`);
  const order = page.getByRole("list", { name: "Order of the answers" }).getByRole("listitem");
  await expect(order).toHaveText([/Attending/, /Not sure/, /Can't make it/]);
  const place = page.getByRole("group", { name: "Place of the answer “Can't make it”" });
  // Last already: no way further down.
  await expect(place.getByRole("button", { name: "Move down" })).toBeDisabled();
  await place.getByRole("button", { name: "Move up" }).click();
  await expect(order).toHaveText([/Attending/, /Can't make it/, /Not sure/]);
  await place.getByRole("button", { name: "Move up" }).click();
  await expect(order).toHaveText([/Can't make it/, /Attending/, /Not sure/]);

  await page.getByRole("button", { name: /^Save/ }).first().click();
  await expect
    .poll(() => supabase.tables.forms[0].rsvp_copy)
    .toMatchObject({ answer_order: ["declined", "attending", "maybe"], label_declined: { en: "Can't make it" } });
  await page.reload();
  await expect(order).toHaveText([/Can't make it/, /Attending/, /Not sure/]);
});

test("with Provence, the form shows the drawing's answers and leads to its other sentences", async ({ page, supabase }) => {
  setUp(supabase.tables as Tables, "provence");
  await page.goto(`/guests/forms/${FORM}`);
  await expect(page.getByPlaceholder("Yes, with joy!")).toBeVisible();
  await expect(page.getByPlaceholder("So, will you join us?")).toBeVisible();
  await page.getByRole("link", { name: "The drawing's sentences" }).click();

  const reply = page.getByRole("region", { name: "Arriving and replying" });
  const yes = reply.getByLabel("After a yes, the title");
  await expect(yes).toHaveAttribute("placeholder", "We can’t wait to see you!");
  await yes.fill("Hooray!");
  await reply.getByRole("button", { name: /^Save/ }).click();
  await expect
    .poll(() => supabase.tables.guest_pages[0].look_words)
    .toEqual({ carton: { kept: { en: "Kept" } }, provence: { yes_title: { en: "Hooray!" } } });

  // Emptied, it goes back to the drawing's own sentence.
  await yes.fill("");
  await reply.getByRole("button", { name: /^Save/ }).click();
  await expect.poll(() => supabase.tables.guest_pages[0].look_words).toEqual({ carton: { kept: { en: "Kept" } }, provence: {} });
});

test("the guest page's own screen lists the drawing's sentences only for a look that has some", async ({ page, supabase }) => {
  setUp(supabase.tables as Tables, "provence");
  await page.goto("/guests/modules");
  await page.getByRole("link", { name: /The drawing's sentences/ }).click();
  await expect(page.getByRole("region", { name: "The welcome" }).getByLabel("First screen, at the top")).toHaveAttribute("placeholder", /Come with us/);

  supabase.tables.guest_pages[0].template = "classic";
  await page.goto("/guests/modules");
  await expect(page.getByRole("group", { name: "The venue" }).or(page.getByRole("link", { name: /FAQ|Questions/ })).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /The drawing's sentences/ })).toHaveCount(0);
});
