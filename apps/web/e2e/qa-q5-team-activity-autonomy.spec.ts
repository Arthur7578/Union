import { expect, test } from "./support/organiser";

// QA (PR #143): the autonomy switch left the Team page, but the activity feed
// still words an autonomy change with the level's label. The feed itself moved
// from Team to Plan › Today (docs/product/organiser-ia.md, step 3).

test("the activity feed words a change of Union's autonomy with the level's name", async ({ page, supabase }) => {
  supabase.tables.activity_log.push({
    id: "a-1",
    wedding_id: "wedding-1",
    action_key: "autonomy_changed",
    action_data: { level: "suggest" },
    action_text: "raw autonomy text",
    actor_kind: "user",
    actor_label: "Maya",
    created_at: "2026-01-02T00:00:00Z",
  });
  await page.goto("/today");

  await expect(page.getByText("set how much Union does on its own to “Suggest”")).toBeVisible();
  await expect(page.getByText("raw autonomy text")).toHaveCount(0);
});
