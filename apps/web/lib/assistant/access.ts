import { createUnionClient, type UnionClient } from "@union/shared";
import { unseal } from "@/lib/assistant/oauth";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabaseConfig";

/** Where assistants reach Union, on the site's own address. */
export const MCP_PATH = "/api/mcp";
const METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_PATH}`;

/** Tells an assistant who signs organisers in (RFC 9728). */
export function resourceMetadata(origin: string) {
  return {
    resource: `${origin}${MCP_PATH}`,
    resource_name: "Union",
    authorization_servers: [origin],
    scopes_supported: ["email"],
    bearer_methods_supported: ["header"],
  };
}

export const challenge = (origin: string, invalid: boolean) =>
  `Bearer ${invalid ? 'error="invalid_token", ' : ""}resource_metadata="${origin}${METADATA_PATH}"`;

/** The OAuth client a token was given to. A session opened by signing in to
 *  Union has none. Only trust it once Supabase has accepted the token. */
export function clientIdOf(token: string): string | null {
  try {
    const claims: unknown = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    const id = (claims as { client_id?: unknown } | null)?.client_id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

export type Access = { ok: true; supabase: UnionClient } | { ok: false; reason: "missing" | "invalid" | "unavailable" };

/**
 * Opens the token Union gave (oauth.ts), then checks it with Supabase (so one the organiser took back stops at
 * once) and returns a client that acts with it: the database decides what it
 * may do (20270103090000_assistant_access.sql). A plain Union session is
 * refused, because the database only limits tokens given to an assistant.
 */
export async function assistantAccess(request: Request): Promise<Access> {
  const given = /^bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!given) return { ok: false, reason: "missing" };
  const token = unseal("access", given);
  if (!token || !clientIdOf(token)) return { ok: false, reason: "invalid" };
  const supabase = createUnionClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (data?.user) return { ok: true, supabase };
  const status = error?.status ?? 0;
  return { ok: false, reason: status >= 400 && status < 500 && status !== 429 ? "invalid" : "unavailable" };
}
