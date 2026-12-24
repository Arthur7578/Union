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

test("puts the other name first, and still greets the owner by their own name", async ({ page, supabase }) => {
  const calls = swapRpc(supabase);
  supabase.tables.profiles[0].full_name = null;
  await page.goto("/account/wedding");
  await expect(page.getByLabel("First name shown first")).toHaveValue("Maya");

  // A name being typed is kept, in its new place, and not saved by the swap.
  await page.getByLabel("First name shown second").fill("Dan");
  await page.getByRole("button", { name: "Swap the order" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Order saved: Daniel & Maya." })).toBeVisible();
  await expect(page.getByLabel("First name shown first")).toHaveValue("Dan");
  await expect(page.getByLabel("First name shown second")).toHaveValue("Maya");
  expect(calls).toEqual(["wedding-1"]);
  expect(weddingRow(supabase)).toMatchObject({ partner_one: "Daniel", partner_two: "Maya", owner_partner: 2 });

  await page.goto("/account");
  await expect(page.getByText("Daniel & Maya")).toBeVisible();
  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya");
});

test("names retyped the other way round are a swap too, but a new name is not", async ({ page, supabase }) => {
  const calls = swapRpc(supabase);
  // The fixture has no address, and shares it: the form would refuse to save.
  weddingRow(supabase).address_visibility = "hidden";
  await page.goto("/account/wedding");
  const save = page.getByRole("button", { name: "Save", exact: true });

  await page.getByLabel("First name shown first").fill("Mia");
  await save.click();
  await expect.poll(() => weddingRow(supabase).partner_one).toBe("Mia");
  expect(calls).toEqual([]);

  await page.getByLabel("First name shown first").fill("Daniel");
  await page.getByLabel("First name shown second").fill("Mia");
  await save.click();
  await expect.poll(() => calls.length).toBe(1);
  await expect.poll(() => weddingRow(supabase)).toMatchObject({ partner_one: "Daniel", partner_two: "Mia", owner_partner: 2 });
});

test("says so when the order could not be changed, and offers no swap with one name", async ({ page, supabase }) => {
  supabase.rpcHandlers.swap_partners = () => {
    throw new RpcError(500, "XX000", "boom");
  };
  await page.goto("/account/wedding");
  await page.getByRole("button", { name: "Swap the order" }).click();
  await expect(page.getByText("The order couldn't be changed. Try again.")).toBeVisible();
  await expect(page.getByLabel("First name shown first")).toHaveValue("Maya");

  weddingRow(supabase).partner_two = null;
  await page.reload();
  await expect(page.getByLabel("First name shown first")).toHaveValue("Maya");
  await expect(page.getByRole("button", { name: "Swap the order" })).toHaveCount(0);
});
