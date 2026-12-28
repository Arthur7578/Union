import { createHash, randomBytes } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { e2eEnv } from "./env";

/** Never opened: the browser is stopped there, as it hands over the code. */
const CALLBACK = "https://assistant.example/callback";

const ok = async (response: Response) => {
  if (!response.ok) throw new Error(`${response.status} ${response.url}: ${await response.text()}`);
  return response.json();
};

/**
 * What an assistant does to be let in: finds who signs people in from
 * Union's own answer, registers itself, and sends the organiser to Supabase,
 * which sends them on to the consent page. Returns that page's request, and
 * how to finish once the organiser answered.
 */
export async function requestAccess(baseURL: string, name: string) {
  const refused = await fetch(`${baseURL}/api/mcp`, { method: "POST", body: "{}" });
  const metadata = /resource_metadata="([^"]+)"/.exec(refused.headers.get("www-authenticate") ?? "")?.[1];
  if (refused.status !== 401 || !metadata) throw new Error(`Expected a challenge, got ${refused.status}`);
  const resource = (await ok(await fetch(metadata))) as { resource: string; authorization_servers: string[] };
  const server = (await ok(await fetch(`${resource.authorization_servers[0]}/.well-known/oauth-authorization-server`))) as Record<string, string>;
  const client = await ok(
    await fetch(server.registration_endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: name, redirect_uris: [CALLBACK], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] }),
    }),
  );
  return ask({ authorize: server.authorization_endpoint, token: server.token_endpoint, clientId: client.client_id });
}

/**
 * The same, straight at Supabase, for the token an assistant never sees: the
 * one Union keeps sealed, whose limits the database must hold by itself.
 */
export async function requestRawAccess(name: string) {
  const { url, serviceRoleKey } = e2eEnv();
  const { data, error } = await createClient(url, serviceRoleKey, { auth: { persistSession: false } }).auth.admin.oauth.createClient({
    client_name: name, redirect_uris: [CALLBACK], token_endpoint_auth_method: "client_secret_post",
  });
  if (error) throw error;
  return ask({ authorize: `${url}/auth/v1/oauth/authorize`, token: `${url}/auth/v1/oauth/token`, clientId: data!.client_id, secret: data!.client_secret });
}

async function ask({ authorize, token, clientId, secret }: { authorize: string; token: string; clientId: string; secret?: string }) {
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    response_type: "code", client_id: clientId, redirect_uri: CALLBACK, state: "s", scope: "email",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256",
  });
  let sent = await fetch(`${authorize}?${query}`, { redirect: "manual" });
  // Through Union, Supabase comes next.
  const next = sent.headers.get("location") ?? "";
  if (next.includes("/auth/v1/oauth/authorize")) sent = await fetch(next, { redirect: "manual" });
  // The local Supabase sends to its own site address, not to this server.
  const consent = new URL(sent.headers.get("location") ?? "");

  return {
    consentPath: `${consent.pathname}${consent.search}`,
    /** Runs `answer` (a click), and returns where the browser is sent. */
    async back(page: Page, answer: () => Promise<void>): Promise<URL> {
      await page.route(`${CALLBACK}**`, (route) => route.fulfill({ body: "back at the assistant" }));
      const [request] = await Promise.all([page.waitForRequest((r) => r.url().startsWith(CALLBACK)), answer()]);
      return new URL(request.url());
    },
    async tokens(code: string): Promise<{ access_token: string; refresh_token: string }> {
      const body = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: CALLBACK, client_id: clientId, code_verifier: verifier });
      if (secret) body.set("client_secret", secret);
      return ok(await fetch(token, { method: "POST", body }));
    },
    async renew(refresh_token: string): Promise<{ access_token: string; refresh_token: string }> {
      return ok(await fetch(token, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token, client_id: clientId }) }));
    },
  };
}

/** A real MCP client, connected with that token. */
export async function connect(baseURL: string, token: string) {
  const client = new Client({ name: "e2e", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${baseURL}/api/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  const ask = async (name: string, args: Record<string, unknown> = {}) => {
      const result = await client.callTool({ name, arguments: args });
      const text = (result.content as { text: string }[])[0].text;
      return result.isError ? { error: text } : JSON.parse(text);
  };
  return {
    client, ask,
    /** As an assistant does once the person said yes to the recap. */
    async call(name: string, args: Record<string, unknown> = {}) {
      const first = await ask(name, args);
      if (!first.confirmation_code) return first;
      // Union refuses a code that comes back before anyone could read the recap.
      await new Promise((read) => setTimeout(read, 5_100));
      return ask(name, { ...args, confirmation_code: first.confirmation_code });
    },
  };
}

/** The Data API with that token, without going through Union's server. */
export function dataApi(token: string, method: string, path: string, body?: unknown) {
  const { url, anonKey } = e2eEnv();
  return fetch(`${url}/rest/v1/${path}`, {
    method, headers: { apikey: anonKey, authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  });
}
