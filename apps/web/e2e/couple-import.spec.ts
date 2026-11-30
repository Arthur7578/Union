import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * Guests › List › Import: paste a list or pick a CSV, check what Union read,
 * add the guests. Named couple-* so it runs on a phone and on desktop.
 */

const found = (page: Page) => page.getByRole("list", { name: /guests? found$/ }).getByRole("listitem");

async function guestsOf(seeded: Awaited<ReturnType<typeof seedWedding>>) {
  const { data, error } = await seeded.owner
    .from("guests")
    .select("first_name, last_name, email, phone, guest_group")
    .eq("wedding_id", seeded.weddingId)
    .order("created_at");
  if (error) throw error;
  return data;
}

test("a pasted list is read line by line, checked, then added to the guest list", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  await seeded.owner.from("guests").update({ last_name: "Martin" }).eq("id", seeded.guests.lea.id);
  await signInAsOwner(page, seeded);
  await page.goto("/guests");
  await page.getByRole("link", { name: "Import a list" }).click();
  await expect(page).toHaveURL(/\/guests\/import$/);

  await page
    .getByRole("textbox", { name: "Paste your list" })
    .fill("- Hugo Roy, hugo@example.com, 06 12 34 56 78\n- Ines Petit\n- Lea Martin\nnoemail@example.com");

  await expect(page.getByRole("heading", { name: "3 guests found" })).toBeVisible();
  await expect(found(page).filter({ hasText: "Hugo Roy" })).toContainText("hugo@example.com · 06 12 34 56 78");
  // Lea is already on the list: shown, but not ticked.
  await expect(found(page).filter({ hasText: "Lea Martin" })).toContainText("Already on your list?");
  await expect(page.getByRole("checkbox", { name: "Add Lea Martin" })).not.toBeChecked();
  await expect(page.getByRole("heading", { name: "1 line skipped: no name found" })).toBeVisible();

  // The couple drops Ines after all.
  await page.getByRole("checkbox", { name: "Add Ines Petit" }).uncheck();
  await page.getByRole("button", { name: "Add 1 guest" }).click();
  await expect(page.getByRole("status")).toContainText("1 guest added.");

  const rows = await guestsOf(seeded);
  expect(rows.map((r) => `${r.first_name} ${r.last_name}`)).toEqual(["Lea Martin", "Hugo Roy"]);
  expect(rows[1]).toMatchObject({ email: "hugo@example.com", phone: "06 12 34 56 78" });
  // What wasn't added stays in the box, to add later or edit.
  await expect(page.getByRole("textbox", { name: "Paste your list" })).not.toHaveValue(/Hugo/);
  await expect(page.getByRole("textbox", { name: "Paste your list" })).toHaveValue(/Ines Petit/);

  await page.getByRole("link", { name: "See the list" }).click();
  await expect(page.getByRole("list", { name: "Guest list" }).getByRole("link")).toHaveCount(2);
});

test("a French CSV file with a header row adds each guest with their group", async ({ page }) => {
  const seeded = await seedWedding({ household: [] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/import");

  await page.getByLabel("Or pick a CSV file").setInputFiles({
    name: "invites.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("﻿Prénom;Nom;E-mail;Groupe\r\nLéa;Martin;lea@example.com;Famille\r\nHugo;Roy;;Amis\r\n", "utf8"),
  });
  await expect(page.getByRole("heading", { name: "2 guests found" })).toBeVisible();
  await expect(found(page).filter({ hasText: "Léa Martin" })).toContainText("lea@example.com · Famille");
  await page.getByRole("button", { name: "Add 2 guests" }).click();
  await expect(page.getByRole("status")).toContainText("2 guests added.");

  const rows = await guestsOf(seeded);
  expect(rows).toEqual([
    { first_name: "Léa", last_name: "Martin", email: "lea@example.com", phone: null, guest_group: "Famille" },
    { first_name: "Hugo", last_name: "Roy", email: null, phone: null, guest_group: "Amis" },
  ]);
  await expect(page.getByRole("textbox", { name: "Paste your list" })).toHaveValue("");
});

test("a guest that can't be added stays in the box with a message, and the others go in", async ({ page }) => {
  const seeded = await seedWedding({ household: [] });
  await page.route("**/rest/v1/rpc/create_guest_with_links", async (route) => {
    const body = route.request().postDataJSON();
    if (body.p_first_name === "Hugo") return route.fulfill({ status: 400, json: { message: "refused" } });
    return route.fallback();
  });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/import");
  await page.getByRole("textbox", { name: "Paste your list" }).fill("Lea Martin\nHugo Roy\nInes Petit");
  await page.getByRole("button", { name: "Add 3 guests" }).click();
  await expect(page.getByRole("status")).toContainText("2 guests added.");
  await expect(page.getByRole("status")).toContainText("1 guest couldn't be added.");
  await expect(page.getByRole("textbox", { name: "Paste your list" })).toHaveValue("Hugo Roy");
  const { data } = await seeded.owner.from("guests").select("first_name").eq("wedding_id", seeded.weddingId).order("first_name");
  expect(data!.map((g) => g.first_name)).toEqual(["Ines", "Lea"]);
});

test("the same guest pasted twice is added once unless the couple ticks the second", async ({ page }) => {
  const seeded = await seedWedding({ household: [] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/import");
  await page.getByRole("textbox", { name: "Paste your list" }).fill("Lea Martin\nlea martin");
  await expect(page.getByRole("button", { name: "Add 1 guest" })).toBeVisible();
  await page.getByRole("button", { name: "Add 1 guest" }).click();
  await expect(page.getByRole("status")).toContainText("1 guest added.");
  const { data } = await seeded.owner.from("guests").select("id").eq("wedding_id", seeded.weddingId);
  expect(data).toHaveLength(1);
});
