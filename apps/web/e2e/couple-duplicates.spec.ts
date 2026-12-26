import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { answersOf, seedWedding, signInAsOwner } from "./support/seed";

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

// Three guests named Pat with three different phone numbers, two of whom
// already have different partners. The panel merges them one call at a time,
// so before 20261211120000_merge_keeps_one_partner the second call failed on
// the one-partner rule and left two Pats behind.
test("three guests with the same name, two with different partners, merge into one", async ({ page }) => {
  const seeded = await seedWedding({
    household: [
      { key: "pat1", firstName: "Pat" },
      { key: "pat2", firstName: "Pat" },
      { key: "pat3", firstName: "Pat" },
      { key: "alex", firstName: "Alex" },
      { key: "sam", firstName: "Sam" },
    ],
  });
  const { guests, owner, weddingId } = seeded;
  const pats = [guests.pat1.id, guests.pat2.id, guests.pat3.id];
  await owner.from("guests").update({ last_name: "Martin" }).in("id", pats);
  for (const [i, id] of pats.entries()) {
    await owner.from("guests").update({ phone: `+3361111111${i}` }).eq("id", id);
  }
  // A partner is a mirrored pair of rows.
  const partners = (a: string, b: string) => [
    { wedding_id: weddingId, from_guest: a, to_guest: b, kind: "partner_of" },
    { wedding_id: weddingId, from_guest: b, to_guest: a, kind: "partner_of" },
  ];
  const { error } = await owner
    .from("guest_relationships")
    .insert([...partners(guests.pat1.id, guests.alex.id), ...partners(guests.pat2.id, guests.sam.id)]);
  expect(error).toBeNull();

  await signInAsOwner(page, seeded);
  await page.goto("/guests/duplicates");
  await expect(page.getByText(/3 matches/)).toBeVisible();
  await page.getByRole("button", { name: "Review merge" }).click();
  await page.getByRole("button", { name: "Merge", exact: true }).click();
  await expect(page.getByText("Nothing to review.")).toBeVisible();

  const { data: left } = await owner.from("guests").select("id").eq("wedding_id", weddingId).eq("first_name", "Pat");
  expect(left).toHaveLength(1);
  // Both partners are still guests, and the surviving Pat has one partner.
  expect(await guestIds(seeded)).toEqual(expect.arrayContaining([guests.alex.id, guests.sam.id]));
  const { data: links } = await owner
    .from("guest_relationships")
    .select("to_guest")
    .eq("from_guest", left![0].id)
    .eq("kind", "partner_of");
  expect(links).toHaveLength(1);
});

// The merge used to delete, with the extra record, the answers, group, chair
// and "keep apart" wish that only that record held.
test("merging keeps the answers, group, chair and wish held by either record", async ({ page }) => {
  const seeded = await seedWedding({
    customForms: [{ key: "shuttle", title: "Shuttle", perPerson: false, questions: [] }],
    household: [
      { key: "a", firstName: "Ines" },
      { key: "b", firstName: "Ines" },
      { key: "hugo", firstName: "Hugo" },
    ],
  });
  const { owner, weddingId, guests, forms } = seeded;
  const table = randomUUID();
  const group = randomUUID();
  const ok = async (write: PromiseLike<{ error: unknown }>) => expect((await write).error).toBeNull();
  const [guest_a, guest_b] = [guests.b.id, guests.hugo.id].sort();

  // Each record holds a part, so something moves whichever one is kept.
  await ok(owner.from("seating_tables").insert({ id: table, wedding_id: weddingId, name: "Olive", shape: "round", capacity: 8 }));
  await ok(owner.from("guest_groups").insert({ id: group, wedding_id: weddingId, name: "Choir" }));
  await ok(owner.from("guests").update({ seating_table_id: table, seat_index: 2 }).eq("id", guests.a.id));
  await ok(owner.from("guest_group_members").insert({ guest_id: guests.a.id, group_id: group }));
  await ok(owner.from("seating_wishes").insert({ wedding_id: weddingId, guest_a, guest_b, kind: "apart" }));
  await ok(owner.rpc("submit_form_response", { p_token: guests.b.token, p_form_id: forms.shuttle, p_answers: { seats: "2" } }));

  await signInAsOwner(page, seeded);
  await page.goto("/guests/duplicates");
  await page.getByRole("button", { name: "Review merge" }).click();
  await page.getByRole("button", { name: "Merge", exact: true }).click();
  await expect(page.getByText("Nothing to review.")).toBeVisible();

  const { data: left } = await owner.from("guests").select("id, seating_table_id, seat_index").eq("wedding_id", weddingId).eq("first_name", "Ines");
  expect(left).toEqual([{ id: expect.any(String), seating_table_id: table, seat_index: 2 }]);
  const kept = left![0].id as string;
  const { data: groups } = await owner.from("guest_group_members").select("group_id").eq("guest_id", kept);
  expect(groups).toEqual([{ group_id: group }]);
  const { data: wishes } = await owner.from("seating_wishes").select("guest_a, guest_b, kind").eq("wedding_id", weddingId);
  const [low, high] = [kept, guests.hugo.id].sort();
  expect(wishes).toEqual([{ guest_a: low, guest_b: high, kind: "apart" }]);
  expect(await answersOf(seeded, forms.shuttle, kept)).toEqual({ seats: "2" });
});
