import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * Guests › Hosting › Caterer & export: the headcount and dietary needs a
 * caterer asks for, and the list as a CSV file. Named couple-* so it runs on
 * a phone and on desktop.
 */

async function seed() {
  const seeded = await seedWedding({
    rsvpQuestions: [
      { id: "union-rsvp-dietary", kind: "comment", title: { en: "Any dietary needs?" }, required: false },
    ],
    household: [
      { key: "lea", firstName: "Lea" },
      { key: "tom", firstName: "Tom", rsvp: "attending" },
      { key: "ana", firstName: "Ana", rsvp: "attending" },
      { key: "hugo", firstName: "Hugo", rsvp: "declined" },
      { key: "ines", firstName: "Ines" },
    ],
  });
  const { owner, guests, forms } = seeded;
  // Lea answers through the RSVP form, as a guest does.
  const replied = await owner.rpc("submit_rsvp_response", {
    p_token: guests.lea.token,
    p_form_id: forms.rsvp,
    p_status: "attending",
    p_companions: [],
    p_answers: [{ guest_id: guests.lea.id, answers: { "union-rsvp-dietary": "No gluten" } }],
  });
  if (replied.error) throw replied.error;
  // Ana's note was saved before the RSVP asked it through the form.
  await owner.from("rsvps").update({ dietary_notes: "Vegan" }).eq("guest_id", guests.ana.id);
  // Hugo can't come: his note is no meal to plan.
  await owner.from("rsvps").update({ dietary_notes: "Nuts" }).eq("guest_id", guests.hugo.id);
  await owner.from("guests").update({ age_years: 7 }).eq("id", guests.tom.id);
  await owner.from("guests").update({ age_years: 34 }).eq("id", guests.lea.id);
  return seeded;
}

test("Hosting leads to the caterer page, which counts who is coming and lists their dietary needs", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/hosting");
  await page.getByRole("link", { name: /^Caterer & export/ }).click();
  await expect(page).toHaveURL(/\/guests\/catering$/);
  await expect(page.getByRole("heading", { level: 1, name: "Caterer & export" })).toBeVisible();

  const headcount = page.getByRole("region", { name: "Headcount" });
  await expect(headcount.getByRole("listitem").filter({ hasText: "Coming" })).toContainText("3");
  await expect(headcount.getByRole("listitem").filter({ hasText: "Children under 18" })).toContainText("1");
  // Ana is coming with no age on file.
  await expect(page.getByText("1 guest coming has no age on file")).toBeVisible();

  const diets = page.getByRole("list", { name: "Dietary needs" }).getByRole("link");
  await expect(diets).toHaveCount(2);
  await expect(diets.filter({ hasText: "Lea" })).toContainText("No gluten");
  await expect(diets.filter({ hasText: "Ana" })).toContainText("Vegan");
  await expect(diets.filter({ hasText: "Hugo" })).toHaveCount(0);

  await page.getByRole("link", { name: "Back to Hosting" }).click();
  await expect(page).toHaveURL(/\/guests\/hosting$/);
});

test("the guest list downloads as a CSV with each guest's reply, age and diet", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/catering");
  await expect(page.getByRole("list", { name: "Dietary needs" })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download the list (CSV)" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("guest-list.csv");
  const csv = (await readFile(await download.path())).toString("utf8").replace(/^\uFEFF/, "");
  const lines = csv.trimEnd().split("\r\n");
  expect(lines[0]).toBe("First name,Last name,Email,Phone,Groups,Role,Reply,Age,Table,Dietary needs");
  expect(lines).toHaveLength(6);
  expect(lines.find((l) => l.startsWith("Lea,"))).toMatch(/,Coming,34,,No gluten$/);
  expect(lines.find((l) => l.startsWith("Hugo,"))).toMatch(/,Can't come,,,Nuts$/);
  expect(lines.find((l) => l.startsWith("Ines,"))).toMatch(/,Waiting,,,$/);
});

test("a wedding where nobody coming has a dietary need says so", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", rsvp: "attending" }] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/catering");
  await expect(page.getByText("No guest coming has mentioned a dietary need yet.")).toBeVisible();
});

test("in French the CSV uses French headers, reply words and the semicolon French spreadsheets expect", async ({ page, context }) => {
  const seeded = await seed();
  await context.addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);
  await signInAsOwner(page, seeded);
  await page.goto("/guests/catering");
  await expect(page.getByRole("heading", { level: 1, name: "Traiteur & export" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Régimes alimentaires" })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Télécharger la liste (CSV)" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("liste-invites.csv");
  const lines = (await readFile(await download.path())).toString("utf8").replace(/^\uFEFF/, "").trimEnd().split("\r\n");
  expect(lines[0]).toBe("Prénom;Nom;E-mail;Téléphone;Groupes;Rôle;Réponse;Âge;Table;Régime alimentaire");
  expect(lines.find((l) => l.startsWith("Hugo;"))).toMatch(/;Ne vient pas;;;Nuts$/);
});

test("an unsure guest's dietary need is listed and marked as maybe", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "sam", firstName: "Sam" }] });
  await seeded.owner.from("rsvps").insert({ guest_id: seeded.guests.sam.id, status: "maybe", dietary_notes: "Halal" });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/catering");
  const row = page.getByRole("list", { name: "Dietary needs" }).getByRole("link").filter({ hasText: "Sam" });
  await expect(row).toContainText("Halal");
  await expect(row).toContainText("Maybe");
});

test("when the replies can't load, the page says so rather than showing no dietary needs", async ({ page }) => {
  const seeded = await seed();
  await page.route("**/rest/v1/forms?*", (route) =>
    route.request().url().includes("kind=eq.rsvp") ? route.fulfill({ status: 500, json: { message: "down" } }) : route.fallback(),
  );
  await signInAsOwner(page, seeded);
  await page.goto("/guests/catering");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Couldn't load the replies. Try again.");
});
