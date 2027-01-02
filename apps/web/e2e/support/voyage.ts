import { expect, type Frame, type Page } from "@playwright/test";

/** The voyage speaks the guest's language: call before opening it. */
export const inFrench = (page: Page) => page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);

/** The voyage's page, in its frame, once its first screen is there. */
export async function voyageFrame(page: Page): Promise<Frame> {
  const element = page.locator("iframe.voy-page");
  await expect(element).toBeAttached();
  await expect(element.contentFrame().locator("#s-porte.fermee")).toBeVisible();
  const frame = await (await element.elementHandle())!.contentFrame();
  return frame!;
}

/**
 * To the gate, past the drive: the way there (envelope, weekend, car) is a
 * long scroll of drawings, and these tests are about the reply. Uses the
 * page's own functions, then turns the key and waits for the car to stop.
 */
export async function driveToTheGate(page: Page): Promise<Frame> {
  const frame = await voyageFrame(page);
  await frame.evaluate(() => {
    const w = window as unknown as { CleMariage: { fini(): void }; OuvreDomaine?: () => void };
    const door = document.getElementById("s-porte")!;
    w.CleMariage.fini();
    door.classList.remove("fermee");
    door.classList.add("ouvre", "direct", "ouverte");
    document.getElementById("screen")!.classList.remove("porte-bloque");
    w.OuvreDomaine?.();
  });
  await expect
    .poll(
      () =>
        frame.evaluate(() => {
          const screen = document.getElementById("screen")!;
          screen.scrollTop = screen.scrollHeight;
          return !!document.querySelector(".co.la");
        }),
      { intervals: [100], timeout: 20_000 },
    )
    .toBe(true);
  await frame.locator(".co-cle").click();
  await expect(frame.getByRole("heading", { name: /Vous êtes arrivés|You have arrived/ })).toBeVisible({ timeout: 20_000 });
  return frame;
}

export const gloveBox = (frame: Frame) => frame.getByRole("button", { name: /Ouvrir la boîte à gants|Open the glove box/ });

const envelope = (frame: Frame) => frame.getByRole("button", { name: /Ouvrir l’enveloppe pour nous répondre|Open the envelope to reply/ });

/** The reply card, out of the envelope kept in the glove box. On arrival the
 *  box opens by itself; after an answer, `again` opens it with a tap. */
export async function openReplyCard(frame: Frame, { again = false } = {}) {
  if (again) await gloveBox(frame).click();
  await envelope(frame).click({ timeout: 15_000 });
  const card = frame.getByRole("group", { name: /Ta réponse|Your reply/ });
  await expect(frame.locator(".dp.carte")).toBeAttached({ timeout: 15_000 });
  return card;
}

export const YES = "Oui, avec joie";
export const NO = "Non, malheureusement";

/** One question of the card: waits for it, answers it (a text to type, or the
 *  name of a choice to tick), then goes on with the button it should show. */
export async function question(
  frame: Frame,
  title: string | RegExp,
  button: "Continuer" | "Passer" | "Envoyer" | "Passer et envoyer" | "Continue" | "Skip" | "Skip and send",
  answer: { type?: string; tick?: string } = {},
) {
  const card = frame.getByRole("group", { name: /Ta réponse|Your reply/ });
  await expect(card.getByRole("heading", { name: title })).toBeVisible();
  if (answer.type !== undefined) await card.getByRole("textbox").fill(answer.type);
  if (answer.tick) await card.getByRole("radio", { name: answer.tick }).click();
  await card.getByRole("button", { name: button, exact: true }).click();
}

/** Opens the card, ticks an answer and goes on to what follows. */
export async function reply(frame: Frame, answer: string, options: { again?: boolean } = {}) {
  const card = await openReplyCard(frame, options);
  await card.getByRole("radio", { name: answer }).click();
  await card.getByRole("button", { name: /^Continue/ }).click();
  return card;
}

/** After a yes, the car waits at the gate: the lit key takes it in, under the fireworks. */
export async function driveIn(frame: Frame) {
  await expect(frame.getByRole("heading", { name: /On a hâte de te voir|We can’t wait to see you/ })).toBeVisible(LONG);
  await expect(frame.locator(".dp.nuit")).toHaveCount(0);
  await frame.getByRole("button", { name: /Démarrer la voiture et entrer au domaine|Start the car and drive into the estate/ }).click();
  await expect(frame.locator(".dp.nuit")).toBeAttached(LONG);
}

/** What the page says once a reply is on file. */
export const fireworks = (frame: Frame) => frame.getByRole("heading", { name: /À très vite|See you very soon/ });
export const missed = (frame: Frame) => frame.getByRole("heading", { name: "Tu vas nous manquer" });
export const LONG = { timeout: 60_000 };
