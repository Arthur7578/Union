import { expect, test, type Frame, type Locator } from "@playwright/test";
import { driveIn, driveToTheGate, fireworks, gloveBox, inFrench, missed, NO, openReplyCard, openTheQuestions, question, provenceFrame, YES } from "./support/provence";

test.beforeEach(({ page }) => inFrench(page));

// Provence, Margot and Arthur's own page, on the demo link: no database,
// nothing saved. The reply for real is in guest-provence-saved.spec.ts.

test("Provence opens on its key, with its own fonts and no missing file", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  const missing: string[] = [];
  page.on("response", (r) => r.url().includes("/templates/provence/") && r.status() >= 400 && missing.push(r.url()));
  await page.goto("/guest/demo?template=provence");
  const frame = await provenceFrame(page);
  await expect(frame.getByText("Touche la clé pour démarrer.")).toBeVisible();
  await driveToTheGate(page);
  expect(missing).toEqual([]);
  expect(asked.filter((u) => /googleapis|gstatic/.test(u))).toEqual([]);
});

test("the faire-part's photo is scratched, pushed up onto the domain, and there is a way back", async ({ page }) => {
  // With its animations: under reduced motion, the page simply scrolls.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 612 });
  await page.goto("/guest/demo?template=provence");
  const frame = await provenceFrame(page);
  await frame.evaluate(() => {
    (window as unknown as { CleMariage: { fini(): void } }).CleMariage.fini();
    const door = document.getElementById("s-porte")!;
    door.classList.remove("fermee");
    door.classList.add("ouvre", "direct", "ouverte");
    document.getElementById("screen")!.classList.remove("porte-bloque");
  });
  // One screen, nothing to scroll: the whole photo is in view.
  const photo = frame.getByRole("button", { name: "Prendre la photo à gratter" });
  // Measured on its box: the canvas is clipped to the tilted photo, so an
  // in-viewport ratio never reaches 1.
  await expect(photo).toBeVisible();
  const bottom = async (name: string) => {
    const box = (await frame.getByRole("button", { name }).boundingBox())!;
    return box.y + box.height;
  };
  expect(await bottom("Prendre la photo à gratter")).toBeLessThanOrEqual(612);
  await photo.press("Enter");
  await frame.getByRole("button", { name: "Gratter pour découvrir la photo" }).press("Enter");
  // The photo stays, and a line says to push it up.
  const domain = frame.getByRole("button", { name: "Découvrir le domaine" });
  await expect(domain).toBeVisible({ timeout: 10_000 });
  await expect(frame.locator(".fpe-po.on")).toHaveText("Pousse la photo vers le haut", { timeout: 10_000 });
  const scrolled = () => frame.evaluate(() => document.getElementById("screen")!.scrollTop);
  const back = frame.getByRole("button", { name: "Retour au faire-part" });
  // A short push lets it fall back into place.
  const push = async (by: number) => {
    await page.mouse.move(195, 330);
    await page.mouse.down();
    await page.mouse.move(195, 330 - by, { steps: 12 });
    expect(await scrolled()).toBeGreaterThan(0);
    await page.waitForTimeout(150); // held still: no throw
    await page.mouse.up();
  };
  await push(50);
  await expect.poll(scrolled).toBe(0);
  // A real one brings the domain up from below; Retour brings the photo back.
  await push(260);
  await back.click({ timeout: 10_000 });
  await expect.poll(scrolled).toBe(0);
  // The keyboard does the same.
  await domain.press("Enter");
  await back.click({ timeout: 10_000 });
  await expect.poll(scrolled).toBe(0);
  await frame.getByRole("button", { name: "Retour à la voiture" }).click();
  await expect(frame.getByRole("button", { name: "Reprendre la photo" })).toBeVisible();
  await expect.poll(() => bottom("Reprendre la photo")).toBeLessThanOrEqual(612);
});

