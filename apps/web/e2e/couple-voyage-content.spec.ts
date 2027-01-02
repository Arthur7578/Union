import type { Page } from "@playwright/test";
import { PAGE_BLOCKS, blockDrawing } from "@union/shared";
import { expect, test } from "./support/organiser";
import { driveToTheGate, inFrench, voyageFrame } from "./support/voyage";

/**
 * What the couple writes in Union, on the page made for them: each part the
 * voyage is said to take (packages/shared/src/pageLook.ts) is read on its
 * drawing, each part it is said to leave out is not there, and what they did
 * not write keeps the drawing's own words.
 */

type Supa = { tables: Record<string, Array<Record<string, unknown>>>; rpcHandlers: Record<string, () => unknown> };

const moment = (id: string, day: string, starts_at: string | null, fr: string) => ({ id, day, starts_at, title: { fr } });

const WRITTEN = {
  page: {
    welcome: { fr: "Un mot pour vous." },
    venue_intro: { fr: "Trois jours au milieu des oliviers." },
    travel_car: { fr: "Le parking est dans le pré." },
    travel_plane: { en: "Fly to Marseille." },
    dress_code: { fr: "Lin et couleurs douces" },
    dress_text: { fr: "Prévois une veste." },
    dress_note: { fr: "Les chapeaux sont bienvenus." },
  },
  moments: [
    moment("m1", "2027-09-10", "19:00:00", "Pétanque au village"),
    moment("m2", "2027-09-11", "15:00:00", "Accueil des invités"),
    moment("m3", "2027-09-11", "16:30:00", "La cérémonie"),
    moment("m4", "2027-09-11", "20:00:00", "Dîner"),
    moment("m5", "2027-09-11", "23:00:00", "La fête"),
    moment("m6", "2027-09-12", null, "Brunch au bord de l'eau"),
  ],
  faq: [{ id: "q1", question: { fr: "Les enfants sont-ils invités ?" }, answer: { fr: "Oui." } }],
  stays: [
    { id: "s1", name: "Au domaine", guest_text: { fr: "Douze lits dans la grande maison.\n\n<b>Demande-nous</b>." } },
    { id: "s2", name: "Maison de famille", guest_text: { fr: "Chez les cousins." } },
  ],
  card: { front_intro: { fr: "se marient, et t'attendent" }, hope: { en: "We hope to see you." } },
};

function wrote(supabase: unknown, { page = {}, moments = [], faq = [], stays = [], card = {} }: Partial<Record<keyof typeof WRITTEN, unknown>>) {
  const supa = supabase as Supa;
  supa.tables.guest_pages = [{ wedding_id: "wedding-1", template: "voyage", bespoke_template: "voyage" }];
  supa.rpcHandlers.get_wedding_page_by_join_code = () => ({
    wedding: {
      partner_one: "Margot", partner_two: "Arthur", first_day: "2027-09-10", last_day: "2027-09-12", venue_name: "Bastide de Valombrelle",
      address_visibility: "venue", address: { line: null, postal_code: "13100", city: "Aix-en-Provence", area: null, country: "France" },
      allow_rsvp_maybe: false, guest_modules: {}, default_locale: "fr", faire_part_copy: card,
    },
    guest_page: { page: { template: "voyage", palette: [], ...(page as object) }, moments, faq, stays },
    rsvp_form: { title: null, subtitle: null, label_attending: null, label_maybe: null, label_declined: null, published: true, opens_at: null, closes_at: null },
  });
}

/** The road's stops as they are drawn: day by day. Margot shows no hour. */
const road = (page: Page) =>
  page.locator("iframe.voy-page").contentFrame().locator(".hz-st").evaluateAll((all) =>
    all.map((s) => [s.querySelector(".hz-time")!.textContent, s.querySelector(".hz-lb")!.textContent].filter(Boolean).join(" ")),
  );

