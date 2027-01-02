import type { Page } from "@playwright/test";
import { PAGE_BLOCKS, blockDrawing } from "@union/shared";
import { expect, test } from "./support/organiser";
import { driveToTheGate, inFrench, openReplyCard, openTheQuestions, provenceFrame, seeTheThree, toTheCar, toTheWheel } from "./support/provence";

/**
 * What the couple writes in Union, on the page made for them: each part the
 * provence is said to take (packages/shared/src/pageLook.ts) is read on its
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

function wrote(supabase: unknown, { page = {}, moments = [], faq = [], stays = [], card = {}, modules = {}, place = {}, rsvp = {} }: Partial<Record<keyof typeof WRITTEN | "modules" | "place" | "rsvp", unknown>>) {
  const supa = supabase as Supa;
  supa.tables.guest_pages = [{ wedding_id: "wedding-1", template: "provence", bespoke_template: "provence" }];
  supa.rpcHandlers.get_wedding_page_by_join_code = () => ({
    wedding: {
      partner_one: "Margot", partner_two: "Arthur", first_day: "2027-09-10", last_day: "2027-09-12", venue_name: "Bastide de Valombrelle",
      address_visibility: "venue", address: { line: null, postal_code: "13100", city: "Aix-en-Provence", area: null, country: "France" },
      allow_rsvp_maybe: false, guest_modules: modules, default_locale: "fr", faire_part_copy: card, ...(place as object),
    },
    guest_page: { page: { template: "provence", palette: [], ...(page as object) }, moments, faq, stays },
    rsvp_form: { title: null, subtitle: null, label_attending: null, label_maybe: null, label_declined: null, published: true, opens_at: null, closes_at: null, ...(rsvp as object) },
  });
}

/** The road's stops as they are drawn: day by day. Margot shows no hour. */
const road = (page: Page) =>
  page.locator("iframe.prov-page").contentFrame().locator(".hz-st").evaluateAll((all) =>
    all.map((s) => [s.querySelector(".hz-time")!.textContent, s.querySelector(".hz-lb")!.textContent].filter(Boolean).join(" ")),
  );

test("Provence shows what the couple wrote in French, each part on its drawing", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, WRITTEN);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/guest/preview");
  const frame = await provenceFrame(page);

  // The card: their line, Margot's where they wrote nothing in French, and the
  // wedding's own days (the drawing's were Margot and Arthur's).
  await expect(frame.locator(".fpe-i")).toHaveText("se marient, et t'attendent");
  await expect(frame.locator(".fpe-d")).toHaveText("Du 10 au 12 septembre 2027");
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
  for (const text of ["Un mot pour vous", "Chez les cousins", "Accueil des invités", "Prévois une veste", "Fly to Marseille", "We hope to see you"]) {
    expect(all, text).not.toContain(text);
  }
  expect(errors).toEqual([]);
});

test("nothing written: Provence keeps the words it was drawn with", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Colours are not words: none chosen means no fabric (tested below).
  wrote(supabase, { page: { palette: [{ color: "#CFD6B4" }] } });
  await page.goto("/guest/preview");
  const frame = await provenceFrame(page);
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

test("the couple's questions are in the glove box, as they wrote them", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const long = "Que faire si mon train arrive très en retard le vendredi soir, après le dernier car pour Trets ?";
  wrote(supabase, { faq: [...WRITTEN.faq, { id: "q2", question: { fr: long }, answer: { fr: "Appelle-nous.\n<b>On vient</b> te chercher." } }] });
  await page.goto("/guest/preview");
  const sheet = await openTheQuestions(await toTheWheel(page), "fr");
  const asked = sheet.getByRole("listitem").getByRole("button");
  await expect(asked).toHaveText(["1. Les enfants sont-ils invités ?", `2. ${long}`]);
  // A long one is read whole, next to its "+", and its answer opens under it.
  const fits = await asked.last().evaluate((b) => {
    const [row, words, plus] = [b, b.querySelector("span")!, b.querySelector("i")!].map((e) => e.getBoundingClientRect());
    return { above: words.top >= row.top, below: words.bottom <= row.bottom, beside: words.right <= plus.left };
  });
  expect(fits).toEqual({ above: true, below: true, beside: true });
  await asked.last().click();
  await expect(sheet.getByText("<b>On vient</b> te chercher.")).toBeInViewport();
  // Even tapped while the sheet is still fading in.
  await sheet.getByRole("button", { name: "Retour à la voiture" }).click();
  await expect(sheet).toBeHidden();
});

