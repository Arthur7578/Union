import { expect, test } from "./support/organiser";

// QA (PR #143): Account › Union is now the only place to set how much Union
// does on its own. When the save fails, the couple must be told and the
// switch must not pretend the new level was kept.

test("a failed save of Union's autonomy shows an error and keeps the previous level", async ({ page, supabase }) => {
  await page.route(/\/rest\/v1\/weddings/, (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "boom" }) })
      : route.fallback(),
  );
  await page.goto("/account/union");

  const levels = page.getByRole("tablist", { name: "How much Union does on its own" });
  await levels.getByRole("tab", { name: "Auto" }).click();

  await expect(page.getByRole("alert").filter({ hasText: "Couldn't save that — try again." })).toBeVisible();
  await expect(levels.getByRole("tab", { name: "Ask first" })).toHaveAttribute("aria-selected", "true");
  expect(supabase.tables.weddings[0].autonomy).toBe("ask");
  // The switch is usable again once the save has failed.
  await expect(levels.getByRole("tab", { name: "Suggest" })).toBeEnabled();
});
