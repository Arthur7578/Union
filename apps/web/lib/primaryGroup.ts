import type { UnionClient } from "@union/shared";

/**
 * When a primary text group is supplied, make sure a matching guest_groups
 * row exists and add a membership so multi-group screens stay consistent.
 */
export async function ensurePrimaryMembership(
  supabase: UnionClient,
  guestId: string,
  weddingId: string,
  primaryName: string | null | undefined,
): Promise<void> {
  if (!primaryName) return;
  const trimmed = primaryName.trim();
  if (!trimmed) return;
  const { data: existing } = await supabase
    .from("guest_groups")
    .select("id")
    .eq("wedding_id", weddingId)
    .eq("name", trimmed)
    .maybeSingle();
  let groupId = existing?.id;
  if (!groupId) {
    const { data: created } = await supabase
      .from("guest_groups")
      .insert({ wedding_id: weddingId, name: trimmed })
      .select("id")
      .single();
    groupId = created?.id;
  }
  if (!groupId) return;
  const ins = await supabase
    .from("guest_group_members")
    .insert({ guest_id: guestId, group_id: groupId });
  if (ins.error && (ins.error as { code?: string }).code !== "23505") {
    throw ins.error;
  }
}
