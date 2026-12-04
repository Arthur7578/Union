import { expect, test } from "@playwright/test";
import { seedWedding, signInAsOwner } from "./support/seed";

/**
 * Guests › Possible duplicates: guests with the same name, kept apart or
 * merged. Named couple-* so it runs on a phone and on desktop.
 */

async function seedTwins() {
  const seeded = await seedWedding({
    household: [
      { key: "a", firstName: "Ines" },
      { key: "b", firstName: "Ines" },
      { key: "hugo", firstName: "Hugo" },
    ],
  });
  await seeded.owner.from("guests").update({ last_name: "Dubois" }).in("id", [seeded.guests.a.id, seeded.guests.b.id]);
  return seeded;
}

const guestIds = async (seeded: Awaited<ReturnType<typeof seedWedding>>) =>
  ((await seeded.owner.from("guests").select("id").eq("wedding_id", seeded.weddingId)).data ?? []).map((g) => g.id);

test("two guests with the same name are offered for review and merged into one", async ({ page }) => {
  const seeded = await seedTwins();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/duplicates");

  await page.getByRole("button", { name: "Review merge" }).click();
  await page.getByRole("button", { name: "Merge", exact: true }).click();
  await expect(page.getByText("Nothing to review.")).toBeVisible();

  const ids = await guestIds(seeded);
  expect(ids).toHaveLength(2);
  expect(ids).toContain(seeded.guests.hugo.id);
});

test("two different people with the same name are kept apart, and the suggestion can come back", async ({ page }) => {
  const seeded = await seedTwins();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/duplicates");

  await page.getByRole("button", { name: "These are different people — hide" }).click();
  await expect(page.getByText("Nothing to review.")).toBeVisible();
  await page.getByRole("button", { name: /1 hidden suggestion/ }).click();
  await page.getByRole("button", { name: "Restore suggestion" }).click();
  await expect(page.getByRole("button", { name: "Review merge" })).toBeVisible();
  expect(await guestIds(seeded)).toHaveLength(3);
});

test("a list with no shared names has nothing to review", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }, { key: "hugo", firstName: "Hugo" }] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/duplicates");
  await expect(page.getByText("Nothing to review.")).toBeVisible();
});
