import { expect, test, type Page } from "@playwright/test";
import { demoDate } from "./support/demoDate";

// The medallion template (Margot's iteration of the wedding page), on the
// `demo` guest link: no Supabase, so the whole page can be read and the reply
// driven at phone size. `?template=medallion` tries the look the way the
// organiser's "See an example" link does.

const DEMO = "/guest/demo?template=medallion";

/** Opens the demo page once React has taken it over (its buttons answer). */
async function open(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator(".mdl[data-ready]")).toBeAttached();
}

/** Contrast of an element's text on its own (opaque) background. */
function contrast(el: Element) {
  const lum = (color: string) =>
    (color.match(/\d+(\.\d+)?/g) ?? [])
      .slice(0, 3)
      .map((v) => Number(v) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const style = getComputedStyle(el);
  const [text, back] = [lum(style.color), lum(style.backgroundColor)];
  return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
}

test.describe("wedding page, medallion look (demo link)", () => {
  test("opens on the date and the medallion, not the envelope, and reads the whole page", async ({ page }) => {
    await open(page);

    // No envelope: the page opens on the date in figures and the medallion.
    await expect(page.getByRole("heading", { level: 1, name: /you have received an invitation/ })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: demoDate.figures })).toBeVisible();
    await expect(page.locator(".std-txt")).toHaveAttribute("aria-label", "Save the date");
    const card = page.getByLabel("Wedding invitation");
    await expect(card.getByRole("heading", { name: /Margot\s*&\s*Arthur/ })).toBeAttached();
    await expect(card).toContainText(demoDate.long);

    // The sections the bar links to, each with its content.
    const chips = page.getByRole("navigation", { name: "Sections" });
    for (const name of ["The invitation", "The weekend", "The venue", "What to wear", "Reply"]) {
      await expect(chips.getByRole("link", { name })).toBeVisible();
    }

    const weekend = page.locator("#s-weekend");
    await expect(weekend.getByRole("heading", { name: "The weekend" })).toBeAttached();
    await expect(weekend.getByRole("heading", { name: "The ceremony" })).toBeAttached();
    await expect(weekend.getByText("4:30 pm")).toBeAttached();

    await chips.getByRole("link", { name: "The venue" }).click();
    const venue = page.locator("#s-lieu");
    await expect(venue.getByRole("heading", { name: "The venue", exact: true })).toBeInViewport();
    await expect(venue.getByText("By train")).toBeVisible();
    await expect(venue.getByText("Hôtel des Platanes")).toBeVisible();
    // The venue's facts, written for this look.
    await expect(page.locator("#s-domaine").getByText("In the olive grove")).toBeAttached();

    await chips.getByRole("link", { name: "What to wear" }).click();
    const dress = page.locator("#s-tenue");
    await expect(dress.getByText("Garden elegant. The ceremony is on the grass")).toBeVisible();
    await expect(dress.getByRole("list", { name: "The wedding palette" }).getByRole("listitem")).toHaveCount(6);
    // A colour shows its name, never its code.
    await expect(dress.getByText("Sage", { exact: true })).toBeVisible();
    await expect(dress.locator(".dc-dabs").getByText(/^#/)).toHaveCount(0);
    await expect(dress.getByRole("heading", { name: "For her" })).toBeVisible();
    await dress.getByText("Are children welcome?").click();
    await expect(dress.getByText("Yes, gladly.")).toBeVisible();

    // The stamp carries the couple's names, not the prototype's.
    await chips.getByRole("link", { name: "Reply" }).click();
    const reply = page.locator("#s-reponse");
    await expect(reply.locator(".mdl-stamp-names")).toHaveText(/Margot\s*&\s*Arthur/);
    await expect(page.getByLabel("Countdown")).toContainText("before we raise our glasses");
  });

  test("replies from the postcard; the postcard and the dock then say the answer", async ({ page }) => {
    await open(page);
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Reply" }).click();
    const reply = page.locator("#s-reponse");
    await reply.getByRole("button", { name: "Declined" }).click();

    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
    await expect(rsvp.getByRole("heading", { name: "Anything else you would like us to know?" })).toBeVisible();
    await rsvp.getByRole("button", { name: "Send" }).click();
    await expect(rsvp.getByRole("heading", { name: "Thank you, Camille" })).toBeVisible();
    await rsvp.getByRole("button", { name: "Back to the invitation" }).click();
    await expect(rsvp).toBeHidden();

    await expect(reply.getByText("We'll miss you")).toBeVisible();
    await expect(reply.getByText("Thank you for letting us know.")).toBeVisible();
    // The dock steps aside while the reply itself is on screen; elsewhere it says the answer.
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "The venue" }).click();
    const dock = page.locator("#dock");
    await expect(dock).toContainText("You're not coming");
    await dock.getByRole("button", { name: "Change my mind" }).click();
    await expect(rsvp).toBeVisible();
  });

  test("the reply form's main buttons can be read at every step (WCAG AA contrast)", async ({ page }) => {
    await open(page);
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Reply" }).click();
    await page.locator("#s-reponse").getByRole("button", { name: "Attending", exact: true }).click();

    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
    const expectReadable = async (name: string) => {
      const button = rsvp.getByRole("button", { name, exact: true });
      await expect(button).toBeVisible();
      // Polled: the button's background eases in and out of its hover colour.
      await expect
        .poll(() => button.evaluate(contrast), { message: `contrast of "${name}"` })
        .toBeGreaterThanOrEqual(4.5);
      return button;
    };
    await (await expectReadable("OK")).click();
    await expect(rsvp.getByRole("heading", { name: "Anything else you would like us to know?" })).toBeVisible();
    await (await expectReadable("OK")).click();
    await (await expectReadable("Send")).click();
    await expectReadable("Back to the invitation");
  });

  test("adds the weekend to a calendar from the medallion's own sheet", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Add to my calendar" }).first().click();
    const sheet = page.getByRole("dialog", { name: "In my calendar" });
    await expect(sheet.getByRole("checkbox")).toHaveCount(3);
    await expect(sheet.getByRole("button", { name: /\.ics|calendar/i }).first()).toBeEnabled();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
  });

  test("still reads, with no motion, for a guest who asks for less", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await open(page);
    // Without motion the card is shown at once and the weekend is a plain section.
    await expect(page.getByLabel("Wedding invitation")).toBeVisible();
    await expect(page.locator("#s-weekend")).not.toHaveClass(/hw-anchor/);
    await expect(page.locator(".rt-carx")).toHaveCount(1);
    await expect(page.locator(".rt-carx").first()).toBeHidden();
    await context.close();
  });

  test("with motion, the weekend rides the road inside the opening", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
    const page = await context.newPage();
    await open(page);
    await expect(page.locator("#s-date")).toHaveClass(/hw-on/);
    await expect(page.locator("#s-date #s-weekend")).toHaveClass(/hw-anchor/);
    // One station per moment, and the car on both stretches of road.
    await expect(page.locator(".hw .hw-st")).toHaveCount(3);
    await expect(page.locator(".rt-carx")).toHaveCount(2);
    await context.close();
  });
});
