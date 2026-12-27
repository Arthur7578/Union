import { expect, type Page } from "@playwright/test";

/**
 * `side` is the face to check (the one showing, by default). What can be checked about the card without an eye: every line of the side
 * showing sits inside the card with some room around it, the body text is not
 * smaller than `minFont` px, and the page does not scroll sideways. Colours and
 * taste stay with a person; a line pushed out of the card, text too small to
 * read and a page wider than a phone do not.
 */
export async function expectCardFitsAndReadable(
  page: Page,
  { minFont = 11, margin = 8, side: sideSelector = ".fp-root .side:not([hidden])" } = {},
) {
  // The envelope's card is sized once the page has started: before that, what
  // is measured is the page as the server sent it, behind the envelope.
  if (sideSelector.includes(".side:not([hidden])")) await expect(page.locator(".fp-root .flipper.can")).toBeAttached();
  const problems = await page.evaluate(
    ({ minFont, margin, sideSelector }) => {
      const out: string[] = [];
      const side = document.querySelector(sideSelector)!;
      const card = side.closest(".card")!.getBoundingClientRect();
      for (const el of side.querySelectorAll<HTMLElement>("h2, p")) {
        const r = el.getBoundingClientRect();
        const text = (el.textContent ?? "").trim().slice(0, 40);
        if (r.top - card.top < margin) out.push(`"${text}" is ${Math.round(r.top - card.top)}px from the top of the card`);
        if (card.bottom - r.bottom < margin) out.push(`"${text}" is ${Math.round(card.bottom - r.bottom)}px from the bottom of the card`);
        if (r.left - card.left < margin) out.push(`"${text}" is ${Math.round(r.left - card.left)}px from the left of the card`);
        if (card.right - r.right < margin) out.push(`"${text}" is ${Math.round(card.right - r.right)}px from the right of the card`);
        if (el.tagName === "P" && side.classList.contains("verso") && parseFloat(getComputedStyle(el).fontSize) < minFont) {
          out.push(`"${text}" is set at ${parseFloat(getComputedStyle(el).fontSize).toFixed(1)}px`);
        }
      }
      if (document.documentElement.scrollWidth > window.innerWidth) out.push("the page scrolls sideways");
      return out;
    },
    { minFont, margin, sideSelector },
  );
  expect(problems, "the card's text fits and stays readable").toEqual([]);
}
