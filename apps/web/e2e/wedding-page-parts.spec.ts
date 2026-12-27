import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * Guests › Guest experience: the faire-part opens the page, the reply ends
 * it, and in between one switch per part. A part that is on but empty is
 * marked so, and a part turned off is gone for the guest. Phone size.
 */

test.use({ viewport: { width: 390, height: 844 } });

test("the couple turns a part off and their guest no longer sees it", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const { error } = await seeded.owner.from("guest_page_faq").insert({
    wedding_id: seeded.weddingId,
    sort_order: 0,
    question: { en: "Is there a gift list?" },
    answer: { en: "Your presence is the gift." },
  });
  if (error) throw error;

  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");

  await expect(page.getByText("Your guest page", { exact: true })).toBeVisible();
  const parts = page.getByRole("group", { name: "Your page, part by part" });

  // Written: ready. Not written yet: on, but hidden from guests.
  const questions = parts.getByRole("switch", { name: "Questions" });
  await expect(questions).toHaveAttribute("aria-checked", "true");
  await expect(parts.getByRole("group", { name: "Questions" })).toContainText("Ready");
  await expect(parts.getByRole("group", { name: "Our word" })).toContainText("To write · not visible yet");

  // Every part can go: the faire-part and the reply stay.
  await expect(parts.getByRole("group", { name: "The faire-part in its envelope" })).toBeVisible();
  await expect(page.getByText("Your reply", { exact: true })).toBeVisible();

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.getByText("Is there a gift list?")).toBeVisible();

  await page.goto("/guests/modules");
  await questions.click();
  await expect(questions).toHaveAttribute("aria-checked", "false");
  await expect
    .poll(async () => {
      const { data } = await seeded.owner.from("weddings").select("guest_modules").eq("id", seeded.weddingId).single();
      return data?.guest_modules;
    })
    .toEqual({ faq: false });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.getByText("Lea", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Is there a gift list?")).toHaveCount(0);
});

test("the switches' small print is readable (WCAG AA contrast)", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");
  await expect(page.getByRole("switch", { name: "Questions" })).toBeVisible();
  // Every line of text in the rows, against the box behind it.
  const ratios = await page.getByRole("group", { name: "Your page, part by part" }).evaluate((box) => {
    const rgb = (c: string) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) =>
      [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    // The nearest background behind the text: the row's, or its own when tinted.
    const behind = (el: Element | null): string => {
      const c = el ? getComputedStyle(el).backgroundColor : "rgb(255, 255, 255)";
      return c === "rgba(0, 0, 0, 0)" ? behind(el!.parentElement) : c;
    };
    return [...box.querySelectorAll("div, span")]
      .filter((el) => el.childElementCount === 0 && el.textContent?.trim())
      .map((el) => {
        const fg = lum(rgb(getComputedStyle(el).color));
        const bg = lum(rgb(behind(el)));
        return { text: el.textContent!.trim(), ratio: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) };
      });
  });
  expect(ratios.length).toBeGreaterThan(6);
  for (const { text, ratio } of ratios) expect(ratio, `"${text}"`).toBeGreaterThanOrEqual(4.5);
});

