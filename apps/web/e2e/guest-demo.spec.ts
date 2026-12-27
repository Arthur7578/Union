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
      rsvp.getByRole("heading", { name: "Claire, will you join us?" }),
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
      rsvp.getByRole("heading", { name: "Will Laurent join us?" }),
    ).toBeVisible();
    await rsvp.getByRole("button", { name: "Attending", exact: true }).click();

    // A companion who comes is asked their own questions before the reply goes.
    await expect(rsvp.getByText("For Laurent · Optional")).toBeVisible();
    await rsvp.getByRole("button", { name: "OK" }).click();
    await expect(
      rsvp.getByRole("heading", { name: "Anything else you would like us to know?" }),
    ).toBeVisible();
    await rsvp.getByRole("button", { name: "Send" }).click();

    await expect(
      rsvp.getByRole("heading", { name: "See you soon, Claire!" }),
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

  test("keeps the fine grain by default, and asks for no cotton board", async ({ page }) => {
    const cotton: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/paper/cotton.webp")) cotton.push(r.url());
    });
    await page.goto("/guest/demo");
    await expect(page.locator("[data-paper]")).toHaveAttribute("data-paper", "grain");
    const wall = await page.locator(".fp-root .stage .grain").evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(wall).toContain("feTurbulence");
    await page.getByRole("button", { name: "See the rest" }).click();
    await expect(page.getByRole("region", { name: "Our word", exact: true })).toBeVisible();
    const sheet = await page.locator(".gh").first().evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
    expect(sheet).toContain("feTurbulence");
    expect(cotton).toEqual([]);
  });

  test("on ?paper=cotton, lays the faire-part and the wedding page on the same cotton board", async ({ page }) => {
    const texture = page.waitForResponse((r) => r.url().endsWith("/paper/cotton.webp"));
    await page.goto("/guest/demo?paper=cotton");
    const served = await texture;
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("image/webp");

    // The envelope's wall carries the grain.
    const grainOf = (selector: string, pseudo?: string) =>
      page.locator(selector).first().evaluate((el, p) => getComputedStyle(el, p).backgroundImage, pseudo ?? null);
    expect(await grainOf(".fp-root .stage .grain")).toContain("/paper/cotton.webp");

    // The grain is light and shadow, faint, over the paper's own colour: a tile
    // that hid the paper (opaque) or shouted (strong alpha) would fail here.
    const tile = await page.evaluate(async () => {
      const img = new Image();
      img.src = "/paper/cotton.webp";
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      let sum = 0;
      let max = 0;
      for (let i = 3; i < data.length; i += 4) {
        sum += data[i];
        max = Math.max(max, data[i]);
      }
      return { width: img.width, height: img.height, meanAlpha: sum / (data.length / 4) / 255, maxAlpha: max / 255 };
    });
    expect(tile).toMatchObject({ width: 512, height: 512 });
    expect(tile.meanAlpha).toBeGreaterThan(0);
    expect(tile.meanAlpha).toBeLessThan(0.06);
    expect(tile.maxAlpha).toBeLessThan(0.25);

    // The wedding page is printed on the same board, and the grain scrolls with
    // the text (it is not pinned to the screen), over the page's own paper.
    await page.getByRole("button", { name: "See the rest" }).click();
    await expect(page.getByRole("region", { name: "Our word", exact: true })).toBeVisible();
    expect(await grainOf(".gh", "::before")).toContain("/paper/cotton.webp");
    expect(await page.locator(".gh").first().evaluate((el) => getComputedStyle(el, "::before").position)).toBe("absolute");
    expect(await page.locator(".gh").first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(246, 243, 236)");
  });

  test("on ?paper=cards, lays each section of the wedding page on its own cotton card, over the fine grain", async ({ page }) => {
    await page.goto("/guest/demo?paper=cards");
    await expect(page.locator("[data-paper]")).toHaveAttribute("data-paper", "cards");
    // The faire-part keeps the fine grain: the cards are the wedding page's.
    const wall = await page.locator(".fp-root .stage .grain").evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(wall).toContain("feTurbulence");
    const texture = page.waitForResponse((r) => r.url().endsWith("/paper/cotton.webp"));
    await page.getByRole("button", { name: "See the rest" }).click();
    await expect(page.getByRole("region", { name: "Our word", exact: true })).toBeVisible();
    expect((await texture).status()).toBe(200);

    // The page itself keeps the fine grain, pinned, over its paper.
    const sheet = page.locator(".gh").first();
    expect(await sheet.evaluate((el) => getComputedStyle(el, "::before").backgroundImage)).toContain("feTurbulence");
    expect(await sheet.evaluate((el) => getComputedStyle(el, "::before").position)).toBe("fixed");
    expect(await sheet.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(246, 243, 236)");

    // Every section is its own card, as in a stationery suite: each has its own cut, paper or frame, laid on the
    // grain with a shadow that follows the cut, the ink pressed into it.
    const names = ["Our word", "The programme", "The venue", "Carpool", "What to wear", "Questions", "Your reply"];
    const viewport = page.viewportSize()!;
    const looks: string[] = [];
    for (const name of names) {
      const section = page.getByRole("region", { name, exact: true });
      await section.scrollIntoViewIfNeeded();
      const card = await section.evaluate((el) => {
        const paper = el.querySelector(".gh-paper")!;
        const sheet = getComputedStyle(paper, "::before");
        const frame = getComputedStyle(paper, "::after");
        const head = el.querySelector(".gh-head");
        const box = el.getBoundingClientRect();
        return {
          background: sheet.backgroundImage,
          color: sheet.backgroundColor,
          mask: sheet.maskImage || sheet.getPropertyValue("-webkit-mask-image"),
          radius: sheet.borderTopLeftRadius,
          inset: sheet.boxShadow,
          frame: frame.display === "none" ? "none" : `${frame.borderTopStyle} ${frame.backgroundImage.slice(0, 40)}`,
          shadow: getComputedStyle(paper).filter,
          ink: head ? getComputedStyle(head).mixBlendMode : "",
          left: box.left,
          right: box.right,
        };
      });
      expect(card.background, name).toContain("/paper/cotton.webp");
      expect(card.shadow, name).toContain("drop-shadow");
      expect(card.ink, name).toBe("multiply");
      expect(card.left, name).toBeGreaterThan(4);
      expect(card.right, name).toBeLessThan(viewport.width - 4);
      looks.push(JSON.stringify([card.background.replace(/url\([^)]*\)/g, ""), card.color, card.mask, card.radius, card.inset, card.frame]));
      if (name === "Carpool") expect(card.mask).toContain("feDisplacementMap");
      if (name === "The programme") expect(card.color).toBe("rgb(233, 236, 226)");
      if (name === "What to wear") expect(card.background).toContain("repeating-linear-gradient");
    }
    // No two cards alike.
    expect(new Set(looks).size).toBe(names.length);
    // Only one torn edge in the suite.
    expect(looks.filter((l) => l.includes("feDisplacementMap"))).toHaveLength(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    const [a, b] = await Promise.all(
      names.slice(0, 2).map((name) => page.getByRole("region", { name, exact: true }).boundingBox()),
    );
    expect(b!.y - (a!.y + a!.height)).toBeGreaterThan(12);
  });

  test("on ?paper=cards with reduced motion (this suite's default), shows every card at once", async ({ page }) => {
    await page.goto("/guest/demo?paper=cards");
    await page.getByRole("button", { name: "See the rest" }).click();
    const last = page.getByRole("region", { name: "Your reply", exact: true });
    await expect(last).toBeVisible();
    expect(await last.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    await expect(last).not.toHaveAttribute("data-laid", "");
  });

  test("presses the received stamp on the card right after the reply", async ({ page }) => {
    await page.goto("/guest/demo");
    await page.getByRole("button", { name: "See the rest" }).click();

    const reply = page.getByRole("region", { name: "Your reply", exact: true });
    await expect(reply.locator(".wp-stamp")).toHaveCount(0);
    await reply.getByRole("button", { name: "Attending" }).click();
    const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
    await expect(rsvp.getByRole("heading", { name: "Any dietary restrictions or allergies?" })).toBeVisible();
    await rsvp.getByRole("textbox").fill("Vegetarian");
    await rsvp.getByRole("button", { name: "OK" }).click();
    await expect(rsvp.getByRole("heading", { name: "Anything else you would like us to know?" })).toBeVisible();
    await rsvp.getByRole("button", { name: "OK" }).click();
    await expect(rsvp.getByRole("heading", { name: "Will Laurent join us?" })).toBeVisible();
    await rsvp.getByRole("button", { name: "Attending", exact: true }).click();
    await expect(rsvp.getByText("For Laurent · Optional")).toBeVisible();
    await rsvp.getByRole("button", { name: "OK" }).click();
    await expect(rsvp.getByRole("heading", { name: "Anything else you would like us to know?" })).toBeVisible();
    await rsvp.getByRole("button", { name: "Send" }).click();
    await rsvp.getByRole("button", { name: "Back to the invitation" }).click();
    await expect(rsvp).toBeHidden();
    await expect(reply.locator(".wp-stamp")).toHaveClass(/is-fresh/);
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

test("the carpool board of the demo reads in French, its example trips too", async ({ page }) => {
  await page.context().addCookies([{ name: "union.locale", value: "fr", url: "http://127.0.0.1" }]);
  await page.goto("/guest/demo");
  await page.getByRole("button", { name: "Découvrir la suite" }).click();
  const board = page.locator("section", { has: page.getByRole("heading", { name: "Voyage & covoiturage" }) });
  await expect(board.getByText(/^Départ : Lyon · \d+ septembre$/)).toBeVisible();
  await expect(board.getByText("En voiture · 3 places disponibles")).toBeVisible();
  await expect(board.getByText(/Driving|Sept |seats|Leaving/)).toHaveCount(0);

  await board.getByRole("button", { name: "Proposer un trajet" }).click();
  const flow = page.getByRole("dialog", { name: "Partage ton trajet" });
  await flow.getByRole("button", { name: "Commencer" }).click();
  await flow.getByRole("textbox").fill("Nîmes");
  await flow.getByRole("button", { name: "OK" }).click();
  await flow.getByRole("button", { name: "Je cherche une place" }).click();
  await flow.getByRole("button", { name: "Publier" }).click();
  await flow.getByRole("button", { name: "Retour à l'invitation" }).click();
  await expect(board.getByText(/^Départ : Nîmes/)).toBeVisible();
  await expect(board.getByText("Partant·e pour faire la route ensemble !")).toBeVisible();
});

test.describe("guest portal (demo link), with motion", () => {
  // The suite runs with reduced motion (playwright.config.ts); these check the motion itself.
  test.use({ reducedMotion: "no-preference" });

  test("on ?paper=cards, lays each card down once, as it comes on screen", async ({ page }) => {
    await page.goto("/guest/demo?paper=cards");
    // With motion, the envelope plays first: skip it to the card.
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: "See the rest" }).click();
    const first = page.getByRole("region", { name: "Our word", exact: true });
    const last = page.getByRole("region", { name: "Your reply", exact: true });
    await expect(first).toHaveAttribute("data-laid", "");
    // The reply, further down, waits off screen, not yet laid.
    await expect(last).not.toHaveAttribute("data-laid", "");
    expect(await last.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
    await last.scrollIntoViewIfNeeded();
    await expect(last).toHaveAttribute("data-laid", "");
    await expect.poll(() => last.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    // Back up and down again: it stays laid, it is not played twice.
    await first.scrollIntoViewIfNeeded();
    await last.scrollIntoViewIfNeeded();
    expect(await last.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  });

  test("unfolds a question's answer, and the answers give under the finger", async ({ page }) => {
    await page.goto("/guest/demo");
    // With motion, the envelope plays first: skip it to the card.
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: "See the rest" }).click();

    const faq = page.getByRole("region", { name: "Questions", exact: true });
    const item = faq.locator("details").first();
    // The answer's height is animated where the browser can (interpolate-size:
    // Chromium, not Safari), not snapped open.
    if (await page.evaluate(() => CSS.supports("interpolate-size: allow-keywords")))
      expect(await item.evaluate((el) => getComputedStyle(el, "::details-content").transitionProperty)).toContain("block-size");
    await item.locator("summary").click();
    await expect(item).toHaveAttribute("open", "");
    await expect(item.locator("p")).toBeVisible();

    const reply = page.getByRole("region", { name: "Your reply", exact: true });
    // The answers give a little under the finger.
    expect(await reply.getByRole("button", { name: "Attending" }).evaluate((el) => getComputedStyle(el).transitionProperty)).toContain("transform");
  });
});
