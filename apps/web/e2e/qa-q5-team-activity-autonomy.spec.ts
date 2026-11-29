import { expect, test } from "./support/organiser";

// QA (PR #143): the autonomy switch left the Team page, but its feed still
// words an autonomy change with the level's label (AUTONOMY_LABEL).

test("the team's activity words a change of Union's autonomy with the level's name", async ({ page, supabase }) => {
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
  await page.goto("/plan/team");

  await expect(page.getByText("set how much Union does on its own to “Suggest”")).toBeVisible();
  await expect(page.getByText("raw autonomy text")).toHaveCount(0);
});