test("by hand alone, from the key to the gate: every thing the car shows answers a tap", async ({ page }) => {
  test.slow();
  // No shortcut through the page's own functions, which the other tests take to
  // save time: a guest's taps and scroll only, with the animations.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/guest/demo?template=provence");
  const frame = await provenceFrame(page);
  const tap = (name: string | RegExp) => frame.getByRole("button", { name }).first().tap({ timeout: 15_000 });
  await tap("Touche la clé pour démarrer la voiture");
  // The envelope on the seat comes close, then its seal opens it. Until then
  // the page does not scroll: the photo below is out of reach.
  // Only the envelope itself answers, and it sways: touched where it is.
  await expect(frame.locator("#s-porte:not(.cle)")).toBeAttached({ timeout: 15_000 });
  const envelope = (await frame.locator("#s-porte .ov-e").boundingBox())!;
  await page.touchscreen.tap(envelope.x + envelope.width / 2, envelope.y + envelope.height / 2);
  await expect(frame.getByText("Touche le cachet pour l’ouvrir")).toBeVisible({ timeout: 15_000 });
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width / 2, height / 2);
  await expect(frame.locator("#s-porte.ouverte")).toBeAttached({ timeout: 15_000 });
  await tap("Prendre la photo à gratter");
  await frame.getByRole("button", { name: "Gratter pour découvrir la photo" }).press("Enter");
  // Just scratched, the photo stays a moment whatever the finger does.
  await expect(frame.locator(".fpe-po.on")).toBeAttached({ timeout: 10_000 });
  await tap("Découvrir le domaine");
  await expect(frame.getByRole("button", { name: "Avancer vers le déroulé du week-end" })).toBeVisible();
  // Down the weekend, as far as the page lets go, until the car has come.
  await expect
    .poll(
      () =>
        frame.evaluate(() => {
          const screen = document.getElementById("screen")!;
          if (getComputedStyle(screen).overflowY !== "hidden") screen.scrollBy(0, 300);
          return !!document.querySelector(".co.la");
        }),
      { intervals: [60], timeout: 30_000 },
    )
    .toBe(true);

  // Where the thing is, as a finger does. The key swings for ever: waiting for
  // it to stand still, `tap()` ends up scrolling the page away from the car.
  const touch = async (thing: Locator) => {
    const box = (await thing.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const car = frame.locator(".co-v:not(.dp-v)");
  const back = frame.locator(".co-ret");
  const words = frame.locator(".co > .co-i");
  const light = frame.locator(".co-l");
  await expect(car.getByRole("button")).toHaveCount(5);
  const things = await car.getByRole("button").evaluateAll((all) => all.map((b) => b.className.split(" ")[1] ?? b.className));
  // The glove box comes first, still shut: even that says something.
  for (const thing of things.filter((name) => name !== "co-cle").sort((a) => (a === "co-bg" ? -1 : 1))) {
    const before = await words.innerText();
    await touch(car.locator(`.${thing}`));
    if (thing === "co-bg") {
      await expect(words, thing).not.toHaveText(before);
      continue;
    }
    await expect(back, thing).toHaveAccessibleName("Retour à la voiture");
    await expect(light).toBeHidden();
    await touch(back);
    await expect(back, thing).toHaveAccessibleName("Retour au week-end");
    await expect(light).toBeHidden();
  }
  const sheet = await openTheQuestions(frame, "fr");
  await sheet.getByRole("button", { name: "Fermer les questions" }).tap();
  await expect(sheet).toBeHidden();
  await touch(car.locator(".co-cle"));
  await expect(frame.getByRole("heading", { name: "Vous êtes arrivés" })).toBeVisible({ timeout: 30_000 });
});

test("the couple's private shortcut is not in Union", async ({ page }) => {
  await page.goto("/templates/provence/index.html#nous");
  await expect(page.locator("#s-porte.fermee")).toBeVisible();
  await expect(page.locator('script[src="raccourci.js"]')).toHaveCount(0);
  expect((await page.request.get("/templates/provence/raccourci.js")).status()).toBe(404);
});

test("the card waits for an answer before it goes", async ({ page }) => {
  await page.goto("/guest/demo?template=provence");
  const frame = await driveToTheGate(page);
  const card = await openReplyCard(frame);
  // The demo couple also takes a "maybe".
  await expect(card.getByRole("radio")).toHaveCount(3);
  await card.getByRole("button", { name: "Continuer" }).click();
  await expect(frame.getByText("Coche d’abord ta réponse.")).toBeVisible();
  await card.getByRole("radio", { name: YES }).click();
  await card.getByRole("radio", { name: NO }).click();
  await expect(card.getByRole("radio", { name: YES })).toHaveAttribute("aria-checked", "false");
  await expect(card.getByRole("radio", { name: NO })).toHaveAttribute("aria-checked", "true");
});

test("after a yes, the dial and the radio come first, then the key lights up", async ({ page }) => {
  test.slow();
  await page.goto("/guest/demo?template=provence");
  const frame = await driveToTheGate(page);
  await openReplyCard(frame);
  await question(frame, /, seras-tu des nôtres/, "Continuer", { tick: YES });
  await question(frame, "Des allergies ou un régime particulier", "Passer");
  await question(frame, "Autre chose que vous aimeriez nous signaler", "Passer");
  await question(frame, "Laurent nous rejoindra", "Continuer", { tick: YES });
  await question(frame, "Des allergies ou un régime particulier", "Passer");
  await question(frame, "Autre chose que vous aimeriez nous signaler", "Passer et envoyer");
  // The car waits: first what there is to touch, the key still unlit.
  await expect(frame.getByText("Touche le compteur ou la radio.")).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator(".dp.clef")).toHaveCount(0);
  await expect(frame.locator(".dp.clef")).toBeAttached({ timeout: 20_000 });
  await expect(frame.getByText("Tourne la clé pour entrer au domaine.")).toBeVisible();
  // It never leaves by itself.
  await expect(frame.locator(".dp.nuit")).toHaveCount(0);
});

