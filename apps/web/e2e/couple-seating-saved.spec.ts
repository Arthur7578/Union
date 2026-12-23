import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { seedWedding, signInAsOwner, type Seeded } from "./support/seed";

// The seating plan against the real database: what the page sends is what
// `save_seating_plan` understands, and what it stored comes back on a reload.
// The screens themselves are covered by couple-seating.spec.ts (fake Supabase).

const seed = () =>
  seedWedding({
    household: [
      { key: "lea", firstName: "Lea", rsvp: "attending" },
      { key: "tom", firstName: "Tom", relation: "partner_of", rsvp: "attending" },
      { key: "zoe", firstName: "Zoe", relation: "parent_of", rsvp: "attending" },
    ],
  });
async function addTable(seeded: Seeded, name: string) {
  const id = randomUUID();
  const { error } = await seeded.owner.from("seating_tables").insert({ id, wedding_id: seeded.weddingId, name, capacity: 6 });
  if (error) throw error;
  return id;
}
async function seatOf(seeded: Seeded, key: string) {
  const { data, error } = await seeded.owner.from("guests").select("seating_table_id, seat_index, seat_locked").eq("id", seeded.guests[key].id).single();
  if (error) throw error;
  return data;
}

test("the guide's plan is stored and comes back on a reload", async ({ page }) => {
  const seeded = await seed();
  await signInAsOwner(page, seeded);
  await page.goto("/guests/seating?view=guide&step=2");
  // The couple's table is made on arrival, with both of them at it.
  await expect
    .poll(async () => (await seeded.owner.from("couple_seats").select("partner").eq("wedding_id", seeded.weddingId)).data?.length)
    .toBe(2);
  const next = page.locator(".ds-dock button.ds-btn");
  for (const title of ["Wishes", "Who with whom", "The tables"]) {
    await next.click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }
  await next.click();
  await expect(page.getByText("5 of 5 people seated")).toBeVisible();
  await expect.poll(async () => (await seatOf(seeded, "zoe")).seating_table_id).not.toBeNull();

  const table = (await seatOf(seeded, "lea")).seating_table_id;
  for (const key of ["tom", "zoe"]) expect((await seatOf(seeded, key)).seating_table_id).toBe(table);
  await page.reload();
  await expect(page.getByText("5 of 5 people seated")).toBeVisible();
});

test("a family tie set in the guide is stored beside the role, and comes back on a reload", async ({ page }) => {
  const seeded = await seed();
  const { error } = await seeded.owner.from("guests").update({ role: "Witness" }).eq("id", seeded.guests.lea.id);
  if (error) throw error;
  await signInAsOwner(page, seeded);
  await page.goto("/guests/seating?view=guide&step=2");
  // The couple's table is made on arrival: let it be stored before going on.
  await expect
    .poll(async () => (await seeded.owner.from("couple_seats").select("partner").eq("wedding_id", seeded.weddingId)).data?.length)
    .toBe(2);
  const lea = page.getByRole("button", { name: /^Lea/ });
  const openSheet = async () => {
    await page.getByRole("button", { name: "Add their tie or their role" }).click();
    await page.getByRole("dialog", { name: "Which guest?" }).getByRole("button", { name: /^Lea/ }).click();
    return page.getByRole("dialog", { name: "Lea: tie and role" });
  };
  const sheet = await openSheet();
  await sheet.getByLabel("Family tie to the couple").selectOption({ label: "Brother or sister of Maya" });
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect
    .poll(async () => (await seeded.owner.from("guests").select("role, couple_tie, couple_tie_to").eq("id", seeded.guests.lea.id).single()).data)
    .toEqual({ role: "Witness", couple_tie: "sibling", couple_tie_to: "one" });

  await page.reload();
  await expect(lea).toContainText("Brother or sister of Maya · Witness");
  const again = await openSheet();
  await expect(again.getByLabel("Family tie to the couple")).toHaveValue("sibling:one");
  await expect(again.getByLabel("Role in the wedding")).toHaveValue("Witness");
});

