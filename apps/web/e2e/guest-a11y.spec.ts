import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Accessibility of what a guest reads and answers, in the page's three looks:
// contrast, names and roles by axe (WCAG 2 A and AA). On the `demo` guest
// link, at phone size, without Supabase.

async function check(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // Experimental in axe, for buttons whose words differ from their name. The
    // faire-part is one big button named "Turn the card over": what it holds
    // is the invitation, not the button's label.
    .disableRules(["label-content-name-mismatch"])
    .analyze();
  expect.soft(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`)), where).toEqual([]);
}

const looks: [string, string, (page: Page) => Promise<void>][] = [
  ["envelope", "/guest/demo", async (page) => {
    await page.getByRole("button", { name: "See the rest" }).click();
    await expect(page.getByRole("region", { name: "Your reply", exact: true })).toBeVisible();
  }],
  ["medallion", "/guest/demo?template=medallion", (page) => expect(page.locator(".mdl[data-ready]")).toBeAttached()],
  ["card", "/guest/demo?template=carton", (page) => expect(page.locator(".ctn[data-ready]")).toBeAttached()],
];

test("no accessibility fault: the invitation in its envelope", async ({ page }) => {
  await page.goto("/guest/demo");
  await expect(page.getByRole("button", { name: "See the rest" })).toBeVisible();
  await check(page, "the invitation");
});

for (const [look, path, ready] of looks)
  test(`no accessibility fault: ${look} look, the page and every step of the reply`, async ({ page }) => {
    await page.goto(path);
    await ready(page);
    await check(page, "the page before the reply");

    const answer = page.getByRole("button", { name: "Attending", exact: true });
    await answer.first().click();
    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
    await expect(rsvp).toBeVisible();
    const back = rsvp.getByRole("button", { name: "Back to the invitation" });
    const next = rsvp.getByRole("button", { name: /^(OK|Send)$/ });
    for (let step = 1; !(await back.isVisible()); step++) {
      const heading = (await rsvp.getByRole("heading").first().textContent()) ?? "";
      await check(page, `reply, step ${step}: ${heading}`);
      if (await next.isVisible()) await next.click();
      else await rsvp.getByRole("button", { name: "Attending", exact: true }).click();
      await expect(rsvp.getByRole("heading").first()).not.toHaveText(heading);
    }
    await check(page, "the thanks");
    await back.click();
    await expect(rsvp).toBeHidden();
    await check(page, "the page once replied");
  });
