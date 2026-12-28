import type { Scope } from "./server";
import { RefusedByUnion } from "./wedding";

/** What to say of an id that is not there. When this person's own assistant
 *  deleted it, that is told, with the way to put it back. Anything else, another
 *  wedding's id included, reads the same: not in this wedding. */
export async function missing({ supabase, wedding }: Scope, id: string, otherwise: string): Promise<RefusedByUnion> {
  const { data, error } = await supabase.rpc("assistant_changes", { p_wedding_id: wedding.id });
  if (error) throw error;
  const gone = (data ?? []).find((c) => c.row_id === id && c.action === "removed");
  if (!gone) return new RefusedByUnion(otherwise);
  return new RefusedByUnion(
    `"${gone.name}" was deleted on ${gone.made_at.slice(0, 10)} through ${gone.via}. It can still be put back if the person wants it: undo_changes with change_id ${gone.activity_id}.`,
  );
}