test("the couple sees their page as a guest would, and nothing is saved", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", rsvp: "attending" }] });
  const { error } = await seeded.owner.from("guest_pages").insert({
    wedding_id: seeded.weddingId,
    welcome: { en: "We met at a table too small for everyone." },
    shuttle: { en: "Leaves the station at 3 pm." },
  });
  if (error) throw error;
  const before = await seeded.owner.from("guests").select("welcome_seen_at").eq("id", seeded.guests.lea.id).single();

  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");
  await page.getByRole("link", { name: "See as a guest" }).click();

  // A first visit: the faire-part, then the page (reduced motion: at its end).
  await page.getByRole("button", { name: "See the rest" }).click();
  await expect(page.getByRole("region", { name: "Preview" })).toContainText("nothing is saved");
  await expect(page.locator("#gh-word")).toContainText("We met at a table too small for everyone.");

  // Nothing in the page is for the couple: no paper to switch, no note.
  await expect(page.getByRole("group", { name: "Paper (on trial)" })).toHaveCount(0);
  // Not Lea, not her yes: a guest who hasn't replied, so no shuttle yet.
  await expect(page.getByText(/\bLea\b/)).toHaveCount(0);
  await expect(page.getByText("Leaves the station at 3 pm.")).toHaveCount(0);

  // Replying goes through the whole form, and writes nothing.
  const card = page.getByRole("article", { name: "Attendance RSVP" });
  await card.scrollIntoViewIfNeeded();
  await card.getByRole("button", { name: "Declined" }).click();
  // The couple sees the email question too, whatever the guest on file has
  // (#77): it is optional here, like on a personal link.
  await expect(page.getByRole("heading", { level: 2, name: "Your email" })).toBeVisible();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await page.getByRole("button", { name: /^Send/ }).click();
  await page.getByRole("button", { name: "Back to the invitation" }).click();
  await expect(card.locator(".wp-summary")).toHaveText("Declined");
  const rsvp = await seeded.owner.from("rsvps").select("status").eq("guest_id", seeded.guests.lea.id).single();
  expect(rsvp.data?.status).toBe("attending");
  const after = await seeded.owner.from("guests").select("welcome_seen_at").eq("id", seeded.guests.lea.id).single();
  expect(after.data?.welcome_seen_at).toBe(before.data?.welcome_seen_at);

  await page.getByRole("button", { name: "Close the preview" }).click();
  await expect(page).toHaveURL(/\/guests\/modules$/);
});

