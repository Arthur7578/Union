import { expect, test } from "@playwright/test";

test("sign-in asks for an email before sending a code", async ({ page }) => {
  await page.goto("/sign-in");
  const email = page.getByRole("textbox", { name: "Email address" });
  const send = page.getByRole("button", { name: "Email me a code" });

  await expect(send).toBeDisabled();
  await email.fill("guest@example.com");
  await expect(send).toBeEnabled();
});

test("asking for a code too soon counts down, then lets you ask again", async ({ page }) => {
  await page.clock.install();
  await page.route("**/auth/v1/otp**", (route) =>
    route.fulfill({
      status: 429,
      headers: { "access-control-allow-origin": "*" },
      json: {
        code: 429,
        error_code: "over_email_send_rate_limit",
        msg: "For security purposes, you can only request this after 40 seconds.",
      },
    }),
  );
  await page.goto("/sign-in");
  const email = page.getByRole("textbox", { name: "Email address" });
  const send = page.getByRole("button", { name: "Email me a code" });
  const timer = page.getByRole("timer");
  await email.fill("guest@example.com");
  await send.click();

  await expect(timer).toHaveText(/^You can ask for a new code in (40|3\d) seconds\.$/);
  await expect(send).toBeDisabled();
  await page.clock.fastForward(20_000);
  await expect(timer).toHaveText(/in (20|1\d) seconds\.$/);

  // Only that address has to wait.
  await email.fill("other@example.com");
  await expect(timer).toBeHidden();
  await expect(send).toBeEnabled();
  await email.fill("guest@example.com");
  await expect(send).toBeDisabled();

  await page.clock.fastForward(20_000);
  await expect(timer).toBeHidden();
  await expect(send).toBeEnabled();
});

test("resending the code shows it is leaving, then that it left", async ({ page }) => {
  await page.clock.install();
  let sent = 0;
  let letGo = () => {};
  await page.route("**/auth/v1/otp**", async (route) => {
    sent += 1;
    if (sent === 2) await new Promise<void>((resolve) => (letGo = resolve));
    await route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: {} });
  });
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email address" }).fill("guest@example.com");
  await page.getByRole("button", { name: "Email me a code" }).click();

  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
  // Nothing is being verified meanwhile.
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect.poll(() => sent).toBe(2);
  letGo();

  const confirmation = page.getByRole("button", { name: "New code sent" });
  await expect(confirmation).toBeDisabled();
  await page.clock.fastForward(5_000);
  await expect(page.getByRole("button", { name: "Resend code" })).toBeEnabled();
  expect(sent).toBe(2);
});

test("the offline fallback page renders", async ({ page }) => {
  await page.goto("/offline");
  await expect(page.getByRole("heading", { level: 1, name: "You're offline" })).toBeVisible();
});

test("an unknown guest link says so and offers the demo", async ({ page }) => {
  await page.goto("/guest/not-a-real-token");
  await expect(page.getByRole("heading", { name: "Invitation not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View demo experience" })).toHaveAttribute(
    "href",
    "/guest/demo",
  );
});
