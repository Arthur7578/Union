import { getBrowserSupabase } from "@/lib/supabaseClient";
import type { DBInvitation } from "./page";

export type AddKind = "partner" | "child";
export type Candidates = DBInvitation["self_merge_candidates"];
type Companion = DBInvitation["companions"][number];

/**
 * Creates the partner or child a guest adds while replying, through
 * rsvp_register_companion (which enforces the permissions and catches
 * duplicates server-side). Answers the new companion, or the people already
 * on the list who look like them, unless `force` says to add them anyway.
 */
export async function registerCompanion({
  token,
  isDemo,
  kind,
  firstName,
  lastName,
  force = false,
}: {
  token: string;
  isDemo: boolean;
  kind: AddKind;
  firstName: string;
  lastName: string;
  force?: boolean;
}): Promise<{ companion: Companion } | { candidates: Candidates }> {
  let id = `demo-${kind}-${Date.now()}`;
  if (!isDemo) {
    const { data, error } = await getBrowserSupabase().rpc("rsvp_register_companion", {
      p_token: token,
      p_kind: kind,
      p_first_name: firstName,
      p_last_name: lastName || undefined,
      p_resolve: force ? "force_create" : "auto",
    });
    if (error) throw error;
    const result = data as { status: "candidates" | "created"; candidates?: Candidates; guest_id?: string };
    if (result.status === "candidates") return { candidates: result.candidates ?? [] };
    id = result.guest_id as string;
  }
  return {
    companion: {
      id,
      first_name: firstName,
      last_name: lastName || null,
      age_years: null,
      relationship: kind === "partner" ? "partner_of" : "parent_of",
      rsvp_status: "pending",
      dietary_notes: null,
    },
  };
}
