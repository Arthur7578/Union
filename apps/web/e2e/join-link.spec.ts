import { expect, test, type Page } from "@playwright/test";
import { seedWedding, type Seeded } from "./support/seed";
import { driveToTheGate, reply } from "./support/provence";

/**
 * The group link (/join/[code]) the couple shares in a group chat: a guest
 * reads the wedding page without saying who they are, then types their first
 * name to reply and goes on in their own space. Signed-out visitors can reach no table (migration
 * 20261125120000_anon_least_privilege), so this checks the whole flow still
 * works through its RPCs alone. Phone size, since that is how guests open it.
 */

test.use({ viewport: { width: 390, height: 844 } });

async function joinCode(seeded: Seeded, mode: "light" | "secure") {
  const { data, error } = await seeded.owner
    .from("weddings")
    .update({ guest_join_auth_mode: mode })
    .eq("id", seeded.weddingId)
    .select("join_code")
    .single();
  if (error) throw error;
  return data.join_code as string;
}

/** Under the classic look, the group link opens on the invitation's welcome first. */
async function openJoinLink(page: Page, code: string) {
  await page.goto(`/join/${code}`);
  await page.getByRole("button", { name: "Respond to the invitation" }).click();
  await expect(page.getByRole("heading", { name: "Find your invitation" })).toBeVisible();
}

async function typeFirstName(page: Page, name: string) {
  await page.getByLabel("First name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
}

test("with the name-only link, a guest types their first name and lands on their invitation", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const code = await joinCode(seeded, "light");

  await openJoinLink(page, code);
  await typeFirstName(page, "Lea");

  await expect(page).toHaveURL(new RegExp(`/guest/${seeded.guests.lea.token}$`));
  // "Respond" carries through: with no part to read, her RSVP opens, in her name.
  const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
  await expect(rsvp.getByRole("heading", { level: 2, name: "Lea, will you join us?" })).toBeVisible();
});

test("provence: the group link opens Margot and Arthur's page, in the visitor's language, and its reply card asks the name first", async ({ page }) => {
  const seeded = await seedWedding({
    programme: [{ day: "2027-06-12", title: { en: "Ceremony under the oak" } }],
    rsvpQuestions: [{ id: "song", kind: "short", title: { en: "Which song gets you dancing?" }, required: false }],
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });
  const code = await joinCode(seeded, "light");
  const look = await seeded.owner.from("guest_pages").upsert({ wedding_id: seeded.weddingId, template: "provence" });
  if (look.error) throw look.error;
  await page.goto(`/join/${code}`);
  const frame = await driveToTheGate(page);
  const card = await reply(frame, "Yes, with joy");
  // Closing the name step gives the card back, and the same answer can be sent again.
  await expect(page.getByRole("heading", { name: "Find your invitation" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await card.getByRole("button", { name: "Continue" }).click();
  await typeFirstName(page, "Lea");
  await expect(page).toHaveURL(new RegExp(`/guest/${seeded.guests.lea.token}$`));
  await expect(page.getByRole("dialog", { name: "Attendance RSVP" }).getByRole("heading", { level: 2, name: /Which song/ })).toBeVisible();
});

const LOOKS = [
  { template: "classic", root: ".gh" },
  { template: "medallion", root: ".mdl" },
  { template: "carton", root: ".ctn" },
] as const;

/** A wedding with a page to read, in one look, behind a name-only link. */
async function seedPage(template: (typeof LOOKS)[number]["template"], rsvp?: "attending") {
  const seeded = await seedWedding({
    programme: [{ day: "2027-06-12", title: { en: "Ceremony under the oak" } }],
    rsvpQuestions: [{ id: "song", kind: "short", title: { en: "Which song gets you dancing?" }, required: false }],
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false, rsvp }],
  });
  const code = await joinCode(seeded, "light");
  const look = await seeded.owner
    .from("guest_pages")
    .upsert({ wedding_id: seeded.weddingId, template, welcome: { en: "Our word to everyone." } });
  if (look.error) throw look.error;
  return { seeded, code };
}

/** Opens the group link and gets past the envelope, for the look that has one. */
async function openPage(page: Page, code: string, { template, root }: (typeof LOOKS)[number]) {
  await page.goto(`/join/${code}`);
  if (template === "classic") await page.getByRole("button", { name: "See the rest" }).click();
  else await expect(page.locator(".fp-root")).toHaveCount(0);
  await expect(page.locator(root)).toBeVisible();
}

for (const look of LOOKS) {
  test(`${look.template}: the group link presents the wedding first, and asks the name only to reply`, async ({ page }) => {
    const { seeded, code } = await seedPage(look.template);
    await openPage(page, code, look);

    // The page itself, and nobody's name asked or shown.
    // (The medallion has no place for the couple's word.)
    if (look.template !== "medallion") await expect(page.locator(look.root)).toContainText("Our word to everyone.");
    await expect(page.locator(look.root)).toContainText("Ceremony under the oak");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("Lea");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    // Answering asks who is answering; closing goes back to the page.
    const attending = page.getByRole("button", { name: "Attending", exact: true });
    await attending.click();
    await expect(page.getByRole("heading", { name: "Find your invitation" })).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page).toHaveURL(new RegExp(`/join/${code}$`));

    // Then the guest's own space, on what follows the answer already given.
    await attending.click();
    await typeFirstName(page, "Lea");
    await expect(page).toHaveURL(new RegExp(`/guest/${seeded.guests.lea.token}$`));
    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
    await expect(rsvp.getByRole("heading", { level: 2, name: /Which song gets you dancing/ })).toBeVisible();
  });

  test(`${look.template}: a guest who has replied finds their own space from the group link`, async ({ page }) => {
    const { seeded, code } = await seedPage(look.template, "attending");
    await openPage(page, code, look);

    await page.getByRole("button", { name: "Find my invitation" }).click();
    await typeFirstName(page, "Lea");
    await expect(page).toHaveURL(new RegExp(`/guest/${seeded.guests.lea.token}$`));
    await expect(page.locator(look.root)).toBeVisible();
    // Their own space: their answer, and no door for strangers any more.
    await expect(page.locator("#gh-reply, #s-reponse")).toContainText("Attending");
    await expect(page.getByRole("button", { name: "Find my invitation" })).toHaveCount(0);
  });
}

test("with replies closed, the group link still shows the page and the way to one's own space", async ({ page }) => {
  const { seeded, code } = await seedPage("classic");
  const closed = await seeded.owner.from("forms").update({ closes_at: "2020-01-01T00:00:00Z" }).eq("id", seeded.forms.rsvp);
  if (closed.error) throw closed.error;
  await openPage(page, code, LOOKS[0]);

  await expect(page.getByRole("button", { name: "Attending", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Find my invitation" }).click();
  await expect(page.getByRole("heading", { name: "Find your invitation" })).toBeVisible();
});

test("a name the couple didn't invite opens nothing", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const code = await joinCode(seeded, "light");

  await openJoinLink(page, code);
  await typeFirstName(page, "Intruder");

  await expect(page.getByRole("heading", { name: "We couldn't find your invitation" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/join/${code}$`));
});

test("with the secure link, a matching name only leads to the email step", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const code = await joinCode(seeded, "secure");

  await openJoinLink(page, code);
  await typeFirstName(page, "Lea");

  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/join/${code}$`));
});
