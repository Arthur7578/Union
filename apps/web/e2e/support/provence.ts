import { expect, type Frame, type Page } from "@playwright/test";

/** Provence speaks the guest's language: call before opening it. */
export const inFrench = (page: Page) => page.context().addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);

/** Provence's page, in its frame, once its first screen is there. */
export async function provenceFrame(page: Page): Promise<Frame> {
  const element = page.locator("iframe.prov-page");
  await expect(element).toBeAttached();
  await expect(element.contentFrame().locator("#s-porte.fermee")).toBeVisible();
  const frame = await (await element.elementHandle())!.contentFrame();
  return frame!;
}

/**
 * To the car, past the drive: the way there (envelope, weekend) is a long
 * scroll of drawings. Uses the page's own functions.
 */
export async function toTheCar(page: Page): Promise<Frame> {
  const frame = await provenceFrame(page);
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
  return frame;
}

/** At the wheel, once the map, the photos and the suitcase have been opened:
 *  that is when the glove box opens, if the couple shows their questions. */
export async function toTheWheel(page: Page): Promise<Frame> {
  const frame = await toTheCar(page);
  await seeTheThree(frame);
  return frame;
}

/** From the car, opens the map, the photos and the suitcase, one after the other. */
export async function seeTheThree(frame: Frame) {
  const back = frame.locator(".co-ret");
  // The light that covers each move, gone.
  const still = () => expect(frame.locator(".co-l")).toBeHidden();
  for (const thing of ["carte", "photos", "mallette"]) {
    // Not `.dp-v`: the drive keeps its own hidden copy of the car, made ahead.
    await frame.locator(`.co-v:not(.dp-v) .co-${thing}`).click();
    await expect(back).toHaveAccessibleName(/Retour à la voiture|Back to the car/);
    await still();
    await back.click();
    await expect(back).toHaveAccessibleName(/Retour au week-end|Back to the weekend/);
    await still();
  }
}

const GLOVE_BOX = { fr: "La boîte à gants : les questions qu’on nous pose", en: "The glove box: the questions we get asked" };
const SHEET = { fr: "Les questions qu’on nous pose", en: "The questions we get asked" };

/** The sheet of questions, out of the glove box. */
export async function openTheQuestions(frame: Frame, locale: "fr" | "en") {
  await frame.getByRole("button", { name: GLOVE_BOX[locale] }).click();
  const sheet = frame.getByRole("dialog", { name: SHEET[locale] });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Past the drive, the key turned, once the car has stopped. */
export async function driveToTheGate(page: Page, arrived = /Vous êtes arrivés|You have arrived/): Promise<Frame> {
  const frame = await toTheCar(page);
  await frame.locator(".co-v:not(.dp-v) .co-cle").click();
  await expect(frame.getByRole("heading", { name: arrived })).toBeVisible({ timeout: 20_000 });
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

/** After a yes, the car waits at the gate: the dial and the radio come alive, then the key lights up and takes it in, under the fireworks. */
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
