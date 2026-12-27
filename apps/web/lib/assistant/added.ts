import { RefusedByUnion } from "./wedding";
import type { Scope } from "./server";

export const ADDED_KINDS = ["task", "guest", "budget_line", "moment"] as const;

const WHY: Record<string, string> = {
  not_added: "was not added through this person's assistant, or is no longer there",
  replied: "has replied",
  has_offer_or_payment: "has an offer or a payment",
  seen_by_guests: "is shown to guests",
};

/** Takes back what this person added through an assistant. The database keeps
 *  track of it and decides (20270104090000): all of them go, or none. */
export async function removeAdded(scope: Scope, { kind, ids }: { kind: (typeof ADDED_KINDS)[number]; ids: string[] }) {
  const ask = async (remove: boolean) => {
    const { data, error } = await scope.supabase.rpc("assistant_remove_added", { p_wedding_id: scope.wedding.id, p_kind: kind, p_ids: ids, p_remove: remove });
    if (error) throw error;
    const kept = data.filter((row) => row.refused);
    if (kept.length) {
      const reasons = kept.map((row) => `${nameOf(row.details) ?? row.id} ${WHY[row.refused!] ?? row.refused}`).join("; ");
      throw new RefusedByUnion(`Nothing was removed: ${reasons}. The person can delete it in Union. Do not mark it done or empty it instead.`);
    }
    return data.map((row) => ({ id: row.id, ...(row.details as object) }));
  };
  if (isMany(ids)) scope.confirm({ remove: kind, entries: await ask(false) });
  return { removed: await ask(true) };
}

const nameOf = (details: unknown) => {
  const name = (details as { name?: unknown } | null)?.name;
  return typeof name === "string" ? name : name && typeof name === "object" ? String(Object.values(name)[0]) : null;
};

/** Beyond this, a list is read before it is saved: a slip costs more. */
export const isMany = (entries: readonly unknown[]) => entries.length > 5;
