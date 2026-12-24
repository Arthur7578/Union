import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";
import { RpcError, type FakeSupabase } from "./support/fakeSupabase";

// Whose first name comes first (You › Your wedding). What the swap moves in
// the database is tested in supabase/tests/database/swap_partners.test.sql.
// A couple-* spec: runs on a phone and on desktop.

const weddingRow = (supabase: FakeSupabase) => supabase.tables.weddings[0];

/** Stands in for the swap_partners RPC; returns the calls it received. */
function swapRpc(supabase: FakeSupabase) {
  const calls: unknown[] = [];
  supabase.rpcHandlers.swap_partners = (args) => {
    calls.push(args.p_wedding_id);
    const w = weddingRow(supabase);
    Object.assign(w, { partner_one: w.partner_two, partner_two: w.partner_one, owner_partner: 3 - (w.owner_partner as number) });
    // `.single()` asks for the one row as an object.
    return { partner_one: w.partner_one, partner_two: w.partner_two, owner_partner: w.owner_partner };
  };
  return calls;
}

const cards = (page: Page) => page.getByRole("region", { name: "The couple" }).getByRole("listitem");

test("shows two people, with the owner's email and each one's guests, who keep them when swapped", async ({ page, supabase }) => {
  const calls = swapRpc(supabase);
  supabase.tables.profiles[0].full_name = null;
  const tie = (id: string, to: string) =>
    Object.assign(supabase.tables.guests.find((g) => g.id === id)!, { couple_tie: "parent", couple_tie_to: to });
  tie("g-ana", "one");
  tie("g-ben", "one");
  tie("g-eva", "two");
  await page.goto("/account/wedding");

  await expect(cards(page).nth(0)).toContainText("Shown first");
  await expect(cards(page).nth(0)).toContainText("maya@example.com");
  await expect(cards(page).nth(0)).toContainText("Account owner · you");
  await expect(cards(page).nth(0)).toContainText("2 guests tied to Maya");
  await expect(cards(page).nth(1)).toContainText("Shown second");
  await expect(cards(page).nth(1)).toContainText("1 guest tied to Daniel");
  await expect(cards(page).nth(1)).not.toContainText("@");
  // No name is an open field.
  await expect(cards(page).getByRole("textbox")).toHaveCount(0);

  await page.getByRole("button", { name: "Swap the order" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Order saved: Daniel & Maya." })).toBeVisible();
  await expect(cards(page).nth(0)).toContainText("1 guest tied to Daniel");
  await expect(cards(page).nth(1)).toContainText("maya@example.com");
  await expect(cards(page).nth(1)).toContainText("2 guests tied to Maya");
  expect(calls).toEqual(["wedding-1"]);

  await page.goto("/account");
  await expect(page.getByText("Daniel & Maya")).toBeVisible();
  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya");
});

test("a name can be corrected, but not replaced by the other partner's", async ({ page, supabase }) => {
  await page.goto("/account/wedding");
  await page.getByRole("button", { name: "Correct Maya's first name" }).click();
  const field = page.getByLabel("Maya's first name", { exact: true });
  await expect(field).toHaveValue("Maya");

  await field.fill("daniel");
  await page.getByRole("button", { name: "Save the name" }).click();
  await expect(cards(page).getByRole("alert")).toContainText("daniel is the other partner");
  expect(weddingRow(supabase)).toMatchObject({ partner_one: "Maya", partner_two: "Daniel" });

  await field.fill("Maïa");
  await page.getByRole("button", { name: "Save the name" }).click();
  await expect(page.getByRole("button", { name: "Correct Maïa's first name" })).toBeVisible();
  expect(weddingRow(supabase)).toMatchObject({ partner_one: "Maïa", partner_two: "Daniel", owner_partner: 1 });
});

test("a missing partner can be added, and there is nothing to swap until then", async ({ page, supabase }) => {
  weddingRow(supabase).partner_two = null;
  await page.goto("/account/wedding");
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Swap the order" })).toHaveCount(0);

  await page.getByRole("button", { name: "Add their name" }).click();
  await page.getByLabel("Partner's first name").fill("Daniel");
  await page.getByRole("button", { name: "Save the name" }).click();
  await expect(page.getByRole("button", { name: "Swap the order" })).toBeVisible();
  expect(weddingRow(supabase).partner_two).toBe("Daniel");
});

test("a co-organiser sees whose account it is", async ({ page, supabase }) => {
  weddingRow(supabase).owner_id = "user-alex";
  supabase.rpcResults.get_wedding_owner = [{ full_name: null, email: "alex@example.com" }];
  await page.goto("/account/wedding");
  await expect(cards(page).nth(0)).toContainText("alex@example.com");
  await expect(cards(page).nth(0)).not.toContainText("you");
});

test("says so when the order could not be changed", async ({ page, supabase }) => {
  supabase.rpcHandlers.swap_partners = () => {
    throw new RpcError(500, "XX000", "boom");
  };
  await page.goto("/account/wedding");
  await page.getByRole("button", { name: "Swap the order" }).click();
  await expect(page.getByText("The order couldn't be changed. Try again.")).toBeVisible();
  await expect(cards(page).nth(0)).toContainText("Maya");
});
