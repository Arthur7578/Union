import { expect, test, type Page } from "@playwright/test";

/**
 * The app's typefaces are self-hosted (components/fonts). They used to be
 * fetched from Google: at build time by next/font/google, which failed CI
 * whenever Google did not answer, and on the guest's phone by an @import in
 * the envelope's stylesheet. Two error pages also named "Cormorant Garamond"
 * and "Instrument Sans" literally, families that do not exist under those
 * names once next/font has loaded them, so those pages fell back to the
 * phone's default fonts. Runs at phone size (guest-*), with no database.
 */

const GOOGLE_FONTS = /fonts\.(googleapis|gstatic)\.com/;

/** Records every request to Google Fonts the page makes. */
function watchGoogleFonts(page: Page): string[] {
  const hits: string[] = [];
  page.on("request", (request) => {
    if (GOOGLE_FONTS.test(request.url())) hits.push(request.url());
  });
  return hits;
}

/** The first family an element asks for, and whether the page has a loaded font of that name. */
async function firstFamilyIsLoaded(page: Page, selector: string) {
  return page.locator(selector).first().evaluate(async (el) => {
    await document.fonts.ready;
    const first = getComputedStyle(el).fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, "");
    const loaded = [...document.fonts].some(
      (face) => face.family.replace(/^["']|["']$/g, "") === first && face.status === "loaded",
    );
    return { first, loaded };
  });
}

test("the invitation envelope is set in the self-hosted serif and asks nothing of Google Fonts", async ({ page }) => {
  const hits = watchGoogleFonts(page);
  await page.goto("/guest/demo");
  const heading = page.getByRole("heading", { level: 1, name: /you have received an invitation/ });
  await expect(heading).toBeVisible();

  const { first, loaded } = await firstFamilyIsLoaded(page, ".fp-root .head h1");
  expect(first).not.toBe("Cormorant Garamond");
  expect(loaded, `"${first}" should be a font the page loaded`).toBe(true);
  expect(hits).toEqual([]);
});

// The /join page shows its "not found" page for any code the database does
// not know, or when it cannot reach the database: no seeding either way.
for (const { what, path, title } of [
  { what: "guest link", path: "/guest/not-a-real-token", title: "Invitation not found" },
  { what: "group link", path: "/join/not-a-real-code", title: "Link not found" },
]) {
  test(`an unknown ${what}'s page uses the app's own fonts, not the phone's defaults`, async ({ page }) => {
    const hits = watchGoogleFonts(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

    for (const selector of ["h1", "main"]) {
      const { first, loaded } = await firstFamilyIsLoaded(page, selector);
      expect(loaded, `${selector}: "${first}" should be a font the page loaded`).toBe(true);
    }
    expect(hits).toEqual([]);
  });
}
