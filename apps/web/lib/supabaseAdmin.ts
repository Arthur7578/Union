import { createUnionClient, type UnionClient } from "@union/shared";
import { SUPABASE_URL } from "./supabaseConfig";

/**
 * The server's secret-key Supabase client, or null when the deployment has
 * no secret key. Server code only (the key is never NEXT_PUBLIC): it bypasses row level security, so it is only
 * used for what a checked invitation link may already see (signing the
 * couple's photo paths get_guest_page returned).
 */
export function getAdminSupabase(): UnionClient | null {
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!key || !SUPABASE_URL) return null;
  return createUnionClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
