import { expect, test } from "@playwright/test";
import { seedOrganiser, seedWedding, signInAsOwner } from "./support/seed";

// QA (PR #146): the autonomy setting on You › Union is only tested on the fake
// Supabase (no row-level security) and in SQL. This drives the real page as an
// active co-organiser, against the real database, and reloads.

test("an active co-organiser saves Union's autonomy from You › Union and it stays after a reload", async ({ page }) => {
  const seeded = await seedWedding({ household: [{ key: "camille", firstName: "Camille" }] });
  const co = await seedOrganiser();
  const { error } = await seeded.owner.from("wedding_collaborators").insert({
    wedding_id: seeded.weddingId,
    email: co.session.user.email,
    user_id: co.userId,
    status: "active",
    joined_at: new Date().toISOString(),
  });
  if (error) throw error;

  await signInAsOwner(page, { ownerSession: co.session });
  await page.goto("/account/union");

  const levels = page.getByRole("tablist", { name: "How much Union does on its own" });
  await expect(levels.getByRole("tab", { name: "Ask first" })).toHaveAttribute("aria-selected", "true");
  await levels.getByRole("tab", { name: "Suggest" }).click();
  await expect(levels.getByRole("tab", { name: "Suggest" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Couldn't save that — try again.")).toHaveCount(0);

  await page.reload();
  await expect(levels.getByRole("tab", { name: "Suggest" })).toHaveAttribute("aria-selected", "true");

  // The owner sees the co-organiser's choice, and the team's activity has it.
  const { data: wedding } = await seeded.owner.from("weddings").select("autonomy").eq("id", seeded.weddingId).single();
  expect(wedding?.autonomy).toBe("suggest");
  const { data: log } = await seeded.owner
    .from("activity_log")
    .select("action_key")
    .eq("wedding_id", seeded.weddingId)
    .eq("action_key", "autonomy_changed");
  expect(log).toHaveLength(1);
});
