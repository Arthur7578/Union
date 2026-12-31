import { expect, test } from "@playwright/test";
import { driveToTheGate, gloveBox, missed, NO, openReplyCard, voyageFrame, YES } from "./support/voyage";

// The voyage, Margot and Arthur's own page, on the demo link: no database,
// nothing saved. The reply for real is in guest-voyage-saved.spec.ts.

test("the voyage opens on its key, with its own fonts and no missing file", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  const missing: string[] = [];
  page.on("response", (r) => r.url().includes("/templates/voyage/") && r.status() >= 400 && missing.push(r.url()));
  await page.goto("/guest/demo?template=voyage");
  const frame = await voyageFrame(page);
  await expect(frame.getByText("Touche la clé pour démarrer.")).toBeVisible();
  await driveToTheGate(page);
  expect(missing).toEqual([]);
  expect(asked.filter((u) => /googleapis|gstatic/.test(u))).toEqual([]);
});

test("the couple's private shortcut is not in Union", async ({ page }) => {
  await page.goto("/templates/voyage/index.html#nous");
  await expect(page.locator("#s-porte.fermee")).toBeVisible();
  await expect(page.locator('script[src="raccourci.js"]')).toHaveCount(0);
  expect((await page.request.get("/templates/voyage/raccourci.js")).status()).toBe(404);
});

test("the card waits for an answer before it goes", async ({ page }) => {
  await page.goto("/guest/demo?template=voyage");
  const frame = await driveToTheGate(page);
  const card = await openReplyCard(frame);
  await expect(card.getByRole("radio")).toHaveCount(2);
  await card.getByRole("button", { name: "Continuer" }).click();
  await expect(frame.getByText("Coche d’abord ta réponse.")).toBeVisible();
  await card.getByRole("radio", { name: YES }).click();
  await card.getByRole("radio", { name: NO }).click();
  await expect(card.getByRole("radio", { name: YES })).toHaveAttribute("aria-checked", "false");
  await expect(card.getByRole("radio", { name: NO })).toHaveAttribute("aria-checked", "true");
});

test("the page opened on its own says where to reply, and takes none", async ({ page }) => {
  await page.goto("/templates/voyage/index.html");
  await expect(page.locator("#s-porte.fermee")).toBeVisible();
  const said = await page.evaluate(async () => {
    const union = (window as unknown as { VoyageUnion: { ferme(): string | null; envoie(r: { presence: string }): Promise<unknown> } }).VoyageUnion;
    return { closed: union.ferme(), sent: await union.envoie({ presence: "Oui, avec joie !" }).then(() => true, () => false) };
  });
  expect(said.closed).toContain("Ouvre le lien");
  expect(said.sent).toBe(false);
});

test("the glove box is not open while the card is out", async ({ page }) => {
  await page.goto("/guest/demo?template=voyage");
  const frame = await driveToTheGate(page);
  await openReplyCard(frame);
  await expect(gloveBox(frame)).toBeHidden();
  await expect(missed(frame)).toBeHidden();
});
