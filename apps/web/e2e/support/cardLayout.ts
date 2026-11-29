import { expect, type Page } from "@playwright/test";

/**
 * What can be checked about the card without an eye: every line of the side
 * showing sits inside the card with some room around it, the body text is not
 * smaller than `minFont` px, and the page does not scroll sideways. Colours and
 * taste stay with a person; a line pushed out of the card, text too small to
 * read and a page wider than a phone do not.
 */
export async function expectCardFitsAndReadable(page: Page, { minFont = 11, margin = 8 } = {}) {
  const problems = await page.evaluate(
    ({ minFont, margin }) => {
      const out: string[] = [];
      const card = document.querySelector(".fp-root .card")!.getBoundingClientRect();
      const side = document.querySelector(".fp-root .side:not([hidden])")!;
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
    { minFont, margin },
  );
  expect(problems, "the card's text fits and stays readable").toEqual([]);
}
