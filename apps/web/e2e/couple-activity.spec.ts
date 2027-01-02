import { expect, test } from "./support/organiser";

// One activity feed for the app (docs/product/organiser-ia.md, step 3): what
// Union, co-organisers and guests did lives on Plan › Today, and the Team page
// keeps only the people. A couple-* spec, so it runs on a phone and on desktop.

function entry(id: string, created_at: string, fields: Record<string, unknown>) {
  return {
    id,
    wedding_id: "wedding-1",
    action_data: {},
    action_text: "raw text",
    actor_kind: "person",
    actor_label: "Maya",
    created_at,
    ...fields,
  };
}

test("shows what Union and the team did on Today, newest first", async ({ page, supabase }) => {
  supabase.tables.activity_log.push(
    entry("a-1", "2026-01-01T00:00:00Z", {
      action_key: "guest_added",
      action_data: { guest_name: "Léa Martin" },
    }),
    entry("a-2", "2026-01-03T00:00:00Z", {
      action_key: "collaborator_invited",
      action_data: { email: "sam@example.com" },
      actor_kind: "union",
      actor_label: "Union",
    }),
  );
  await page.goto("/today");

  const feed = page.getByRole("region", { name: "Activity" });
  // The real entries, newest first; the sample "just closed" item Today used
  // to show apart comes last, marked Sample (step 4).
  await expect(feed.getByRole("listitem")).toHaveText([
    /Union invited sam@example\.com to plan together/,
    /Maya added Léa Martin as a guest/,
    /Venue deposit paid.*Sample$/,
  ]);
  await expect(page.getByText("raw text")).toHaveCount(0);
});

// What an assistant did can be undone from its line (#270). What undoing does
// to the data is tested on the real database: couple-assistant-saved.spec.ts.
test("undoes what an assistant did, one line or the whole call, and says why when it cannot", async ({ page, supabase }) => {
  const added = (id: string, name: string, at: string) => entry(id, at, { action_key: "assistant_added", action_data: { kind: "task", name, via: "Claude" } });
  supabase.tables.activity_log.push(
    added("a-1", "Call the band", "2026-01-01T00:00:00Z"), added("a-2", "Taste the wine", "2026-01-01T00:00:01Z"), added("a-3", "Old one", "2025-10-01T00:00:00Z"),
  );
  let open = [{ activity_id: "a-1", batch: "7" }, { activity_id: "a-2", batch: "7" }];
  let reason: string | null = "changed_since";
  supabase.rpcHandlers.assistant_changes = () => open;
  supabase.rpcHandlers.undo_assistant_changes = ({ p_activity_ids }) => {
    const ids = p_activity_ids as string[];
    if (!reason) {
      open = open.filter((o) => !ids.includes(o.activity_id));
      supabase.tables.activity_log.push(entry("a-9", "2026-01-02T00:00:00Z", { action_key: "assistant_undone", action_data: { kind: "task", name: "Taste the wine", via: "Claude", action: "added" } }));
    }
    return ids.map((activity_id) => ({ activity_id, reason }));
  };
  await page.goto("/today");

  const feed = page.getByRole("region", { name: "Activity" });
  const wine = feed.getByRole("button", { name: "Undo: added the task “Taste the wine” with Claude" });
  await expect(wine).toBeVisible();
  // Too old, or not an assistant's: nothing to undo there.
  await expect(feed.getByRole("listitem").filter({ hasText: "Old one" }).getByRole("button")).toHaveCount(0);
  // Offered once for what was added together.
  await expect(feed.getByRole("button", { name: "Undo the 2 changes made together" })).toHaveCount(1);

  await wine.click();
  await expect(feed.getByRole("status")).toHaveText("Someone changed it since: their version is kept.");
  await feed.getByRole("button", { name: "Undo the 2 changes made together" }).click();
  await expect(feed.getByRole("status")).toHaveText("0 of 2: the rest was not undone. Someone changed it since: their version is kept.");

  reason = null;
  await wine.click();
  await expect(feed.getByRole("status")).toHaveText("Undone.");
  await expect(feed.getByText("Maya undid an addition made with Claude: the task “Taste the wine”")).toBeVisible();
  await expect(wine).toHaveCount(0);
  await expect(feed.getByRole("button", { name: /^Undo/ })).toHaveCount(1);
});

test("says where an assistant moved people, and names what undoing them together is about", async ({ page, supabase }) => {
  const moved = (id: string, name: string, from: object) =>
    entry(id, `2026-01-01T00:00:0${id.at(-1)}Z`, { action_key: "assistant_changed", action_data: { kind: "guest", name, via: "Claude", fields: ["room_block_id"], from, to: { place: "Auberge" } } });
  supabase.tables.activity_log.push(moved("a-1", "Anne", { own: true }), moved("a-2", "Emma", { place: "Maison", room: "Rouge", bed: "double" }));
  supabase.rpcHandlers.assistant_changes = () => ["a-1", "a-2"].map((activity_id) => ({ activity_id, batch: "7" }));
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/today");

  const feed = page.getByRole("region", { name: "Activity" });
  await expect(feed.getByText("changed the bed of “Anne” with Claude: their own bed → Auberge")).toBeVisible();
  await expect(feed.getByText("changed the bed of “Emma” with Claude: Maison, Rouge, Double bed → Auberge")).toBeVisible();
  await expect(feed.getByRole("button", { name: "Undo the 2 moves to “Auberge”" })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("says the feed is empty when nothing happened yet", async ({ page }) => {
  await page.goto("/today");

  const feed = page.getByRole("region", { name: "Activity" });
  await expect(feed.getByText("Nothing yet — what you and Union do together will show up here.")).toBeVisible();
});

test("keeps the Team page to the people, without the feed", async ({ page, supabase }) => {
  supabase.tables.activity_log.push(
    entry("a-1", "2026-01-01T00:00:00Z", {
      action_key: "guest_added",
      action_data: { guest_name: "Léa Martin" },
    }),
  );
  await page.goto("/plan/team");

  await expect(page.getByText("Your team · 1")).toBeVisible();
  await expect(page.getByText("Who did what")).toHaveCount(0);
  await expect(page.getByText("added Léa Martin as a guest")).toHaveCount(0);
});