test("the papers on trial switch from the preview's bar, at once, when the couple comes to compare them", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const { error } = await seeded.owner
    .from("guest_pages")
    .insert({ wedding_id: seeded.weddingId, welcome: { en: "We met at a table too small for everyone." } });
  if (error) throw error;
  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");
  await page.getByText("Compare the Faire-part look's papers (on trial)").click();
  await page.getByRole("link", { name: "Try it · Fine grain" }).click();
  await page.getByRole("button", { name: "See the rest" }).click();

  const papers = page.getByRole("region", { name: "Preview" }).getByRole("group", { name: "Paper (on trial)" });
  const paper = page.locator("[data-paper]");
  await expect(paper).toHaveAttribute("data-paper", "grain");
  for (const [name, key] of [["Cotton board", "cotton"], ["Cotton cards", "cards"], ["Fine grain", "grain"]]) {
    // On screen whole, on a phone's width.
    await expect(papers.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
    await papers.getByRole("button", { name }).click();
    await expect(paper).toHaveAttribute("data-paper", key);
    await expect(papers.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(new RegExp(`[?&]paper=${key}\\b`));
    // The envelope is not played again.
    await expect(page.locator("#gh-word")).toBeVisible();
  }
});

/** The way out is on screen, at the top, and nothing covers it. */
async function expectWayOut(page: Page) {
  const close = page.getByRole("button", { name: "Close the preview", includeHidden: true });
  await expect(close).toBeInViewport({ ratio: 1 });
  const box = (await close.boundingBox())!;
  expect(box.y).toBeLessThan(10);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await close.click({ trial: true });
}

test("the preview closes the same way from any moment of either look, back where the couple was", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const { error } = await seeded.owner
    .from("guest_pages")
    .insert({ wedding_id: seeded.weddingId, welcome: { en: "We met at a table too small for everyone." } });
  if (error) throw error;
  await signInAsOwner(page, seeded);
  await page.goto("/guests/invitation");
  await page.goto("/guests/modules");

  // Faire-part: over the envelope, the page scrolled down, and an open form.
  await page.getByText("Compare the Faire-part look's papers (on trial)").click();
  await page.getByRole("link", { name: "Try it · Cotton board" }).click();
  await expect(page.getByRole("button", { name: "See the rest" })).toBeVisible();
  await expectWayOut(page);
  await page.getByRole("button", { name: "See the rest" }).click();
  const card = page.getByRole("article", { name: "Attendance RSVP" });
  await card.scrollIntoViewIfNeeded();
  await expectWayOut(page);
  // The page's own bars sit under the preview's, not behind it.
  const bar = (await page.getByRole("region", { name: "Preview", includeHidden: true }).boundingBox())!;
  expect((await page.locator(".gh-top").boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  await card.getByRole("button", { name: "Declined" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectWayOut(page);
  expect((await page.getByRole("dialog").boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  await page.getByRole("button", { name: "Close the preview", includeHidden: true }).click();
  await expect(page).toHaveURL(/\/guests\/modules$/);

  // Medallion: on arrival, at the end of the page, and an open form.
  await page.getByRole("link", { name: "See with your details · Medallion" }).click();
  await expect(page.locator(".mdl[data-ready]")).toBeAttached();
  await expectWayOut(page);
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Reply" }).click();
  await expect(page.locator("#s-reponse")).toBeInViewport();
  await expectWayOut(page);
  // One row here: no paper is being compared.
  const row = (await page.getByRole("region", { name: "Preview", includeHidden: true }).boundingBox())!;
  expect((await page.locator(".mdl .phone").boundingBox())!.y).toBeGreaterThanOrEqual(row.y + row.height - 1);
  await page.locator("#s-reponse").getByRole("button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectWayOut(page);
  await page.getByRole("button", { name: "Close the preview", includeHidden: true }).click();
  await expect(page).toHaveURL(/\/guests\/modules$/);

  // The settings' own Back goes on to the screen before, not into the preview again.
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/guests\/invitation$/);
});

test("the preview opened in its own tab from the RSVP form closes onto that form", async ({ page, context }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  await signInAsOwner(page, seeded);
  await page.goto(`/guests/forms/${seeded.forms.rsvp}`);
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "See the RSVP as a guest" }).click();
  const tab = await opened;
  await tab.getByRole("button", { name: "Close the preview" }).click();
  await expect(tab).toHaveURL(new RegExp(`/guests/forms/${seeded.forms.rsvp}$`));
});

test("a closed RSVP is said to the couple, with the way to its dates, and in the preview", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const { error } = await seeded.owner.from("forms").update({ closes_at: "2026-10-29T22:59:59Z" }).eq("id", seeded.forms.rsvp);
  if (error) throw error;

  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");
  const reply = page.getByRole("group", { name: "Your reply" });
  await expect(reply).toContainText(/Closed since October 29: your guests can no longer reply/);
  await expect(reply.getByRole("link", { name: "Edit the dates · Your reply" })).toHaveAttribute(
    "href",
    `/guests/forms/${seeded.forms.rsvp}`,
  );

  // The preview shows what guests see, and says why there is nothing to press.
  await page.getByRole("link", { name: "See as a guest" }).click();
  // Nothing written and carpooling off: the faire-part ends on "respond"
  // alone, and with replies closed it leads to the page, not to the form.
  await page.getByRole("button", { name: "Respond to the invitation" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const bar = page.getByRole("region", { name: "Preview" });
  await expect(bar).toContainText("replies closed");
  const card = page.getByRole("article", { name: "Attendance RSVP" });
  await expect(card).toContainText(/Replies closed on October 29/);
  await expect(card.getByRole("button")).toHaveCount(0);
  // No call to reply left on a closed card; what to do instead.
  await expect(card).not.toContainText("Let us know if you and your companions will join us.");
  await expect(card).toContainText("Something changed? Let Maya & Daniel know directly.");
  // Said in the bar, never in the page: a guest would not read it.
  await expect(bar.getByRole("link", { name: "Edit the dates" })).toHaveAttribute("href", `/guests/forms/${seeded.forms.rsvp}`);
  await expect(page.getByRole("link", { name: "Edit the dates" })).toHaveCount(1);
});

test("carpooling is off until the couple turns it on, and says its trips are samples", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });

  // Nothing chosen: no carpool board for the guest.
  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.getByRole("article", { name: "Attendance RSVP" })).toBeVisible();
  await expect(page.locator("#gh-travel")).toHaveCount(0);

  await signInAsOwner(page, seeded);
  await page.goto("/guests/modules");
  const carpool = page.getByRole("switch", { name: "Travel & board" });
  await expect(carpool).toHaveAttribute("aria-checked", "false");
  await carpool.click();
  await expect(page.getByRole("group", { name: "Travel & board" })).toContainText("shows sample trips for now");
  await expect
    .poll(async () => {
      const { data } = await seeded.owner.from("weddings").select("guest_modules").eq("id", seeded.weddingId).single();
      return data?.guest_modules;
    })
    .toEqual({ travel: true });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(page.locator("#gh-travel")).toBeVisible();
});
