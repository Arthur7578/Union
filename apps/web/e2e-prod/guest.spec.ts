import { expect, test } from "@playwright/test";
import { need, prodEnv } from "./support/env";

/**
 * A guest opening their links in production, on a phone, through the real
 * envelope animation. Read-only: nothing is answered or saved.
 */

const env = prodEnv();

test("a guest opens their link, the envelope, and reaches their reply", async ({ page }) => {
  const failures: string[] = [];
  page.on("response", (res) => {
    if (res.url().startsWith(env.supabaseUrl) && res.status() >= 400) failures.push(`${new URL(res.url()).pathname} → ${res.status()}`);
  });
  await page.goto(`/guest/${need("PROD_CHECK_GUEST_TOKEN")}`);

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
  await expect(page.getByRole("region", { name: "Your reply", exact: true })).toBeVisible();
  expect(failures).toEqual([]);
});

test("a guest opens the group link and reaches the name step", async ({ page }) => {
  await page.goto(`/join/${need("PROD_CHECK_JOIN_CODE")}`);
  // Only the classic look opens on the envelope; the others ask the name at once.
  const envelope = page.getByRole("button", { name: "Open the envelope" });
  const nameStep = page.getByRole("heading", { name: "Find your invitation" });
  await expect(envelope.or(nameStep).first()).toBeVisible();
  if (await envelope.isVisible()) {
    await envelope.tap();
    await page.getByRole("button", { name: "Respond to the invitation" }).tap();
  }
  await expect(nameStep).toBeVisible();
});
