import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.fn();
let admin = true;
vi.mock("@/lib/supabaseConfig", () => ({ SUPABASE_URL: "https://db.example", SUPABASE_PUBLISHABLE_KEY: "key" }));
vi.mock("@/lib/supabaseAdmin", () => ({ getAdminSupabase: () => (admin ? { auth: { admin: { oauth: { createClient } } } } : null) }));

import { GET as metadata } from "@/app/.well-known/oauth-authorization-server/[[...path]]/route";
import { authorize, register, seal, token, unseal } from "./oauth";

const CLIENT = () => seal("client", JSON.stringify({ id: "real-id", secret: "real-secret" }));
const post = (body: BodyInit) => new Request("https://union.example/oauth", { method: "POST", body });
const fetched = vi.fn();

beforeEach(() => {
  admin = true;
  vi.stubEnv("SUPABASE_SECRET_KEY", "server-secret");
  vi.stubGlobal("fetch", fetched.mockReset());
  createClient.mockReset().mockResolvedValue({ data: { client_id: "real-id", client_secret: "real-secret" }, error: null });
});
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.restoreAllMocks()));

describe("sealing", () => {
  it("gives back what was sealed, only as the same kind, with the same secret, untouched", () => {
    const sealed = seal("access", "a token é");
    expect(sealed).not.toContain("token");
    expect(unseal("access", sealed)).toBe("a token é");
    expect(unseal("refresh", sealed)).toBeNull();
    expect(unseal("access", `${sealed.slice(0, -4)}AAAA`)).toBeNull();
    for (const bad of ["", "u1.", "u1.AAAA", "a token"]) expect(unseal("access", bad)).toBeNull();
    vi.stubEnv("SUPABASE_SECRET_KEY", "another");
    expect(unseal("access", sealed)).toBeNull();
  });

  it("refuses to work without a secret", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(() => seal("access", "x")).toThrow();
    expect(unseal("access", "u1.x")).toBeNull();
  });
});

describe("registering", () => {
  const ask = (body: object) => register(post(JSON.stringify(body)));

  it("keeps the secret: the assistant only gets a sealed id", async () => {
    const response = await ask({ client_name: "My\u202e\n  Assistant", redirect_uris: ["https://a.example/cb", "http://127.0.0.1:9/cb", "cursor://cb"] });
    expect(response.status).toBe(201);
    const text = await response.text();
    expect(text).not.toMatch(/real-(id|secret)/);
    expect(JSON.parse(text)).toMatchObject({ client_name: "My Assistant", token_endpoint_auth_method: "none" });
    expect(createClient).toHaveBeenCalledWith(expect.objectContaining({ client_name: "My Assistant", token_endpoint_auth_method: "client_secret_post" }));
  });

  it("refuses an unsafe way back", async () => {
    for (const uris of [undefined, [], ["http://a.example/cb"], ["javascript:alert(1)"], ["https://a.example/#x"], [3], Array(11).fill("https://a.example")]) {
      expect((await ask({ redirect_uris: uris })).status, String(uris)).toBe(400);
    }
    expect((await register(post("not json"))).status).toBe(400);
    expect(createClient).not.toHaveBeenCalled();
  });

  it("says when it cannot", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    createClient.mockResolvedValue({ data: null, error: { message: "off" } });
    expect((await ask({ redirect_uris: ["https://a.example"] })).status).toBe(503);
    admin = false;
    expect((await ask({ redirect_uris: ["https://a.example"] })).status).toBe(503);
  });
});

describe("asking for access", () => {
  const ask = (query: Record<string, string>) => authorize(new Request(`https://union.example/oauth/authorize?${new URLSearchParams(query)}`));

  it("sends on to Supabase under the real id, for the email only", () => {
    const response = ask({ client_id: CLIENT(), response_type: "code", redirect_uri: "https://a.example/cb", state: "s", code_challenge: "c", code_challenge_method: "S256", scope: "openid phone", prompt: "none" });
    expect(response.status).toBe(302);
    const to = new URL(response.headers.get("location")!);
    expect(to.origin + to.pathname).toBe("https://db.example/auth/v1/oauth/authorize");
    expect(Object.fromEntries(to.searchParams)).toEqual({ client_id: "real-id", scope: "email", response_type: "code", redirect_uri: "https://a.example/cb", state: "s", code_challenge: "c", code_challenge_method: "S256" });
  });

  it("refuses an unknown assistant, and one without PKCE", () => {
    expect(ask({ client_id: "real-id", code_challenge: "c", code_challenge_method: "S256" }).status).toBe(400);
    expect(ask({ client_id: CLIENT() }).status).toBe(400);
    expect(ask({ client_id: CLIENT(), code_challenge: "c", code_challenge_method: "plain" }).status).toBe(400);
  });
});

describe("getting tokens", () => {
  const ask = (form: Record<string, string>) => token(post(new URLSearchParams(form)));
  const sent = () => Object.fromEntries(fetched.mock.calls[0][1].body);

  it("exchanges the code with the secret, and seals both tokens", async () => {
    fetched.mockResolvedValue(Response.json({ access_token: "raw-access", refresh_token: "raw-refresh", id_token: "raw-id", expires_in: 3600 }));
    const response = await ask({ grant_type: "authorization_code", client_id: CLIENT(), code: "c", redirect_uri: "https://a.example/cb", code_verifier: "v" });
    const text = await response.text();
    expect(text).not.toContain("raw-");
    const given = JSON.parse(text);
    expect(given).toMatchObject({ token_type: "Bearer", expires_in: 3600 });
    expect(given.id_token).toBeUndefined();
    expect(unseal("access", given.access_token)).toBe("raw-access");
    expect(sent()).toEqual({ grant_type: "authorization_code", client_id: "real-id", client_secret: "real-secret", code: "c", redirect_uri: "https://a.example/cb", code_verifier: "v" });

    fetched.mockClear().mockResolvedValue(Response.json({ access_token: "raw-2" }));
    expect((await ask({ grant_type: "refresh_token", client_id: CLIENT(), refresh_token: given.refresh_token })).status).toBe(200);
    expect(sent()).toMatchObject({ grant_type: "refresh_token", refresh_token: "raw-refresh" });
  });

  it("refuses what it did not give, without asking Supabase", async () => {
    expect((await ask({ grant_type: "authorization_code", client_id: "real-id" })).status).toBe(401);
    expect((await ask({ grant_type: "refresh_token", client_id: CLIENT(), refresh_token: "raw-refresh" })).status).toBe(400);
    expect((await ask({ grant_type: "password", client_id: CLIENT() })).status).toBe(400);
    expect(fetched).not.toHaveBeenCalled();
  });

  it("tells a refusal, after which to ask again, from a moment's trouble", async () => {
    const renew = () => ask({ grant_type: "refresh_token", client_id: CLIENT(), refresh_token: seal("refresh", "r") });
    fetched.mockResolvedValue(Response.json({ error: "invalid_grant" }, { status: 400 }));
    expect(await (await renew()).json()).toMatchObject({ error: "invalid_grant" });
    fetched.mockResolvedValue(new Response("down", { status: 502 }));
    expect((await renew()).status).toBe(503);
    fetched.mockRejectedValue(new Error("network"));
    expect((await renew()).status).toBe(503);
  });
});

it("announces endpoints on Union's own address", async () => {
  const data = await metadata(new Request("https://union.example/.well-known/oauth-authorization-server")).json();
  expect(data).toMatchObject({ issuer: "https://union.example", token_endpoint: "https://union.example/oauth/token", registration_endpoint: "https://union.example/oauth/register", code_challenge_methods_supported: ["S256"] });
});
