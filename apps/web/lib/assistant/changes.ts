import { isMany } from "./confirm";
import type { Scope } from "./server";
import { RefusedByUnion } from "./wedding";

export const REMOVABLE = ["task", "guest", "budget_line", "moment", "offer"] as const;
type Removable = (typeof REMOVABLE)[number];

/** What the person should know before it goes, as the database found it. */
const CAUTIONS: Record<string, string> = {
  not_added_by_you: "not added through this person's assistant in the last 30 days: typed in Union, or added by someone else",
  replied: "has replied: the reply goes too",
  has_offers: "has vendors' offers: those for this line alone go too",
  has_payments: "has payments: they stay, no longer tied to it",
  chosen: "is the offer chosen",
  seen_by_guests: "is shown to guests: it disappears from their page at once",
};
const REFUSED: Record<string, string> = {
  not_found: "is not in this wedding, or is no longer there",
  signed: "is signed or covered by a signed offer: the signature is taken back in Union first",
};

/** Removes entries, all or none (assistant_remove, 20270104090000). What this
 *  person added through an assistant and nobody built on goes at once; the
 *  rest once they said yes to what the recap warns of. */
export async function removeEntries(scope: Scope, { kind, ids }: { kind: Removable; ids: string[] }) {
  const ask = async (mode: "look" | "if_clear" | "confirmed") => {
    const { data, error } = await scope.supabase.rpc("assistant_remove", { p_wedding_id: scope.wedding.id, p_kind: kind, p_ids: ids, p_mode: mode });
    if (error) throw error;
    const kept = data.filter((row) => row.refused);
    if (kept.length) {
      const reasons = kept.map((row) => `${nameOf(row.details) ?? row.id} ${REFUSED[row.refused!] ?? row.refused}`).join("; ");
      throw new RefusedByUnion(`Nothing was removed: ${reasons}. Do not mark it done or empty it instead.`);
    }
    return data;
  };
  const found = await ask("look");
  const weighs = isMany(found) || found.some((row) => row.cautions.length);
  if (weighs) {
    scope.confirm({
      remove: kind,
      entries: found.map((row) => ({ ...(row.details as object), ...(row.cautions.length ? { warning: row.cautions.map((c) => CAUTIONS[c] ?? c) } : {}) })),
    });
  }
  const removed = await ask(weighs ? "confirmed" : "if_clear");
  if (!weighs && removed.some((row) => row.cautions.length)) throw new RefusedByUnion("Nothing was removed: someone just worked on it. Make the call again to see what changed.");
  return { removed: removed.map((row) => ({ id: row.id, ...(row.details as object) })), can_be_undone_for_days: 30 };
}

const nameOf = (details: unknown) => (details as { name?: string } | null)?.name ?? null;

/** What this person's assistants did and can still undo, newest first. */
export async function recentChanges({ supabase, wedding }: Scope) {
  const { data, error } = await supabase.rpc("assistant_changes", { p_wedding_id: wedding.id });
  if (error) throw error;
  return {
    changes: data.map((c) => ({
      change_id: c.activity_id, call: c.batch, action: c.action, kind: c.kind, name: c.name, assistant: c.via, at: c.made_at,
      ...(c.action === "changed" ? { from: c.was, to: c.became } : {}),
    })),
  };
}

const NOT_UNDONE: Record<string, string> = {
  not_found: "not a change this person's assistant made in the last 30 days",
  already_undone: "already undone",
  gone: "deleted since",
  changed_since: "someone changed it since: their version is kept",
  replied: "the guest has replied since",
  has_offers: "it has offers now",
  has_payments: "it has payments now",
  chosen: "the offer was chosen since",
  signed: "it was signed since",
  seen_by_guests: "it is shown to guests now",
};

export async function undoChanges(scope: Scope, { change_ids }: { change_ids: string[] }) {
  const { changes } = await recentChanges(scope);
  const named = new Map(changes.map((c) => [c.change_id, c]));
  if (isMany(change_ids)) scope.confirm({ undo: change_ids.map((id) => named.get(id) ?? { change_id: id }) });
  const { data, error } = await scope.supabase.rpc("undo_assistant_changes", { p_wedding_id: scope.wedding.id, p_activity_ids: change_ids });
  if (error) throw error;
  const view = (id: string) => {
    const c = named.get(id);
    return { change_id: id, ...(c ? { action: c.action, kind: c.kind, name: c.name } : {}) };
  };
  return {
    undone: data.filter((r) => !r.reason).map((r) => view(r.activity_id)),
    left_as_is: data.filter((r) => r.reason).map((r) => ({ ...view(r.activity_id), why: NOT_UNDONE[r.reason!] ?? r.reason })),
  };
}
