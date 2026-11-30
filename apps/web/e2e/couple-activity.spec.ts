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
