import { expect, test } from "@playwright/test";
import { driveIn, driveToTheGate, fireworks, gloveBox, inFrench, missed, NO, openReplyCard, question, provenceFrame, YES } from "./support/provence";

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
