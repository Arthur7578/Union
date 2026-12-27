import { expect, test, type Page } from "@playwright/test";
import { demoDate } from "./support/demoDate";

// The carton template of the wedding page (Margot's card), on the `demo`
// guest link: no Supabase, at phone size.

/** The suite runs with reduced motion; the opening needs it on. */
async function open(page: Page, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  await page.emulateMedia({ reducedMotion });
  await page.goto("/guest/demo?template=carton");
  await expect(page.locator(".ctn[data-ready]")).toBeAttached();
}

const chips = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const calendar = (page: Page) => page.getByRole("link", { name: "Add to my calendar" });

/** Scrolls the opening to `screens` screen heights. */
const scrollTo = (page: Page, screens: number) =>
  page.locator("#screen").evaluate((el, n) => el.scrollTo(0, el.clientHeight * n), screens);

async function reply(page: Page, answer: string) {
  await chips(page).getByRole("link", { name: "Reply" }).click();
  await page.locator("#s-reponse").getByRole("button", { name: answer }).click();
  const rsvp = page.getByRole("dialog", { name: "Attendance RSVP" });
  await expect(rsvp).toBeVisible();
  const send = rsvp.getByRole("button", { name: "Send", exact: true });
  const ok = rsvp.getByRole("button", { name: "OK", exact: true });
  while (!(await send.isVisible())) {
    const heading = await rsvp.getByRole("heading").first().textContent();
    await ok.click();
    await expect(rsvp.getByRole("heading").first()).not.toHaveText(heading ?? "");
  }
  await send.click();
  await expect(rsvp.getByRole("button", { name: "Back to the invitation" })).toBeVisible();
  return rsvp;
}

test.describe("wedding page, card look (demo link)", () => {
  test("opens on the date, turns the photo into the card, then drives through the programme", async ({ page }) => {
    await open(page);
    await expect(page.getByText(demoDate.figures)).toBeInViewport();
    const card = page.getByRole("group", { name: "Wedding invitation" });
    await expect(card).toBeHidden();

    await scrollTo(page, 3.9);
    await expect(card).toBeVisible();
    await expect(card.getByRole("heading", { level: 1 })).toHaveText(/Margot\s*&\s*Arthur/);
    await expect(card).toContainText(demoDate.long.replace(/,(?= \d{4}$)/, ""));

    await scrollTo(page, 7.4);
    await expect(page.locator(".v-text").getByRole("heading", { name: "Bastide de Valombrelle" })).toBeInViewport();

    await chips(page).getByRole("link", { name: "The day" }).click();
    const programme = page.getByRole("region", { name: "How the day unfolds" });
    await expect(programme.getByRole("heading", { name: "The ceremony" })).toBeInViewport();
    await expect(programme.getByText("4:30 pm")).toBeVisible();
  });

  test("reads every part from its chip", async ({ page }) => {
    await open(page);
    await chips(page).getByRole("link", { name: "The venue" }).click();
    const venue = page.locator("#s-lieu");
    await expect(venue.getByRole("heading", { name: "How to join us?" })).toBeInViewport();
    await expect(venue.getByText("By train")).toBeVisible();
    await expect(venue.getByText("Hôtel des Platanes")).toBeVisible();

    await chips(page).getByRole("link", { name: "What to wear" }).click();
    await expect(page.getByRole("list", { name: "The wedding palette" }).getByRole("listitem")).toHaveCount(6);

    await chips(page).getByRole("link", { name: "Questions" }).click();
    await page.getByText("Are children welcome?").click();
    await expect(page.getByText("Yes, gladly.")).toBeVisible();
  });

  for (const answer of ["Attending", "Declined", "Not sure yet"]) {
    test(`offers the calendar at the end of the reply, not before: ${answer}`, async ({ page }) => {
      await open(page);
      await expect(calendar(page)).toHaveCount(0);

      const rsvp = await reply(page, answer);
      await expect(rsvp.getByRole("link", { name: "Add to my calendar" })).toHaveAttribute("href", "/guest/demo/calendar.ics?lang=en");
      await rsvp.getByRole("button", { name: "Back to the invitation" }).click();
      await expect(rsvp).toBeHidden();
      // Still there, on the page, for a guest who comes back later.
      await expect(page.locator("#s-reponse").getByRole("link", { name: "Add to my calendar" })).toBeVisible();
    });
  }

  test("the calendar link gives the whole wedding as one event", async ({ request }) => {
    const res = await request.get("/guest/demo/calendar.ics?lang=en");
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const body = await res.text();
    expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(body).toContain("SUMMARY:Margot & Arthur: the wedding");
  });

  test("on a screen shortened by browser bars, the date never covers the photo", async ({ page }) => {
    // English: the longest date in words. Heights: a phone with its bars, a small phone.
    for (const [width, height] of [[393, 609], [375, 553], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await open(page);
      await scrollTo(page, 1.8);
      // The scene is drawn on the frame after the scroll: wait for it.
      await expect(async () => {
        const [figures, photo, words] = await Promise.all(
          [".o-num", ".o-photo", ".o-words"].map((sel) => page.locator(sel).boundingBox()),
        );
        expect(figures!.y + figures!.height).toBeLessThanOrEqual(photo!.y);
        expect(photo!.y + photo!.height).toBeLessThanOrEqual(words!.y);
        expect(words!.y + words!.height).toBeLessThanOrEqual(height);
      }).toPass({ timeout: 5000 });
    }
  });

  test("the palette is one row of brush dabs that touch, their names read aloud", async ({ page }) => {
    await open(page);
    await chips(page).getByRole("link", { name: "What to wear" }).click();
    const dabs = page.getByRole("list", { name: "The wedding palette" }).getByRole("listitem");
    await expect(dabs.first()).toHaveText("Sage");
    const boxes = await dabs.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].left - boxes[i - 1].right).toBeLessThan(1);
    await expect(dabs.first()).toHaveCSS("--paint", /^#/);
  });

  test("the programme is the drive alone, without a second list", async ({ page }) => {
    await open(page);
    await expect(page.getByText("The programme in detail")).toHaveCount(0);
    await expect(page.locator(".plist")).toHaveCount(0);
  });

  test("nothing spills sideways on a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page);
    const spill = await page.locator("#screen").evaluate((el) => {
      const right = el.getBoundingClientRect().right;
      return [...el.querySelectorAll(".sec :is(h2,h3,h4,p,a,button,li,b)")]
        .filter((e) => e.getBoundingClientRect().right > right + 1)
        .map((e) => e.textContent);
    });
    expect(spill).toEqual([]);
  });

  test("still reads, with no motion, for a guest who asks for less", async ({ page }) => {
    await open(page, "reduce");
    await expect(page.getByRole("group", { name: "Wedding invitation" })).toBeVisible();
    await expect(page.locator("#s-weekend").getByRole("heading", { name: "How the day unfolds" })).toBeVisible();
    await expect(page.locator("#s-weekend").getByText("The ceremony")).toBeVisible();
    await expect(page.locator(".stage")).toHaveCount(0);
  });
});
