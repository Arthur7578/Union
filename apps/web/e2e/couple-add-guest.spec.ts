import { expect, test } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * Guests › Add a guest (/guests/new): one guest with their relatives, picked
 * from the list or created with them. Named couple-* so it runs on a phone
 * and on desktop.
 */

test("a guest is added with a parent already on the list and a new child, all linked", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "mum", firstName: "Nadia" }] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add a guest" })).toBeVisible();

  await page.getByLabel("First name", { exact: true }).fill("Lina");
  await page.getByLabel("Age (optional)", { exact: true }).fill("9");
  await page.getByPlaceholder("Type a name to search or add a parent…").fill("Nad");
  await page.getByRole("button", { name: /^Nadia/ }).click();
  await expect(page.getByRole("button", { name: "Remove Nadia" })).toBeVisible();
  await page.getByPlaceholder("Type a name to search or add a child…").fill("Zoe");
  await page.getByRole("button", { name: '+ Add "Zoe" as a new guest' }).click();
  await expect(page.getByText("New — fill in what you know")).toBeVisible();
  await page.getByRole("button", { name: "Add guest" }).click();
  await expect(page).toHaveURL(/\/guests$/);

  const { data: guests } = await seeded.owner.from("guests").select("id, first_name, age_years").eq("wedding_id", seeded.weddingId);
  const lina = guests!.find((g) => g.first_name === "Lina")!;
  const zoe = guests!.find((g) => g.first_name === "Zoe")!;
  expect(lina.age_years).toBe(9);
  const { data: edges } = await seeded.owner
    .from("guest_relationships")
    .select("from_guest, to_guest, kind")
    .eq("wedding_id", seeded.weddingId);
  expect(edges).toEqual(
    expect.arrayContaining([
      { from_guest: seeded.guests.mum.id, to_guest: lina.id, kind: "parent_of" },
      { from_guest: lina.id, to_guest: zoe.id, kind: "parent_of" },
    ]),
  );
});

test("a first name the group link couldn't tell apart is flagged while there's time to add a last name", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/new");
  await page.getByLabel("First name", { exact: true }).fill("Lea");
  await expect(page.getByRole("status")).toBeVisible();
});

test("adding one guest offers the import for many", async ({ page }) => {
  const seeded = await seedWedding({ household: [] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/new");
  await page.getByRole("link", { name: "Many guests? Import a list" }).click();
  await expect(page).toHaveURL(/\/guests\/import$/);
});

test("a couple using Union in French adds a guest in French", async ({ page, context }) => {
  const seeded = await seedWedding({ household: [] });
  await context.addCookies([{ name: "union.locale", value: "fr", domain: "127.0.0.1", path: "/" }]);
  await signInAsOwner(page, seeded);
  await page.goto("/guests/new");
  await expect(page.getByRole("heading", { level: 1, name: "Ajouter un invité" })).toBeVisible();
  await expect(page.getByLabel("Âge (facultatif)", { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder("Tapez un nom pour chercher ou ajouter un partenaire…")).toBeVisible();
  for (const english of ["Partner (optional)", "Parents (optional)", "Children (optional)", "Age (optional)"]) {
    await expect(page.getByText(english, { exact: true })).toHaveCount(0);
  }
});

test.describe("on a phone set to French", () => {
  test.use({ locale: "fr-FR" });

  test("the phone field starts on France, and a typed 06 number is saved with +33", async ({ page }) => {
    const seeded = await seedWedding({ household: [] });
    await signInAsOwner(page, seeded);
    await page.goto("/guests/new");
    await expect(page.getByRole("combobox", { name: /Country|Pays/ })).toHaveValue("FR");
    await page.locator("#fn").fill("Hugo");
    await page.locator("#ph").fill("06 12 34 56 78");
    await page.getByRole("button", { name: /^(Add guest|Ajouter)$/ }).click();
    await expect(page).toHaveURL(/\/guests$/);
    const { data } = await seeded.owner.from("guests").select("phone_e164").eq("wedding_id", seeded.weddingId).single();
    expect(data?.phone_e164).toBe("+33612345678");
  });
});
