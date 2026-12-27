import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";

/**
 * The organiser screens that were in English whatever the language: groups,
 * duplicates and forms. `untranslated.test.ts` checks no screen writes its
 * words in the code; these check the French ones work.
 */

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([{ name: "union.locale", value: "fr", url: "http://127.0.0.1" }]);
});

/** Nothing of the page is wider than the screen. */
const fits = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("groups and roles, in French", async ({ page, supabase }) => {
  await page.goto("/guests/groups");
  await expect(page.getByText("6 invités · 2 groupes")).toBeVisible();
  await expect(page.getByText("Sans groupe (1)")).toBeVisible();
  await fits(page);

  await page.getByRole("button", { name: /Nouveau groupe/ }).click();
  await page.getByRole("textbox", { name: "Nom du groupe" }).fill("Chorale");
  await page.getByRole("radio", { name: "Couleur sauge" }).check();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText("Groupe « Chorale » ajouté.")).toBeVisible();

  // A role is suggested, and stored, in the couple's language.
  await page.getByRole("button", { name: /Donner un rôle/ }).click();
  await page.getByRole("combobox", { name: "Choisir un invité" }).selectOption({ label: "Ana Costa" });
  await page.getByRole("button", { name: "Témoin", exact: true }).click();
  await page.getByRole("button", { name: "Donner ce rôle" }).click();
  await expect(page.getByRole("button", { name: "Changer le rôle de Ana" })).toHaveText("Témoin");
  await expect.poll(() => supabase.tables.guests.find((g) => g.id === "g-ana")?.role).toBe("Témoin");
});

test("possible duplicates and the merge, in French", async ({ page, supabase }) => {
  const twin = (id: string, email: string | null) => ({ id, first_name: "Inès", last_name: "Dubois", email, phone: null, age_years: 8, rsvp_status: "attending" });
  supabase.rpcHandlers.find_duplicate_groups = () => [[twin("g-ana", "ines@example.com"), twin("g-ben", "ines.d@example.com")]];
  supabase.rpcHandlers.list_hidden_merge_clusters = () => [];
  await page.goto("/guests/duplicates");
  await expect(page.getByText("Doublons possibles")).toBeVisible();
  await expect(page.getByText("ines@example.com · Réponse : oui")).toBeVisible();
  await page.getByRole("button", { name: "Vérifier et fusionner" }).click();
  await expect(page.getByText("2 valeurs différentes")).toBeVisible();
  await expect(page.getByText("de Inès").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Fusionner", exact: true })).toBeVisible();
  await fits(page);
});

test("a form started from a template, in French", async ({ page, supabase }) => {
  await page.goto("/guests/forms");
  await expect(page.getByText("Aucun formulaire pour l'instant")).toBeVisible();
  await page.getByRole("button", { name: "Créer un formulaire" }).click();
  await page.getByRole("dialog", { name: "Créer un formulaire" }).getByRole("button", { name: /^Détails des invités/ }).click();

  await expect(page).toHaveURL(/\/guests\/forms\/.+/);
  expect(supabase.tables.forms[0]).toMatchObject({ title: "Détails des invités", per_person: true });
  await expect(page.getByText("Pour vous seuls · le nom du formulaire")).toBeVisible();
  await expect(page.getByText("Une réponse par personne")).toBeVisible();
  await fits(page);

  // What the couple starts from is written in the language they write.
  await page.getByRole("button", { name: "Choix unique" }).click();
  await expect(page.getByPlaceholder("Titre de la question (Français)").last()).toHaveValue("Nouvelle question");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Enregistré", exact: true })).toBeVisible();
  expect((supabase.tables.forms[0].questions as unknown[]).at(-1)).toMatchObject({
    title: { fr: "Nouvelle question" },
    options: [{ label: { fr: "Choix 1" } }, { label: { fr: "Choix 2" } }],
  });
});

test("the RSVP form's rights and wording, in French", async ({ page, supabase }) => {
  supabase.tables.forms.push({
    id: "form-rsvp", wedding_id: "wedding-1", title: "RSVP", kind: "rsvp", purpose: "primary", published: true, per_person: false,
    opens_at: null, closes_at: "2027-05-01T21:59:59Z", questions: [], rsvp_copy: {}, guest_copy: {}, created_at: "2026-10-01T10:00:00Z",
  });
  await page.goto("/guests/forms");
  await expect(page.getByText("Ferme le 1er mai")).toBeVisible();
  await page.getByText("Ferme le 1er mai").click();
  await expect(page.getByRole("switch", { name: "Par défaut, les invités peuvent ajouter un partenaire" })).toBeVisible();
  await expect(page.getByText("Aperçu · ce que lit un invité en français")).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir le RSVP comme un invité" })).toBeVisible();
  await fits(page);
});