test("the voyage shows what the couple wrote in French, each part on its drawing", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, WRITTEN);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/guest/preview");
  const frame = await voyageFrame(page);

  // The card: their line, and Margot's where they wrote nothing in French.
  await expect(frame.locator(".fpe-i")).toHaveText("se marient, et t'attendent");
  await expect(frame.locator(".fpe-d")).toHaveText("Du 11 au 13 juin 2027");
  await expect(frame.locator(".fpe-v")).toContainText("Ta présence rendra");

  // The venue, with the address they show and no more.
  await expect(frame.locator(".dm-t")).toHaveText("Bastide de Valombrelle");
  await expect(frame.locator(".dm-p")).toHaveText("13100 Aix-en-Provence");
  await expect(frame.locator(".dm-txt")).toHaveText("Trois jours au milieu des oliviers.");

  // The weekend: four scenes, their own days, no hour.
  expect(await road(page)).toEqual(["Pétanque au village", "La cérémonie", "Dîner et fête", "Brunch au bord de l'eau"]);
  await expect(frame.locator(".hz-day")).toHaveText([/Vendredi\s*10 septembre/, /Samedi\s*11 septembre/, /Dimanche\s*12 septembre/]);

  // The suitcase, the ways there, the cards for the night.
  await expect(frame.locator(".mal-m p")).toHaveText(["Lin et couleurs douces", "Les chapeaux sont bienvenus."]);
  await expect(frame.locator(".cd-domaine .cd-x")).toContainText("Douze lits dans la grande maison.");
  // Their text stays text.
  await expect(frame.locator(".cd-domaine .cd-x")).toContainText("<b>Demande-nous</b>.");
  await expect(frame.locator(".cd-venturi .cd-x")).toContainText("Nous y avons réservé des chambres");

  // What it is said to leave out is nowhere.
  const all = await frame.locator("body").innerHTML();
  for (const text of ["Un mot pour vous", "Les enfants sont-ils", "Chez les cousins", "Accueil des invités", "Prévois une veste", "Fly to Marseille", "We hope to see you"]) {
    expect(all, text).not.toContain(text);
  }
  expect(errors).toEqual([]);
});

test("nothing written: the voyage keeps the words it was drawn with", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, {});
  await page.goto("/guest/preview");
  const frame = await voyageFrame(page);
  await expect(frame.locator(".fpe-p")).toContainText("Tu occupes une place");
  expect(await road(page)).toEqual(["Pétanque et dîner", "Cérémonie", "Dîner et fête", "Brunch, piscine et beach-volley"]);
  await expect(frame.locator(".mal-m")).toHaveCount(0);
  await expect(frame.locator(".mal-c")).toHaveAttribute("alt", /Élégant, estival/);
});

test("the ways there open on their text, and the drive still reaches the gate", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, WRITTEN);
  await page.goto("/guest/preview");
  const frame = await driveToTheGate(page);
  await expect(frame.getByText("Vous êtes arrivés")).toBeVisible();
  // Read where it is written: the map only opens once it has unfolded.
  const note = await frame.evaluate(() => {
    document.querySelector(".rte")!.classList.add("finie");
    (document.querySelector(".rt-auto") as HTMLElement).click();
    const paper = document.querySelector(".rt-p")!;
    return { text: paper.querySelector(".rt-t")!.textContent, to: new URL(paper.querySelector("a")!.href).searchParams.get("destination") };
  });
  expect(note).toEqual({ text: "Le parking est dans le pré.", to: "Bastide de Valombrelle, 13100 Aix-en-Provence" });
});

test("step 2 says of each part whether the voyage shows it, some of it, or none", async ({ page, supabase }) => {
  wrote(supabase, {});
  await page.goto("/guests/modules");
  const list = page.getByRole("group", { name: "Your page, part by part" });
  await expect(list.getByText("Partly with the Provence look").first()).toBeVisible();
  const said = { partly: "Partly with the Provence look", hidden: "Hidden with the Provence look", whole: "Ready" };
  for (const [i, block] of PAGE_BLOCKS.entries()) {
    await expect(list.locator(".ds-page-part").nth(i), block).toContainText(said[blockDrawing("voyage", block)]);
  }
  await expect(list).toContainText("Used: pétanque, ceremony, dinner and brunch");
  // Its scenes follow one another: no switch pretends to remove one.
  await expect(list.getByRole("switch")).toHaveCount(0);

  await list.getByRole("link", { name: /Edit · The programme/ }).click();
  await expect(page.getByRole("note")).toContainText("Four scenes are drawn");
  await page.goto("/guests/page-content?part=faq");
  await expect(page.getByRole("note")).toContainText("Hidden with the Provence look");
  await page.goto("/guests/faire-part");
  await expect(page.getByRole("note")).toContainText("Used on the card");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
