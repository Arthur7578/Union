import { expect, test, type Page } from "@playwright/test";
import { expectCardFitsAndReadable } from "./support/cardLayout";
import { joinCodeOf, seedWedding } from "./support/seed";

/**
 * What a guest reads on the invitation card, on a phone, against a real
 * database: the couple's own wording where they wrote some and the default
 * elsewhere, in each language, for a personal link and for the group link, and
 * only as much of the place as the couple chose to share.
 */

// The wedding's dates come from its programme: one moment on June 11, or a
// programme over three days.
const ONE_DAY = [{ day: "2027-06-11", title: { en: "Ceremony" } }];
const THREE_DAYS = [...ONE_DAY, { day: "2027-06-13", title: { en: "Brunch" } }];

const base = {
  address_visibility: "area",
  address_area: "Provence",
  address_country: "France",
};

const verso = (page: Page) => page.locator(".verso");
const recto = (page: Page) => page.locator(".recto");

/** The card opens on its back once the sequence has played; a tap turns it over. */
async function turnOver(page: Page) {
  await page.getByRole("button", { name: "Turn the card over" }).click();
  await expect(recto(page)).toBeVisible();
}

test("a guest reads the couple's own wording, and the default wording for the rest", async ({ page }) => {
  const seeded = await seedWedding({
    programme: ONE_DAY,
    wedding: { ...base, faire_part_copy: { greeting: { en: "Dear {{guest_first_name}}, welcome" } } },
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(verso(page)).toContainText("Dear Lea, welcome");
  await expect(verso(page)).toContainText("There are moments we especially want to share");
  await expect(verso(page)).toContainText("in Provence");
  // No sideways scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the front of the card carries the couple, the dates and the place", async ({ page }) => {
  const seeded = await seedWedding({ wedding: base, programme: ONE_DAY, household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }] });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await turnOver(page);
  await expect(recto(page)).toContainText("Maya");
  await expect(recto(page)).toContainText("Daniel");
  await expect(recto(page)).toContainText("are delighted to invite you to celebrate their wedding");
  await expect(recto(page).locator(".when")).toHaveText("June 11, 2027");
  await expect(recto(page).locator(".where")).toHaveText("In Provence ♡");
});

test("a wedding over several days is written as a range, with its length", async ({ page }) => {
  const seeded = await seedWedding({
    wedding: base,
    programme: THREE_DAYS,
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(verso(page)).toContainText("from June 11 to 13, 2027");
  await expect(verso(page)).toContainText("three days of celebration");
  await turnOver(page);
  await expect(recto(page).locator(".when")).toHaveText("June 11 — 13, 2027");
});

test("on the group link, nobody is greeted by name, even with a greeting the couple wrote", async ({ page }) => {
  const seeded = await seedWedding({
    programme: ONE_DAY,
    wedding: { ...base, faire_part_copy: { greeting: { en: "Dear {{guest_first_name}}, welcome" } } },
    household: [{ key: "lea", firstName: "Lea" }],
  });

  await page.goto(`/join/${await joinCodeOf(seeded)}`);
  await expect(verso(page)).toContainText("There are moments we especially want to share");
  await expect(page.locator(".greet")).toHaveCount(0);
  await expect(verso(page)).not.toContainText("Dear");
  await expect(verso(page)).not.toContainText("Lea");
});

test("each language shows its own wording, and the default for a line written in the other one only", async ({ page }) => {
  const seeded = await seedWedding({
    programme: ONE_DAY,
    wedding: {
      ...base,
      faire_part_copy: {
        greeting: { en: "Dear {{guest_first_name}}, welcome", fr: "Chère {{guest_first_name}}, bienvenue" },
        closing: { en: "Love," },
      },
    },
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(verso(page)).toContainText("Dear Lea, welcome");
  await expect(verso(page)).toContainText("Love,");

  await page.locator(".lang").getByRole("button", { name: /^(FR|Français)$/ }).click();
  await expect(verso(page)).toContainText("Chère Lea, bienvenue");
  // Written in English only: the French card uses the French default, not the English line.
  await expect(verso(page)).toContainText("Avec toute notre affection,");
  await expect(verso(page)).not.toContainText("Love,");
  await expect(verso(page)).toContainText("en Provence");
});

test("the place a guest reads follows what the couple chose to share", async ({ page }) => {
  const everything = {
    address_area: "Provence",
    address_city: "Trets",
    address_postal_code: "13530",
    address_country: "France",
  };
  const tiers = [
    { visibility: "area", reads: "in Provence", never: "Trets" },
    { visibility: "partial", reads: "in Trets", never: "Provence" },
  ];
  for (const { visibility, reads, never } of tiers) {
    const seeded = await seedWedding({
      programme: ONE_DAY,
      wedding: { ...everything, address_visibility: visibility },
      household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
    });
    await page.goto(`/guest/${seeded.guests.lea.token}`);
    await expect(verso(page)).toContainText(reads);
    await expect(verso(page)).not.toContainText(never);
  }

  // Hidden: every field is on file and none of them reaches the card.
  const hidden = await seedWedding({
    programme: ONE_DAY,
      wedding: { ...everything, address_visibility: "hidden" },
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });
  await page.goto(`/guest/${hidden.guests.lea.token}`);
  await expect(verso(page)).toContainText("to see you on June 11, 2027, to celebrate");
  await expect(verso(page)).not.toContainText("Provence");
  await expect(verso(page)).not.toContainText("Trets");
  await turnOver(page);
  await expect(recto(page).locator(".where")).toHaveCount(0);
});

test("the longest default wording, a wedding over several days with its place, still fits the card on a 360px phone, in both languages", async ({ page }) => {
  const seeded = await seedWedding({
    wedding: base,
    programme: THREE_DAYS,
    household: [{ key: "lea", firstName: "Léa-Marguerite", welcomeSeen: false }],
  });
  await page.setViewportSize({ width: 360, height: 640 });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(verso(page)).toContainText("from June 11 to 13, 2027");
  await expectCardFitsAndReadable(page, { minFont: 12 });
  await turnOver(page);
  await expectCardFitsAndReadable(page);

  await page.locator(".lang").getByRole("button", { name: /^(FR|Français)$/ }).click();
  await expect(recto(page).locator(".when")).toHaveText("11 — 13 juin 2027");
  await expectCardFitsAndReadable(page);
  await page.getByRole("button", { name: "Retourner le carton" }).click();
  await expect(verso(page)).toContainText("du 11 au 13 juin 2027");
  await expectCardFitsAndReadable(page, { minFont: 12 });
});

test("a wording longer than the default is set smaller to fit the card, not cut off", async ({ page }) => {
  const longer =
    "We would be so happy to see you for our wedding. There will be a short ceremony, an aperitif in the garden, a long dinner, dancing until the early hours and a brunch the next day for everyone who stays.";
  const seeded = await seedWedding({
    programme: ONE_DAY,
    wedding: { ...base, faire_part_copy: { invite: { en: longer } } },
    household: [{ key: "lea", firstName: "Lea", welcomeSeen: false }],
  });
  await page.setViewportSize({ width: 360, height: 640 });

  await page.goto(`/guest/${seeded.guests.lea.token}`);
  await expect(verso(page)).toContainText("a brunch the next day");
  await expectCardFitsAndReadable(page, { minFont: 9 });
});