test("the card asks Union's questions one at a time, and goes back", async ({ page }) => {
  test.slow();
  await page.goto("/guest/demo?template=provence");
  const frame = await driveToTheGate(page);
  const card = await openReplyCard(frame);
  const DIET = "Des allergies ou un régime particulier";
  const NOTE = "Autre chose que vous aimeriez nous signaler";
  await question(frame, /, seras-tu des nôtres/, "Continuer", { tick: YES });
  await question(frame, DIET, "Continuer", { type: "Sans arachides" });
  await expect(card.getByRole("heading", { name: NOTE })).toBeVisible();
  await card.getByRole("button", { name: "Question précédente" }).click();
  await expect(card.getByRole("heading", { name: DIET })).toBeVisible();
  await expect(card.getByRole("textbox")).toHaveValue("Sans arachides");
  await question(frame, DIET, "Continuer");
  await question(frame, NOTE, "Passer");
  await question(frame, "Laurent nous rejoindra", "Continuer", { tick: YES });
  await expect(card.getByText("Pour Laurent")).toBeVisible();
  await question(frame, DIET, "Passer");
  // Nothing written on the last one: the button says the card goes anyway.
  await question(frame, NOTE, "Passer et envoyer");
  await driveIn(frame);
  await expect(fireworks(frame)).toBeAttached();
  // Back from the night is the gate, with the glove box to change the answer.
  await frame.getByRole("region", { name: "Prépare ton voyage" }).getByRole("button", { name: "Retour à la voiture" }).click();
  await expect(frame.getByText("On a hâte de te voir")).toBeVisible();
  await expect(frame.locator(".dp.nuit")).toHaveCount(0);
  await openReplyCard(frame, { again: true });
  await expect(card.getByRole("radio", { name: YES })).toHaveAttribute("aria-checked", "true");
});

/** The couple's questions on the card, in place of the demo's. */
const ask = (frame: Frame, questions: object[]) =>
  frame.evaluate((qs) => {
    const union = (window as unknown as { ProvenceUnion: { invite(): object } }).ProvenceUnion;
    const was = union.invite.bind(union);
    union.invite = () => ({ ...was(), compagnons: [], questions: qs });
  }, questions);
const options = (n: number, name = (i: number) => `Option ${i + 1}`) => Array.from({ length: n }, (_, i) => ({ id: `o${i}`, nom: name(i) }));