test("a swap, a lock, a wish and an item of the room are stored", async ({ page }) => {
  const seeded = await seed();
  const table = await addTable(seeded, "Table Fig");
  for (const [i, key] of ["lea", "tom", "zoe"].entries()) {
    const { error } = await seeded.owner.from("guests").update({ seating_table_id: table, seat_index: i }).eq("id", seeded.guests[key].id);
    if (error) throw error;
  }
  await signInAsOwner(page, seeded);
  await page.goto(`/guests/seating?table=${table}`);
  const chair = (name: string) => page.locator(".ds-seat").filter({ hasText: name });

  // Two people trade chairs: each chair holds one person, even in between.
  await chair("Lea").click();
  await page.getByRole("button", { name: /^Swap chairs/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Zoe/ }).click();
  await expect.poll(() => seatOf(seeded, "lea")).toMatchObject({ seat_index: 2 });
  expect(await seatOf(seeded, "zoe")).toMatchObject({ seat_index: 0 });
  await chair("Lea").click();
  await page.getByRole("button", { name: "Lock their chair" }).click();
  await expect.poll(() => seatOf(seeded, "lea")).toMatchObject({ seat_index: 2, seat_locked: true });

  await page.goto("/guests/seating?view=wishes");
  await page.getByRole("button", { name: "Add: Keep apart" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Tom/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Zoe/ }).click();
  await expect
    .poll(async () => (await seeded.owner.from("seating_wishes").select("kind").eq("wedding_id", seeded.weddingId)).data)
    .toEqual([{ kind: "apart" }]);

  await page.goto("/guests/seating?view=room");
  await page.getByRole("button", { name: "Edit the room" }).click();
  await page.getByRole("button", { name: "+ Bar" }).click();
  await expect
    .poll(async () => (await seeded.owner.from("seating_elements").select("kind").eq("wedding_id", seeded.weddingId)).data)
    .toEqual([{ kind: "bar" }]);
  await page.reload();
  await expect(page.locator(".ds-room")).toContainText("Bar");
});

test("whose reply counts is stored, and survives saving the plan", async ({ page }) => {
  const seeded = await seed();
  await addTable(seeded, "Table Fig");
  await seeded.owner.from("rsvps").delete().eq("guest_id", seeded.guests.zoe.id);
  await signInAsOwner(page, seeded);
  await page.goto("/guests/seating");
  await expect(page.getByText("0 of 5 people seated")).toBeVisible();
  await expect(page.locator(".ds-legend").first().getByRole("listitem")).toHaveText(["4 to seat", "1 without a reply, not to seat yet"]);
  await page.getByRole("button", { name: /^Who to seat/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^No reply yet/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("0 of 5 people seated")).toBeVisible();
  await expect(page.locator(".ds-legend").first().getByRole("listitem")).toHaveText(["5 to seat"]);
  const rule = async () => (await seeded.owner.from("seating_plans").select("count_maybe, count_pending").eq("wedding_id", seeded.weddingId).maybeSingle()).data;
  await expect.poll(rule).toEqual({ count_maybe: false, count_pending: true });

  await page.getByRole("link", { name: "Suggest a plan" }).click();
  await page.getByRole("button", { name: "Use this plan" }).click();
  await expect.poll(async () => (await seatOf(seeded, "zoe")).seating_table_id).not.toBeNull();
  expect(await rule()).toEqual({ count_maybe: false, count_pending: true });
  await page.reload();
  await expect(page.getByText("5 of 5 people seated")).toBeVisible();
});

test("two organisers at once: the second sees the first one's plan, and loses nothing of it", async ({ page, browser }) => {
  const seeded = await seed();
  const table = await addTable(seeded, "Table Fig");
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, reducedMotion: "reduce" });
  const other = await context.newPage();
  for (const p of [page, other]) {
    await signInAsOwner(p, seeded);
    await p.goto(`/guests/seating?table=${table}`);
    await expect(p.locator(".ds-seat")).toHaveCount(6);
  }
  const seatFirst = async (p: typeof page, name: string) => {
    await p.locator(".ds-seat.is-empty").first().click();
    await p.getByRole("dialog").getByRole("button", { name: new RegExp(`^${name}`) }).click();
  };
  await seatFirst(page, "Lea");
  await expect.poll(() => seatOf(seeded, "lea")).toMatchObject({ seating_table_id: table, seat_index: 0 });

  await seatFirst(other, "Tom");
  await expect(other.getByRole("status")).toContainText("Someone else changed the plan");
  await expect(other.locator(".ds-seat").filter({ hasText: "Lea" })).toBeVisible();
  expect((await seatOf(seeded, "tom")).seating_table_id).toBeNull();
  // Doing it again now works.
  await seatFirst(other, "Tom");
  await expect.poll(() => seatOf(seeded, "tom")).toMatchObject({ seating_table_id: table, seat_index: 1 });
  expect(await seatOf(seeded, "lea")).toMatchObject({ seat_index: 0 });
  await context.close();
});
