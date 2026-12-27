import { expect, test } from "@playwright/test";
import { GUEST_PAGE_TEMPLATES, lookShows } from "@union/shared";

/**
 * What `packages/shared/src/pageLook.ts` says each look shows is what the look
 * draws: the couple is told "hidden with this look" from it. Read on the demo
 * page, where every part is filled in.
 */
const DRAWN = {
  word: /^(Our word|A word from us)$/,
  travel: /^Travel & carsharing$/,
  details: /A country house near Aix/,
} as const;

for (const look of GUEST_PAGE_TEMPLATES) {
  test(`the ${look} look draws the parts it is said to show, and no other`, async ({ page }) => {
    await page.goto(`/guest/demo?template=${look}`);
    const enter = page.getByRole("button", { name: "See the rest" });
    // Only the look that shows the card opens on it.
    if (lookShows(look, "card")) await enter.click();
    else await expect(page.locator(".mdl[data-ready], .ctn[data-ready]")).toBeAttached();
    await expect(enter).toHaveCount(0);
    for (const block of ["word", "travel", "details"] as const) {
      const drawn = page.getByText(DRAWN[block]);
      if (lookShows(look, block)) await expect(drawn.first(), block).toBeAttached();
      else await expect(drawn, block).toHaveCount(0);
    }
  });
}