const COLOURS = ["#F0E7DE", "#F2E0C8", "#CFD6B4", "#88875F", "#D3CEE6", "#E4E0EA", "#EFCBCA", "#DB9468", "#B98E68", "#1F2A44"];

test("the suitcase holds one piece of fabric per colour of the couple's palette, from none to ten", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const count of [0, 3, 10]) {
    const palette = COLOURS.slice(0, count).map((color, i) => ({ color, name: { fr: `Teinte ${i + 1}` } }));
    wrote(supabase, { page: { palette } });
    await page.goto("/guest/preview");
    const frame = await provenceFrame(page);
    await expect(frame.locator(".mal-p i")).toHaveCount(count);
    const drawn = () => frame.evaluate(() => {
      const lid = document.querySelector(".mal-c")!.getBoundingClientRect();
      const pieces = [...document.querySelectorAll<HTMLElement>(".mal-p i")];
      const boxes = pieces.map((i) => i.getBoundingClientRect());
      return {
        colours: pieces.map((i) => i.style.getPropertyValue("--c")),
        // On the paper of the lid, and side by side.
        inside: boxes.every((b) => b.left > lid.left + lid.width * 0.1 && b.right < lid.right - lid.width * 0.1 && b.bottom < lid.top + lid.height * 0.83),
        apart: boxes.every((b, i) => boxes.every((c, j) => i === j || b.right <= c.left + 1 || c.right <= b.left + 1 || b.bottom <= c.top + 1 || c.bottom <= b.top + 1)),
      };
    });
    // Once the scene has its size: it is drawn hidden, ahead of being opened.
    await expect.poll(drawn, { message: `${count} colours` }).toEqual({ colours: COLOURS.slice(0, count), inside: true, apart: true });
    if (count) await expect(frame.locator(".mal-p")).toHaveAttribute("aria-label", palette.map((p) => p.name.fr).join(", "));
    // No fabric: the sentence takes the room they leave.
    await expect(frame.locator(".mal-m.seul")).toHaveCount(count ? 0 : 1);
  }
});

for (const [look, list] of [["classic", ".wp-swatches"], ["medallion", ".dc-dabs"], ["carton", ".palette"]]) {
  test(`ten colours fit on the "${look}" look too, side by side`, async ({ page, supabase }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const names = ["Ivoire", "Sable", "Sauge", "Olive", "Lavande", "Lilas", "Rose poudré", "Terracotta", "Brun", "Bleu nuit"];
    wrote(supabase, { page: { palette: COLOURS.map((color, i) => ({ color, name: { fr: names[i], en: names[i] } })) } });
    await page.goto(`/guest/preview?template=${look}`);
    if (look === "classic") await page.getByRole("button", { name: "See the rest" }).click();
    const swatches = page.locator(`${list} li`);
    await expect(swatches).toHaveCount(10);
    await swatches.last().scrollIntoViewIfNeeded();
    await expect(page.locator(list)).toContainText("Terracotta");
    const drawn = await swatches.evaluateAll((all) => {
      const boxes = all.map((li) => li.getBoundingClientRect());
      return {
        inside: boxes.every((b) => b.left >= 0 && b.right <= document.documentElement.clientWidth),
        apart: boxes.every((b, i) => boxes.every((c, j) => i === j || b.right <= c.left + 1 || c.right <= b.left + 1 || b.bottom <= c.top + 1 || c.bottom <= b.top + 1)),
        smallest: Math.min(...boxes.map((b) => b.width)) >= 32,
      };
    });
    expect(drawn).toEqual({ inside: true, apart: true, smallest: true });
  });
}