// One answer per line; the card rises to make room, up to the back button,
// and past that its list scrolls.
for (const [size, width, height, whole] of [["an ordinary phone", 390, 844, true], ["the smallest phone", 320, 568, false], ["a computer", 1280, 720, false]] as const) {
  test(`ten answers are all within reach on ${size}, one per line`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height });
    await page.goto("/guest/demo?template=provence");
    const frame = await driveToTheGate(page);
    await ask(frame, [
      { id: "two", kind: "single", titre: "Deux choix ?", options: options(2) },
      { id: "ten", kind: "multi", titre: "Dix choix ?", options: options(10) },
      { id: "long", kind: "single", titre: "Une question bien plus longue que les autres, écrite un soir sans compter les mots ?", options: options(10, (i) => `Option ${i + 1}, avec un libellé très long qui passe à la ligne sur un téléphone`) },
    ]);
    const card = await openReplyCard(frame);
    const box = async (l: Locator) => (await l.boundingBox())!;
    const back = await box(frame.locator(".co-ret"));
    const rest = (await box(card)).y;
    await card.getByRole("radio", { name: YES }).click();
    await card.getByRole("button", { name: "Continuer" }).click();

    const oneColumn = async (all: Locator) => {
      const boxes = await all.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((b) => ({ x: Math.round(b.left), y: b.top, end: b.bottom })));
      expect(new Set(boxes.map((b) => b.x)).size).toBe(1);
      boxes.slice(1).forEach((b, i) => expect(b.y).toBeGreaterThanOrEqual(boxes[i].end - 1));
    };
    await expect(card.getByRole("heading", { name: "Deux choix" })).toBeVisible();
    await oneColumn(card.getByRole("radio"));
    expect((await box(card)).y).toBeCloseTo(rest, 0);

    await card.getByRole("button", { name: "Passer" }).click();
    await expect(card.getByRole("heading", { name: "Dix choix" })).toBeVisible();
    await expect.poll(async () => (await box(card)).y).toBeLessThan(rest - 60);
    await expect.poll(async () => (await box(card)).y).toBeGreaterThanOrEqual(back.y + back.height);
    await oneColumn(card.getByRole("checkbox"));
    await expect(card).toHaveClass(whole ? /^(?!.*encore)/ : /encore/);
    // Above the button, never under it: the last one too, once scrolled to.
    for (const i of [0, 9]) {
      const answer = card.getByRole("checkbox").nth(i);
      await answer.click();
      await expect(answer).toHaveAttribute("aria-checked", "true");
      const at = await box(answer);
      expect(at.y + at.height).toBeLessThanOrEqual((await box(card.locator(".pe-n"))).y + 1);
    }

    await card.getByRole("button", { name: "Continuer" }).click();
    await expect(card.getByRole("heading", { name: "Une question bien plus longue" })).toBeVisible();
    await expect(card).toHaveClass(/encore/);
    await oneColumn(card.getByRole("radio"));
    const title = await box(card.getByRole("heading"));
    expect(title.y + title.height).toBeLessThanOrEqual((await box(card.locator(".pe-c"))).y);
    await card.getByRole("radio").nth(9).click();
    await expect(card).not.toHaveClass(/encore/);
    await expect(card.getByRole("radio").nth(9)).toHaveAttribute("aria-checked", "true");
  });
}

test("the page opened on its own says where to reply, and takes none", async ({ page }) => {
  await page.goto("/templates/provence/index.html");
  await expect(page.locator("#s-porte.fermee")).toBeVisible();
  const said = await page.evaluate(async () => {
    const union = (window as unknown as { ProvenceUnion: { ferme(): string | null; envoie(r: { statut: string }): Promise<unknown> } }).ProvenceUnion;
    return { closed: union.ferme(), sent: await union.envoie({ statut: "attending" }).then(() => true, () => false) };
  });
  expect(said.closed).toContain("Ouvre le lien");
  expect(said.sent).toBe(false);
});

test("the glove box is not open while the card is out", async ({ page }) => {
  await page.goto("/guest/demo?template=provence");
  const frame = await driveToTheGate(page);
  await openReplyCard(frame);
  await expect(gloveBox(frame)).toBeHidden();
  await expect(missed(frame)).toBeHidden();
});
