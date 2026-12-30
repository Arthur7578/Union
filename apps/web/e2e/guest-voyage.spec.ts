import { expect, test } from "@playwright/test";
import { bookPage, openGuestBook, tick, voyageFrame, writeAndSend } from "./support/voyage";

// The voyage, Margot and Arthur's own page, on the demo link: no database,
// nothing saved. The reply for real is in guest-voyage-saved.spec.ts.

test("the voyage opens on its key, with its own fonts and none of its test shortcuts", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  const missing: string[] = [];
  page.on("response", (r) => r.url().includes("/templates/voyage/") && r.status() >= 400 && missing.push(r.url()));
  await page.goto("/guest/demo?template=voyage");
  const frame = await voyageFrame(page);
  await expect(frame.getByText("Touche la clé pour démarrer.")).toBeVisible();
  await expect(frame.getByText("Test :")).toHaveCount(0);
  expect(missing).toEqual([]);
  expect(asked.filter((u) => /googleapis|gstatic/.test(u))).toEqual([]);
});

test("a guest answers in the book for themselves and the person they come with", async ({ page }) => {
  await page.goto("/guest/demo?template=voyage");
  const book = await openGuestBook(page);
  await tick(book, /Seras.*tu des nôtres/, "Avec joie !");
  await tick(book, /Laurent sera aussi/, "À regret");
  await tick(book, /quel jour/, "Samedi 12 juin");
  await tick(book, /venir en Provence/, "En train");
  await writeAndSend(book, "Végétarienne");
  await expect(bookPage(book).getByRole("heading")).toHaveText(/Merci/);
});

test("the page opened on its own says where to reply, and takes none", async ({ page }) => {
  await page.goto("/templates/voyage/index.html");
  await expect(page.locator("#s-porte.fermee")).toBeVisible();
  const words = await page.evaluate(() => {
    const questions = { venir: { q: "?", r: [["Avec joie !", "jour", "Oui, avec joie !"]] } };
    (window as unknown as { VoyageUnion: { adapte(q: unknown): void } }).VoyageUnion.adapte(questions);
    return questions.venir;
  });
  expect(words.q).toContain("Ouvre le lien");
  expect(words.r).toEqual([]);
});