/** What the server sends at each level of "address visible to your guests", and
 *  what the page may then say, its own words and pictures included. */
const VENUE = { venue_name: "Bastide de Valombrelle" };
const TOWN = { line: null, postal_code: "13100", city: "Aix-en-Provence", area: null, country: "France" };
const LEVELS = {
  hidden: { place: { venue_name: null, address: null }, name: "Domaine", address: "", to: null },
  area: { place: { venue_name: null, address: { line: null, postal_code: null, city: null, area: "Provence", country: "France" } }, name: "Domaine", address: "Provence", to: null },
  partial: { place: { venue_name: null, address: TOWN }, name: "Domaine", address: "13100 Aix-en-Provence", to: "13100 Aix-en-Provence" },
  venue: { place: { ...VENUE, address: TOWN }, name: "Bastide de Valombrelle", address: "13100 Aix-en-Provence", to: "Bastide de Valombrelle, 13100 Aix-en-Provence" },
  full: {
    place: { ...VENUE, address: { ...TOWN, line: "12 chemin des Oliviers" } },
    name: "Bastide de Valombrelle", address: "12 chemin des Oliviers, 13100 Aix-en-Provence", to: "Bastide de Valombrelle, 12 chemin des Oliviers, 13100 Aix-en-Provence",
  },
};
for (const [level, { place, name, address, to }] of Object.entries(LEVELS)) {
  test(`address shown to guests, "${level}": the page says that much and no more`, async ({ page, supabase }) => {
    await inFrench(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    wrote(supabase, { place: { address_visibility: level, ...place } });
    await page.goto("/guest/preview");
    const frame = await provenceFrame(page);
    await expect(frame.locator(".dm-t")).toHaveText(name);
    await expect(frame.locator(".dm-p")).toHaveText(address);
    const said = await frame.evaluate(() => {
      // Every way there, then the questions: both are built when first opened.
      document.querySelector(".rte")!.classList.add("finie");
      const ways = ["auto", "train", "avion"].map((way) => {
        (document.querySelector(`.rt-${way}`) as HTMLElement).click();
        const links = [...document.querySelectorAll<HTMLAnchorElement>(".rt-p a")].filter((a) => !a.hidden);
        const to = links.map((a) => new URL(a.href).searchParams.get("destination"));
        (document.querySelector(".rt-x") as HTMLElement).click();
        return { way, to, text: document.querySelector(".rt-t")!.textContent! };
      });
      (window as unknown as { QuestionsProvence(back: () => void): { montre(on: boolean): void } }).QuestionsProvence(() => {}).montre(true);
      return { ways, sheet: document.querySelector(".ta-q")!.textContent!, map: document.querySelector<HTMLImageElement>(".rte-fin")!.dataset.u };
    });
    expect(said.ways.map((w) => w.to)).toEqual(to ? [[to], [to, "Trets, 13530"], [to]] : [[], [], []]);
    // The venue's name is painted on the map; the street is in an answer.
    const named = level === "venue" || level === "full";
    expect(said.map).toBe(named ? "cv-ouverte.webp" : "cv-ouverte-sans.webp");
    expect(said.sheet.includes("3173 Route de Saint-Maximin")).toBe(level === "full");
    const all = JSON.stringify(said) + (await frame.locator("#s-date").innerText());
    if (!named) expect(all).not.toMatch(/Pommé|Valombrelle/);
    if (!to) expect(all).not.toMatch(/Trets|Aix-en/);
  });
}

for (const [form, closes_at, answer] of [
  ["a closing date", "2027-01-31T22:59:59+00:00", "Oui, jusqu’au 31 janvier 2027."],
  ["no closing date", null, "Oui, à tout moment."],
] as const) {
  test(`no question written, a form with ${form}: the drawing's own says until when a reply can change`, async ({ page, supabase }) => {
    await inFrench(page);
    wrote(supabase, { rsvp: { closes_at } });
    await page.goto("/guest/preview");
    const sheet = await openTheQuestions(await toTheCar(page), "fr");
    await sheet.getByRole("button", { name: "Puis-je modifier ma réponse ?" }).click();
    await expect(sheet.getByText(answer)).toBeVisible();
    await expect(sheet.getByText("12 mai")).toHaveCount(0);
  });
}

test("no question written: the glove box holds the drawing's own", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Her first answer gives the street: it is there only when the couple show it.
  wrote(supabase, { place: { address_visibility: "full", ...LEVELS.full.place } });
  await page.goto("/guest/preview");
  const sheet = await openTheQuestions(await toTheWheel(page), "fr");
  await expect(sheet.getByRole("listitem")).toHaveCount(9);
  await sheet.getByRole("button", { name: "À quelle heure dois-je arriver ?" }).click();
  await expect(sheet.getByText("la cérémonie commence à 17h")).toBeVisible();
});

