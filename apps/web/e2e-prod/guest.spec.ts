import { expect, test, type Frame, type Page } from "@playwright/test";
import { driveToTheGate, openReplyCard } from "../e2e/support/provence";
import { need, prodEnv } from "./support/env";

/**
 * A guest opening their links in production, on a phone, through the real
 * envelope animation. Read-only: nothing is answered or saved.
 *
 * Provence, Margot and Arthur's own look, has no envelope: it is a drawing in
 * its own frame, driven to the gate where the reply card waits.
 */

const env = prodEnv();

const provence = (page: Page) => page.locator("iframe.prov-page");
/** Whether Provence takes replies now: before they open and once they close, the card stays in the glove box. */
const takesReplies = (frame: Frame) =>
  frame.evaluate(() => (window as unknown as { ProvenceUnion: { ferme(): string | null } }).ProvenceUnion.ferme() === null);

test("a guest opens their link, the envelope, and reaches their reply", async ({ page }) => {
  const failures: string[] = [];
  page.on("response", (res) => {
    if (res.url().startsWith(env.supabaseUrl) && res.status() >= 400) failures.push(`${new URL(res.url()).pathname} → ${res.status()}`);
  });
  await page.goto(`/guest/${need("PROD_CHECK_GUEST_TOKEN")}`);

  const reply = page.getByRole("region", { name: "Your reply", exact: true });
  await expect(reply.or(page.getByRole("button", { name: "Open the envelope" })).or(provence(page)).first()).toBeVisible();
  if (await provence(page).isVisible()) {
    const frame = await driveToTheGate(page);
    if (await takesReplies(frame)) await expect((await openReplyCard(frame)).getByRole("radio").first()).toBeVisible();
    expect(failures).toEqual([]);
    return;
  }

  // A guest who already went past the welcome lands on the wedding page
  // directly. Otherwise the faire-part ends on "See the rest" when the page
  // has parts to read, or on "Respond to the invitation" alone, which opens
  // the RSVP: closed here, so nothing is answered.
  if (await page.getByRole("button", { name: "Open the envelope" }).isVisible()) {
    await page.getByRole("button", { name: "Open the envelope" }).tap();
    const seeRest = page.getByRole("button", { name: "See the rest" });
    const respond = page.getByRole("button", { name: "Respond to the invitation" });
    await expect(seeRest.or(respond).first()).toBeVisible();
    if (await seeRest.isVisible()) await seeRest.tap();
    else {
      await respond.tap();
      await page.getByRole("dialog").getByRole("button", { name: "Close" }).tap();
    }
  }
  await expect(reply).toBeVisible();
  expect(failures).toEqual([]);
});

test("a guest opens the group link, reads the page, and reaches the name step", async ({ page }) => {
  await page.goto(`/join/${need("PROD_CHECK_JOIN_CODE")}`);
  // The classic look opens on the envelope, the others on their own cover.
  // "See the rest" leads to the page; "Respond", alone when the page has no
  // part to read, straight to the name step. A database that does not send
  // the page yet asks the name at once.
  const envelope = page.getByRole("button", { name: "Open the envelope" });
  const findMine = page.getByRole("button", { name: "Find my invitation" });
  const nameStep = page.getByRole("heading", { name: "Find your invitation" });
  await expect(envelope.or(findMine).or(nameStep).or(provence(page)).first()).toBeVisible();
  if (await provence(page).isVisible()) {
    const frame = await driveToTheGate(page);
    if (!(await takesReplies(frame))) return;
    // Any answer: nobody is known yet, so it leads to the name step and saves nothing.
    const card = await openReplyCard(frame);
    await card.getByRole("radio").first().click();
    await card.getByRole("button", { name: /^Continue/ }).click();
    await expect(nameStep).toBeVisible();
    return;
  }
  if (await envelope.isVisible()) {
    await envelope.tap();
    const seeRest = page.getByRole("button", { name: "See the rest" });
    const respond = page.getByRole("button", { name: "Respond to the invitation" });
    await expect(seeRest.or(respond).first()).toBeVisible();
    await (((await seeRest.isVisible()) ? seeRest : respond).tap());
    await expect(findMine.or(nameStep).first()).toBeVisible();
  }
  if (!(await nameStep.isVisible())) await findMine.tap();
  await expect(nameStep).toBeVisible();
});
