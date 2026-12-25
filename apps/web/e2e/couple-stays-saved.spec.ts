import { expect, test, type Page } from "@playwright/test";
import { seedWedding, signInAsOwner, type Seeded } from "./support/seed";

// Stays against the real database: what the page sends is accepted by the
// rules there (a place or their own bed, never both), and comes back on a
// reload. The screens are covered by couple-stays.spec.ts (fake Supabase).

const seed = () =>
  seedWedding({
    household: [
      { key: "lea", firstName: "Lea", rsvp: "attending" },
      { key: "tom", firstName: "Tom", relation: "partner_of", rsvp: "attending" },
      { key: "pat", firstName: "Pat" },
    ],
  });

async function lodging(seeded: Seeded, key: string) {
  const { data, error } = await seeded.owner.from("guests").select("room_block_id, own_lodging").eq("id", seeded.guests[key].id).single();
  if (error) throw error;
  return data;
}
const card = (page: Page, name: string) => page.getByRole("article", { name });
const sheet = (page: Page) => page.getByRole("dialog");

test("a place is added, a household housed, sent to their own bed, and the place deleted: all stored", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);

  await page.goto("/guests/stays?stay=new");
  await page.getByLabel("Name", { exact: true }).fill("Olive Inn");
  await page.getByLabel("How many people can sleep there").fill("2");
  await page.getByRole("button", { name: "Confirmed" }).click();
  await page.getByRole("button", { name: "Add this place" }).click();
  await expect.poll(async () => (await seeded.owner.from("room_blocks").select("name, capacity_people, status").eq("wedding_id", seeded.weddingId)).data)
    .toEqual([{ name: "Olive Inn", capacity_people: 2, status: "confirmed" }]);

  await page.goto("/guests/stays");
  await page.getByRole("button", { name: /^Lea and Tom/ }).click();
  await page.getByRole("button", { name: "Choose a place for 2 people" }).click();
  await sheet(page).getByRole("button", { name: /^Olive Inn/ }).click();
  await expect(card(page, "Olive Inn")).toContainText("2 of 2 people");
  const { data: inn } = await seeded.owner.from("room_blocks").select("id").eq("wedding_id", seeded.weddingId).single();
  expect(await lodging(seeded, "lea")).toEqual({ room_block_id: inn!.id, own_lodging: false });
  expect(await lodging(seeded, "tom")).toEqual({ room_block_id: inn!.id, own_lodging: false });

  await page.reload();
  await expect(card(page, "Olive Inn")).toContainText("Lea and Tom");
  // Pat, and the two of the couple, who are housed like everyone else.
  await expect(page.getByRole("heading", { name: "To house (3)" })).toBeVisible();

  // From a place to their own bed: the database refuses both at once.
  await page.getByRole("link", { name: "Manage Olive Inn" }).click();
  await page.getByRole("button", { name: /^Lea and Tom/ }).click();
  await sheet(page).getByRole("button", { name: "Tom" }).click();
  await sheet(page).getByRole("button", { name: /^Finding their own bed/ }).click();
  await expect(page.getByRole("heading", { name: "Who sleeps here (1)" })).toBeVisible();
  expect(await lodging(seeded, "lea")).toEqual({ room_block_id: null, own_lodging: true });

  await page.getByRole("button", { name: "Delete this place" }).click();
  await sheet(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "To house (4)" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Finding their own bed (1)" })).toBeVisible();
  await expect(card(page, "Olive Inn")).toHaveCount(0);
  expect(await lodging(seeded, "tom")).toEqual({ room_block_id: null, own_lodging: false });
});