test("the four subjects are read in any order, the questions first if the guest likes", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, { faq: WRITTEN.faq });
  await page.goto("/guest/preview");
  // The box belongs to the car: nothing of it on the screens before.
  await expect((await provenceFrame(page)).locator(".co-bg")).toBeHidden();
  const frame = await toTheCar(page);
  const sheet = await openTheQuestions(frame, "fr");
  await expect(sheet.getByRole("listitem")).toHaveCount(1);
  await sheet.getByRole("button", { name: "Fermer les questions" }).click();
  await expect(sheet).toBeHidden();
  await expect(frame.getByText("Continue ta découverte,")).toBeVisible();

  // The key is announced once the four have been seen, whichever came last.
  await seeTheThree(frame);
  await expect(frame.getByRole("heading", { name: "Alors, tu nous rejoins" })).toBeVisible();
});

test("a tap while the light is still fading is not lost, on the way in or back", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, {});
  await page.goto("/guest/preview");
  const frame = await toTheCar(page);
  const back = frame.locator(".co-ret");
  /** Taps `next` in the very frame `first` has taken us where it leads, the light still on. */
  const tapTwice = (first: string, next: string) =>
    frame.evaluate(
      ([a, b]) =>
        new Promise<void>((done) => {
          const on = (s: string) => document.querySelector<HTMLElement>(s)!;
          const was = on(".co-ret").getAttribute("aria-label");
          new MutationObserver((_, o) => {
            if (on(".co-ret").getAttribute("aria-label") === was) return;
            o.disconnect();
            on(b).click();
            done();
          }).observe(on(".co-ret"), { attributes: true, attributeFilter: ["aria-label"] });
          on(a).click();
        }),
      [first, next],
    );
  const MAP = ".co-v:not(.dp-v) .co-carte";
  const SUITCASE = ".co-v:not(.dp-v) .co-mallette";
  // In, and straight back to the car.
  await tapTwice(MAP, ".co-ret");
  await expect(back).toHaveAccessibleName("Retour au week-end");
  await expect(frame.locator(".co-l")).toBeHidden();
  // Out of the map, and straight into the suitcase.
  await frame.locator(MAP).click();
  await expect(back).toHaveAccessibleName("Retour à la voiture");
  await expect(frame.locator(".co-l")).toBeHidden();
  await tapTwice(".co-ret", SUITCASE);
  await expect(back).toHaveAccessibleName("Retour à la voiture");
  await expect(frame.locator(".co-mallette .co-et.vu, .et-tenue.vu").first()).toBeAttached();
});

