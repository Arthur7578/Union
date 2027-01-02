import { expect, test, type Frame } from "@playwright/test";
import { driveIn, driveToTheGate, fireworks, inFrench, LONG, openReplyCard, question, reply, voyageFrame } from "./support/voyage";

// The Provence look ("voyage") in English, on the demo link: its words, those
// painted in its pictures, and the way to change language before it starts.

/** Names stay as they are in any language. */
const NAMES = /Hôtel|Mount Ventùri|Vallée de l’Arc|Domaine de la Pommé|Bastide de Valombrelle|chemin des Oliviers|Route de Saint-Maximin|Pétanque|Marseille Saint-Charles|Français|Langue/gi;
const FRENCH = /[àâçéèêëîïôùûœ]|\b(le|la|les|des|du|de|et|tu|ton|ta|pour|dans|nous|vous|une?|est|ou|au|aux|en voiture|jours|retour|juin)\b/i;

/** Every text of the page, the ones read aloud included, that still looks French. */
const frenchLeft = async (frame: Frame) => {
  const all = await frame.evaluate(() => {
    const said: string[] = [document.title];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n instanceof Element) said.push(...["aria-label", "alt", "title", "placeholder"].map((k) => n.getAttribute(k) ?? ""));
      else if (!n.parentElement?.closest("script, style")) said.push(n.nodeValue ?? "");
    }
    return said.map((s) => s.trim()).filter(Boolean);
  });
  return all.filter((s) => FRENCH.test(s.replace(NAMES, "")));
};

/** The pictures with words in them, as the page asked for them. */
const PAINTED = ["cd-venturi", "cd-arc", "cd-logement", "cd-domaine", "cv-ouverte", "ma2-couvercle-nu", "vo-carte", "vo-photos"];

test("in English, no French is left, from the key to the fireworks", async ({ page }) => {
  test.slow();
  const asked: string[] = [];
  const missing: string[] = [];
  page.on("response", (r) => {
    asked.push(r.url());
    if (r.url().includes("/templates/voyage/") && r.status() >= 400) missing.push(r.url());
  });
  await page.goto("/guest/demo?template=voyage");
  await expect((await voyageFrame(page)).getByText("Tap the key to start.")).toBeVisible();
  const frame = await driveToTheGate(page);
  expect(await frame.evaluate(() => document.documentElement.lang)).toBe("en");
  expect(await frenchLeft(frame)).toEqual([]);

  const card = await openReplyCard(frame);
  expect(await frenchLeft(frame)).toEqual([]);
  const DIET = /allergies/;
  const NOTE = /Anything else/;
  const asks: Array<[string | RegExp, "Continue" | "Skip" | "Skip and send", string?]> = [
    [/, will you be joining us/, "Continue", "Yes, with joy"],
    [DIET, "Skip"],
    [NOTE, "Skip"],
    [/Will Laurent be joining us/, "Continue", "Yes, with joy"],
    [DIET, "Skip"],
    [NOTE, "Skip and send"],
  ];
  for (const [title, button, tick] of asks) {
    await expect(card.getByRole("heading", { name: title })).toBeVisible();
    expect(await frenchLeft(frame)).toEqual([]);
    await question(frame, title, button, { tick });
  }
  await expect(frame.locator(".dp.oui")).toBeAttached(LONG);
  expect(await frenchLeft(frame)).toEqual([]);
  await driveIn(frame);
  await expect(fireworks(frame)).toBeAttached();
  expect(await frenchLeft(frame)).toEqual([]);

  for (const name of PAINTED) {
    expect(asked.some((u) => u.endsWith(`/${name}-en.webp`)), `${name} in English`).toBe(true);
    expect(asked.some((u) => u.endsWith(`/${name}.webp`)), `${name} in French`).toBe(false);
  }
  expect(missing).toEqual([]);
});

test("the guest changes language on the first screen, and is not asked again further on", async ({ page }) => {
  await inFrench(page);
  await page.goto("/guest/demo?template=voyage");
  let frame = await voyageFrame(page);
  await expect(frame.getByText("Touche la clé pour démarrer.")).toBeVisible();
  const choice = frame.getByRole("group", { name: "Langue / Language" });
  await expect(choice.getByRole("button", { name: "Français" })).toHaveAttribute("aria-pressed", "true");
  for (const box of await choice.getByRole("button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().toJSON()))) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await choice.getByRole("button", { name: "English" }).tap();

  await expect(page.locator("iframe.voy-page").contentFrame().getByText("Tap the key to start.")).toBeVisible();
  // Kept for the next visit.
  await page.reload();
  frame = await voyageFrame(page);
  await expect(frame.getByText("Tap the key to start.")).toBeVisible();

  // Tapping the key starts the car; the choice stays until the envelope opens.
  const english = frame.getByRole("button", { name: "English" });
  await frame.getByRole("button", { name: "Tap the key to start the car" }).tap();
  await expect(frame.getByText("We have something to tell you")).toBeVisible();
  await expect(english).toBeVisible();
  // Only the envelope opens it, a small part of its button.
  await frame.locator("#s-porte .ov-e").tap();
  await expect(english).toBeHidden();
});

test("in French, the page is Margot's, word for word and picture for picture", async ({ page }) => {
  await inFrench(page);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await page.goto("/guest/demo?template=voyage");
  const frame = await driveToTheGate(page);
  await reply(frame, "Oui, avec joie");
  await expect(frame.locator(".mal")).toBeAttached();
  expect(asked.filter((u) => u.endsWith("-en.webp"))).toEqual([]);
});
