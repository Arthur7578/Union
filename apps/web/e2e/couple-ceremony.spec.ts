import { expect, test } from "./support/organiser";
import { everyoneComes } from "./support/seating";

// How many chairs and rows for the ceremony (issue #175). Two guests come,
// three have not replied: five chairs, in rows of two times five.

test("works out the rows, and stores the layout and the reserved rows", async ({ page, supabase }) => {
  await page.goto("/guests/hosting");
  await page.getByRole("link", { name: /^Ceremony/ }).click();
  await expect(page.getByText("2 coming and 3 uncertain replies", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "1 row of twice 5 chairs" })).toBeVisible();
  await expect(page.getByText("10 chairs set out, 5 spare in the last row.")).toBeVisible();

  const perSide = page.getByRole("group", { name: "Chairs on each side" }).getByRole("button");
  for (let i = 0; i < 4; i++) await perSide.first().click();
  await expect(page.getByRole("img", { name: "3 rows of twice 1 chair" })).toBeVisible();
  await page.getByRole("group", { name: "Reserved rows" }).getByRole("button").last().click();
  await expect.poll(() => supabase.tables.weddings[0]).toMatchObject({ ceremony_chairs_per_side: 1, ceremony_reserved_rows: 2 });

  await page.reload();
  await expect(page.getByRole("img", { name: "3 rows of twice 1 chair" })).toBeVisible();
});

test("says so when a setting is not saved", async ({ page, supabase }) => {
  everyoneComes(supabase);
  await page.goto("/guests/ceremony");
  await expect(page.getByRole("img", { name: "1 row of twice 5 chairs" })).toBeVisible();
  await page.route("**/rest/v1/weddings*", (route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 500, body: "{}" }) : route.fallback()));
  await page.getByRole("button", { name: "1 row of 2 × 4" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "could not be saved" })).toBeVisible();
  await expect(page.getByRole("img", { name: "1 row of twice 5 chairs" })).toBeVisible();
});