test("questions turned off: no glove box on the way, and the key follows the three objects", async ({ page, supabase }) => {
  await inFrench(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  wrote(supabase, { ...WRITTEN, modules: { faq: false } });
  await page.goto("/guest/preview");
  const frame = await toTheWheel(page);
  await expect(frame.getByRole("heading", { name: "Alors, tu nous rejoins" })).toBeVisible();
  await expect(frame.locator(".co-bg")).toHaveCount(0);
  expect(await frame.locator("body").innerHTML()).not.toContain("Les enfants sont-ils");
});

test("an organiser turns the questions off and on from step 2", async ({ page, supabase }) => {
  wrote(supabase, {});
  await page.goto("/guests/modules");
  const part = page.getByRole("group", { name: "Questions", exact: true });
  const sw = part.getByRole("switch", { name: "Questions" });
  await expect(sw).toBeChecked();
  await expect(part).toContainText("your guests read the drawing's questions");
  await sw.click();
  await expect(part).toContainText("Off");
  await expect.poll(() => supabase.tables.weddings[0].guest_modules).toEqual({ faq: false });
  await page.reload();
  await expect(sw).not.toBeChecked();
  await sw.click();
  await expect.poll(() => supabase.tables.weddings[0].guest_modules).toEqual({});
});

test("step 2 says of each part whether Provence shows it, some of it, or none", async ({ page, supabase }) => {
  wrote(supabase, {});
  await page.goto("/guests/modules");
  const list = page.getByRole("group", { name: "Your page, part by part" });
  await expect(list.getByText("Partly with the Provence look").first()).toBeVisible();
  const said = { partly: "Partly with the Provence look", hidden: "Hidden with the Provence look", whole: "Ready" };
  for (const [i, block] of PAGE_BLOCKS.entries()) {
    await expect(list.locator(".ds-page-part").nth(i), block).toContainText(said[blockDrawing("provence", block)]);
  }
  await expect(list).toContainText("Used: pétanque, ceremony, dinner and brunch");
  // Its scenes follow one another: no switch pretends to remove one. Only the
  // questions, in their glove box, can be left out.
  await expect(list.getByRole("switch")).toHaveCount(1);
  await expect(list.getByRole("switch", { name: "Questions" })).toBeVisible();

  await list.getByRole("link", { name: /Edit · The programme/ }).click();
  await expect(page.getByRole("note")).toContainText("Four scenes are drawn");
  await page.goto("/guests/page-content?part=word");
  await expect(page.getByRole("note")).toContainText("Hidden with the Provence look");
  await page.goto("/guests/faire-part");
  await expect(page.getByRole("note")).toContainText("Used on the card");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the reply card asks with the form's own words, in the couple's order, and the drawing says their sentences", async ({ page, supabase }) => {
  test.slow();
  await inFrench(page);
  wrote(supabase, {
    place: { allow_rsvp_maybe: true },
    moments: WRITTEN.moments,
    page: {
      look_words: {
        start_title: { fr: "Monte avec nous" },
        drive_title: { fr: "En <b>route</b> & en chemin" },
        gate_title: { fr: "Nous y voilà !" },
        ask_guest: { fr: "{prénom}, on compte sur toi ?" },
      },
    },
    rsvp: {
      title: { fr: "Votre présence" },
      subtitle: { fr: "Dis-nous tout." },
      label_attending: { fr: "Je serai là !" },
      label_declined: { fr: "Je ne pourrai pas venir" },
      answer_order: ["maybe", "declined", "attending"],
    },
  });
  await page.goto("/guest/preview");
  const frame = await provenceFrame(page);
  await expect(frame.locator(".cl-h")).toHaveText("Monte avec nous");
  // Their own wedding's dates, where the card's line was left empty.
  await expect(frame.locator(".fpe-d")).toHaveText("Du 10 au 12 septembre 2027");
  // Text, never markup.
  await expect(frame.locator(".co .ov-k, .co .ov-t").filter({ hasText: "En ‹b›route‹/b› & en chemin" })).toHaveCount(1);
  await frame.locator("#s-porte").waitFor();

  await page.goto("/guest/preview");
  const gate = await driveToTheGate(page, /Nous y voilà/);
  await expect(gate.getByRole("heading", { name: "Votre présence" })).toBeVisible({ timeout: 15_000 });
  await expect(gate.getByText("Dis-nous tout.")).toBeVisible();
  const card = await openReplyCard(gate);
  // Nobody is known behind the group link: the question does without a name.
  await expect(card.getByRole("heading", { name: "On compte sur toi" })).toBeVisible();
  // What they left empty keeps Margot's words.
  await expect(card.getByRole("radio")).toHaveText(["Je ne sais pas encore", "Je ne pourrai pas venir", /Je serai là/]);
  await expect(card.getByText("11 septembre 2027")).toBeVisible();
});
