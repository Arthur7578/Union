import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { leaveTo } from "@/lib/returnTo";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabaseConfig";

/*
 * Letting an assistant in. Supabase Auth signs the organiser in and keeps
 * what they allowed, but the token it gives is a full session: outside the
 * Data API it could change the account's password. So an assistant never
 * holds it. Union stands in between: it registers the assistant at Supabase
 * with a secret only Union knows, exchanges the code itself, and hands over
 * tokens sealed with its own key, which only /api/mcp can open.
 * See docs/assistants.md.
 */

type Kind = "client" | "access" | "refresh" | "confirm";
const VERSION = "u1.";

/** One key per kind, so that a refresh token is never taken for an access
 *  token. Drawn from the server's secret: changing it disconnects everyone. */
function keyFor(kind: Kind): Buffer | null {
  const secret = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return secret ? Buffer.from(hkdfSync("sha256", secret, "", `union-assistant-${kind}`, 32)) : null;
}

export function seal(kind: Kind, text: string): string {
  const key = keyFor(kind);
  if (!key) throw new Error("No secret key to seal with");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return VERSION + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** Proves later that Union wrote this text (confirm.ts). */
export function sign(text: string): string {
  const key = keyFor("confirm");
  if (!key) throw new Error("No secret key to sign with");
  return createHmac("sha256", key).update(text).digest("base64url");
}

/** What was sealed; null for anything Union did not seal as that kind. */
export function unseal(kind: Kind, sealed: string): string | null {
  const key = keyFor(kind);
  if (!key || !sealed.startsWith(VERSION)) return null;
  const raw = Buffer.from(sealed.slice(VERSION.length), "base64url");
  if (raw.length < 28) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return decipher.update(raw.subarray(28), undefined, "utf8") + decipher.final("utf8");
  } catch {
    return null;
  }
}

type Registered = { id: string; secret: string };
function clientOf(sealed: unknown): Registered | null {
  const text = typeof sealed === "string" ? unseal("client", sealed) : null;
  return text ? (JSON.parse(text) as Registered) : null;
}

const auth = (path: string) => `${SUPABASE_URL.replace(/\/$/, "")}/auth/v1/oauth/${path}`;

/** Where an assistant registers, sends the organiser, and gets its tokens (RFC 8414). */
export const authorizationServer = (origin: string) => ({
  issuer: origin,
  authorization_endpoint: `${origin}/oauth/authorize`,
  token_endpoint: `${origin}/oauth/token`,
  registration_endpoint: `${origin}/oauth/register`,
  scopes_supported: ["email"],
  response_types_supported: ["code"],
  response_modes_supported: ["query"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  token_endpoint_auth_methods_supported: ["none"],
  code_challenge_methods_supported: ["S256"],
});

const refuse = (error: string, error_description: string, status = 400) =>
  Response.json({ error, error_description }, { status, headers: { "Cache-Control": "no-store" } });

/** A site over https, an app's own scheme, or a program on the person's computer. */
function goodRedirect(uri: unknown): uri is string {
  if (typeof uri !== "string" || uri.length > 2000 || !leaveTo(uri)) return false;
  const { protocol, hostname, hash } = new URL(uri);
  return !hash && (protocol !== "http:" || ["localhost", "127.0.0.1", "[::1]"].includes(hostname));
}

/** An assistant introduces itself (RFC 7591). Nobody has allowed it anything yet. */
export async function register(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { client_name?: unknown; redirect_uris?: unknown } | null;
  const uris = body?.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10 || !uris.every(goodRedirect)) {
    return refuse("invalid_redirect_uri", "Give 1 to 10 redirect_uris, over https unless they stay on the person's own device.");
  }
  // Shown to the organiser: one line, no invisible characters.
  const name = (typeof body?.client_name === "string" ? body.client_name : "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 80) || "AI";
  const admin = getAdminSupabase();
  if (!admin) return refuse("temporarily_unavailable", "Assistants are not set up here.", 503);
  const { data, error } = await admin.auth.admin.oauth.createClient({ client_name: name, redirect_uris: uris, token_endpoint_auth_method: "client_secret_post" });
  if (error || !data?.client_secret) {
    console.error("assistant registration", error?.message ?? "no secret returned");
    return refuse("temporarily_unavailable", "Union could not register this assistant. Try again later.", 503);
  }
  return Response.json(
    {
      client_id: seal("client", JSON.stringify({ id: data.client_id, secret: data.client_secret } satisfies Registered)),
      client_name: name, redirect_uris: uris, token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

/** Sends the organiser on to Supabase, which asks them on /oauth/consent. */
export function authorize(request: Request): Response {
  const asked = new URL(request.url).searchParams;
  const client = clientOf(asked.get("client_id"));
  if (!client) return refuse("invalid_client", "Union does not know this assistant. Remove the connector and add it again.");
  if (!asked.get("code_challenge") || asked.get("code_challenge_method") !== "S256") return refuse("invalid_request", "PKCE with S256 is required.");
  const query = new URLSearchParams({ client_id: client.id, scope: "email" });
  for (const name of ["response_type", "redirect_uri", "state", "code_challenge", "code_challenge_method"]) {
    const value = asked.get(name);
    if (value) query.set(name, value);
  }
  return new Response(null, { status: 302, headers: { Location: `${auth("authorize")}?${query}`, "Cache-Control": "no-store" } });
}

/** Exchanges a code, or a refresh token, and seals what Supabase gives. */
export async function token(request: Request): Promise<Response> {
  const asked = new URLSearchParams(await request.text());
  const client = clientOf(asked.get("client_id"));
  if (!client) return refuse("invalid_client", "Union does not know this assistant.", 401);
  const send = new URLSearchParams({ client_id: client.id, client_secret: client.secret });
  const grant = asked.get("grant_type");
  if (grant === "authorization_code") {
    for (const name of ["code", "redirect_uri", "code_verifier"]) send.set(name, asked.get(name) ?? "");
  } else if (grant === "refresh_token") {
    const refresh = unseal("refresh", asked.get("refresh_token") ?? "");
    if (!refresh) return refuse("invalid_grant", "This refresh token is not valid.");
    send.set("refresh_token", refresh);
  } else return refuse("unsupported_grant_type", "Use authorization_code or refresh_token.");
  send.set("grant_type", grant);

  const answer = await fetch(auth("token"), { method: "POST", headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, body: send }).catch(() => null);
  const given = (await answer?.json().catch(() => null)) as { access_token?: string; refresh_token?: string; expires_in?: number } | null;
  if (!answer || answer.status >= 500 || answer.status === 429) return refuse("temporarily_unavailable", "Try again in a moment.", 503);
  if (!answer.ok || !given?.access_token) return refuse("invalid_grant", "This code or refresh token is no longer valid.");
  return Response.json(
    {
      access_token: seal("access", given.access_token), token_type: "Bearer", expires_in: given.expires_in, scope: "email",
      ...(given.refresh_token ? { refresh_token: seal("refresh", given.refresh_token) } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
