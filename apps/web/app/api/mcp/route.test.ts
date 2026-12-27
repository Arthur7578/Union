import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.SUPABASE_SECRET_KEY = "test-secret";
const getUser = vi.fn();
vi.mock("@/lib/supabaseConfig", () => ({ SUPABASE_URL: "https://db.example/", SUPABASE_PUBLISHABLE_KEY: "key" }));
vi.mock("@union/shared", async (original) => ({ ...(await original<object>()), createUnionClient: () => ({ auth: { getUser } }) }));

import { GET as metadata } from "@/app/.well-known/oauth-protected-resource/[[...path]]/route";
import { seal } from "@/lib/assistant/oauth";
import { DELETE, GET, POST } from "./route";

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const RAW = token({ sub: "u", client_id: "c" });
const ASSISTANT = seal("access", RAW);
const post = (auth?: string, body: object = { jsonrpc: "2.0", id: 1, method: "tools/list" }) =>
  POST(new Request("https://union.example/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(auth ? { authorization: auth } : {}) },
    body: JSON.stringify(body),
  }));

beforeEach(() => getUser.mockReset().mockResolvedValue({ data: { user: { id: "u" } }, error: null }));

describe("/api/mcp", () => {
  it("tells an assistant with no token where to ask, at an address that answers", async () => {
    const response = await post();
    expect(response.status).toBe(401);
    const url = /resource_metadata="([^"]+)"/.exec(response.headers.get("www-authenticate")!)![1];
    expect(url).toBe("https://union.example/.well-known/oauth-protected-resource/api/mcp");
    expect(await metadata(new Request(url)).json()).toMatchObject({ resource: "https://union.example/api/mcp", authorization_servers: ["https://union.example"] });
  });

  it("refuses what Union did not seal, someone's own session and what is not a token, without asking Supabase", async () => {
    for (const bad of [RAW, seal("refresh", RAW), seal("access", token({ sub: "u" })), seal("access", token({ client_id: "" })), seal("access", "x"), "nonsense"]) {
      const response = await post(`Bearer ${bad}`);
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain("invalid_token");
    }
    expect(getUser).not.toHaveBeenCalled();
  });

  it("refuses a token Supabase no longer takes, but not because Supabase is down", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 403 } });
    expect((await post(`Bearer ${ASSISTANT}`)).status).toBe(401);
    for (const status of [429, 500, 0]) {
      getUser.mockResolvedValue({ data: { user: null }, error: { status } });
      expect((await post(`Bearer ${ASSISTANT}`)).status).toBe(503);
    }
  });

  it("answers an allowed assistant", async () => {
    const response = await post(`Bearer ${ASSISTANT}`);
    expect(response.status).toBe(200);
    expect((await response.json()).result.tools.length).toBe(15);
  });

  it("has no stream and no session", () => {
    expect(GET().status).toBe(405);
    expect(DELETE().headers.get("allow")).toBe("POST");
  });
});
