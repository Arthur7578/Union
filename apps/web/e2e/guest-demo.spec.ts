import { expect, test } from "@playwright/test";

// The `demo` guest link serves a built-in invitation without touching
// Supabase, so the guest's whole journey can be driven in a real browser with
// no seeded data.

test.describe("guest portal (demo link)", () => {
  test("opens the invitation, then answers the RSVP", async ({ page }) => {
    await page.goto("/guest/demo");
    await expect(
      page.getByRole("heading", { level: 1, name: /you have received an invitation/ }),
    ).toBeVisible();

    // The demo page has parts to read: the faire-part offers "See the rest"
    // and "Reply right away"; replying opens the RSVP.
    await page.getByRole("button", { name: "Reply right away" }).click();
    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
    await expect(
      rsvp.getByRole("heading", { name: "Arthur, will you join us?" }),
    ).toBeVisible();

    await rsvp.getByRole("button", { name: "Attending" }).click();
    await expect(
      rsvp.getByRole("heading", { name: "Any dietary restrictions or allergies?" }),
    ).toBeVisible();
    await rsvp.getByRole("textbox").fill("Vegetarian");
    await rsvp.getByRole("button", { name: "OK" }).click();

    await expect(
      rsvp.getByRole("heading", { name: "Anything else you would like us to know?" }),
    ).toBeVisible();
    await rsvp.getByRole("button", { name: "OK" }).click();

    await expect(
      rsvp.getByRole("heading", { name: "Will Guinevere join us?" }),
    ).toBeVisible();
    await rsvp.getByRole("button", { name: "Attending", exact: true }).click();

    // A companion who comes is asked her own questions before the reply goes.
    await expect(rsvp.getByText("For Guinevere · Optional")).toBeVisible();
    await rsvp.getByRole("button", { name: "OK" }).click();
    await expect(
      rsvp.getByRole("heading", { name: "Anything else you would like us to know?" }),
    ).toBeVisible();
    await rsvp.getByRole("button", { name: "Send" }).click();

    await expect(
      rsvp.getByRole("heading", { name: "See you soon, Arthur!" }),
    ).toBeVisible();
    await rsvp.getByRole("button", { name: "Back to the invitation" }).click();
    await expect(rsvp).toBeHidden();
  });

  test("declining skips the questions meant for guests who come", async ({ page }) => {
    await page.goto("/guest/demo");
    // The demo page has parts to read: the faire-part offers "See the rest"
    // and "Reply right away"; replying opens the RSVP.
    await page.getByRole("button", { name: "Reply right away" }).click();
    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });

    await rsvp.getByRole("button", { name: "Declined" }).click();

    // Straight to the closing message: no dietary question, no companion.
    await expect(
      rsvp.getByRole("heading", { name: "Anything else you would like us to know?" }),
    ).toBeVisible();
    await expect(
      rsvp.getByRole("heading", { name: "Any dietary restrictions or allergies?" }),
    ).toHaveCount(0);
    await expect(rsvp.getByRole("button", { name: "Send" })).toBeVisible();
  });

  test("shows the wedding page's parts", async ({ page }) => {
    await page.goto("/guest/demo");
    // "See the rest" on the invitation enters the wedding page, no RSVP on top.
    await page.getByRole("button", { name: "See the rest" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await expect(page.getByText("Demo mode — your replies are simulated.")).toBeVisible();
    for (const name of ["Our word", "The programme", "The venue", "Carpool", "What to wear", "Questions", "Your reply"]) {
      await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
    }
    await expect(
      page.getByRole("region", { name: "The venue", exact: true }).getByRole("link", { name: "Google Maps" }),
    ).toHaveAttribute("href", /google\.com\/maps/);
  });

  test("paints the dress code's palette, one stroke per colour, named under it", async ({ page }) => {
    await page.goto("/guest/demo");
    await page.getByRole("button", { name: "See the rest" }).click();

    const palette = page
      .getByRole("region", { name: "What to wear", exact: true })
      .getByRole("list", { name: "The palette" });
    const swatches = palette.getByRole("listitem");
    await expect(swatches).toHaveCount(6);
    // Each colour is a painted SVG stroke, hidden from screen readers, with its
    // name as text; a two-word name is set on two lines, as on the board.
    const brushes = palette.locator("svg.wp-brush[aria-hidden='true']");
    await expect(brushes).toHaveCount(6);
    // Opaque matte paint on paper: lit from the top left, no drop shadow, and
    // every swatch has its own hand-painted outline.
    await expect(brushes.locator("feDiffuseLighting")).toHaveCount(6);
    await expect(brushes.locator("feDropShadow")).toHaveCount(0);
    const outlines = await brushes.locator("mask path").evaluateAll((els) => els.map((el) => el.getAttribute("d")));
    expect(new Set(outlines).size).toBe(6);
    await expect(swatches).toHaveText(["Sage", "Olive", "Dusty blue", "Lavender grey", "Lilac", "Ivory"]);
    const blue = swatches.nth(2).locator(".wp-swatch-name > span");
    await expect(blue).toHaveCount(2);
    const [first, second] = [await blue.nth(0).boundingBox(), await blue.nth(1).boundingBox()];
    expect(second!.y).toBeGreaterThan(first!.y);
    // Six colours: two rows of three.
    const tops = await swatches.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(2);
  });

  test("switches language to French", async ({ page }) => {
    await page.goto("/guest/demo");
    await page.getByRole("button", { name: "FR" }).first().click();

    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(
      page.getByRole("heading", { level: 1, name: /tu as reçu une invitation/ }),
    ).toBeVisible();
  });
});
