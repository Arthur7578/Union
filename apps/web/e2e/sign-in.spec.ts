import { expect, test, type Page } from "@playwright/test";
import { seedWedding } from "./support/seed";

/**
 * Signing in with an emailed code, through the real form: the email goes to
 * the local Supabase mailbox (Mailpit), the test reads the code there. There
 * is no captcha locally (supabase/config.toml); production's captcha is
 * checked as configuration by e2e-prod/captcha.spec.ts.
 */

const mailpit = (process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324").replace(/\/$/, "");

type MailpitMessage = { ID: string; Subject: string; To: Array<{ Address: string }> };

/** The latest messages in the local mailbox (Mailpit's API). */
async function latestMessages(): Promise<MailpitMessage[]> {
  const res = await fetch(`${mailpit}/api/v1/messages?limit=50`);
  if (!res.ok) throw new Error(`Mailpit answered ${res.status} at ${mailpit}/api/v1/messages`);
  return ((await res.json()) as { messages: MailpitMessage[] }).messages ?? [];
}

/** The 8-digit sign-in code emailed to `email`: from the subject
 *  ("<code> is your Union sign-in code"), else from the email's text. */
async function codeSentTo(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const mine = (await latestMessages()).filter((m) =>
      m.To.some((to) => to.Address.toLowerCase() === email.toLowerCase()),
    );
    for (const m of mine) {
      const inSubject = m.Subject.match(/\b(\d{8})\b/)?.[1];
      if (inSubject) return inSubject;
      const body = await (await fetch(`${mailpit}/api/v1/message/${m.ID}`)).json();
      const inText = `${body.Text ?? ""} ${body.HTML ?? ""}`.match(/\b(\d{8})\b/)?.[1];
      if (inText) return inText;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  const seen = (await latestMessages()).slice(0, 5).map((m) => `${m.To.map((t) => t.Address).join(",")}: ${m.Subject}`);
  throw new Error(`No 8-digit code reached ${email} in Mailpit (${mailpit}). Latest messages: ${JSON.stringify(seen)}`);
}

/** Fill the email, ask for a code, and wait until the form asks for it. */
async function requestCode(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  // The code field only shows once Supabase accepted to send the email; if
  // it refused, the form's error text is what this assertion prints.
  await expect(page.getByLabel("8-digit code")).toBeVisible();
}

test("an organiser signs in with the code emailed to them and reaches their wedding", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });

  await requestCode(page, seeded.ownerEmail);
  await page.getByLabel("8-digit code").fill(await codeSentTo(seeded.ownerEmail));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  // Their only wedding opens by itself: nothing to choose (#262).
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
});

test("a wrong code keeps the organiser on the sign-in page", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });

  await requestCode(page, seeded.ownerEmail);
  const real = await codeSentTo(seeded.ownerEmail);

  await page.getByLabel("8-digit code").fill(real === "00000000" ? "11111111" : "00000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByLabel("8-digit code")).toBeVisible();
});
