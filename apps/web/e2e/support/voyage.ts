import { expect, type Frame, type Page } from "@playwright/test";

/** The voyage's page, in its frame, once its first screen is there. */
export async function voyageFrame(page: Page): Promise<Frame> {
  const element = page.locator("iframe.voy-page");
  await expect(element).toBeAttached();
  await expect(element.contentFrame().locator("#s-porte.fermee")).toBeVisible();
  const frame = await (await element.elementHandle())!.contentFrame();
  return frame!;
}

/**
 * To the guest book, past the drive: the way there (envelope, weekend, car)
 * is a long scroll of drawings, and these tests are about the reply. Uses the
 * page's own functions, then turns the key and waits for the first question.
 */
export async function openGuestBook(page: Page): Promise<Frame> {
  const frame = await voyageFrame(page);
  await frame.evaluate(() => {
    const w = window as unknown as { CleMariage: { fini(): void } };
    const door = document.getElementById("s-porte")!;
    const screen = document.getElementById("screen")!;
    const card = document.getElementById("s-date")!;
    w.CleMariage.fini();
    door.classList.remove("fermee");
    door.classList.add("ouvre", "direct", "ouverte");
    screen.classList.remove("porte-bloque");
    screen.scrollTop = card.offsetTop + card.offsetHeight - screen.clientHeight;
  });
  await expect
    .poll(() =>
      frame.evaluate(() => {
        const screen = document.getElementById("screen")!;
        const card = document.getElementById("s-date")!;
        if (document.querySelector(".co.la")) return true;
        screen.scrollTop = card.offsetTop + card.offsetHeight - screen.clientHeight;
        return false;
      }),
    )
    .toBe(true);
  await frame.evaluate(() => (window as unknown as { VoyageMariage: { entre(z: string): void } }).VoyageMariage.entre("depart"));
  await frame.getByRole("button", { name: "Tourner la clé pour démarrer la voiture" }).click();
  await expect(bookPage(frame)).toBeVisible();
  return frame;
}

/** The page of the book being answered. */
export const bookPage = (frame: Frame) => frame.locator(".ar-l:not([inert])").last();

/** Ticks an answer once the question is on the page. */
export async function tick(frame: Frame, question: RegExp, answer: string) {
  await expect(bookPage(frame).getByRole("heading")).toHaveText(question);
  await bookPage(frame).getByRole("radio", { name: answer, exact: true }).click();
}

/** The last page before the reply goes: one free line, then its button. */
export async function writeAndSend(frame: Frame, words: string) {
  const line = bookPage(frame).getByRole("textbox");
  await line.fill(words);
  await bookPage(frame).getByRole("button", { name: words ? "C’est écrit !" : /Rien à signaler|Sans petit mot/ }).click();
}
