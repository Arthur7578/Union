import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { assistantAccess, challenge } from "@/lib/assistant/access";
import { assistantServer } from "@/lib/assistant/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * An organiser's own assistant (Claude, ChatGPT, Mistral…) reads and changes
 * their wedding here, over the Model Context Protocol. Each request stands
 * alone: its token says who is asking, nothing is kept between two.
 * See docs/assistants.md.
 */
export async function POST(request: Request) {
  const access = await assistantAccess(request);
  if (!access.ok) {
    if (access.reason === "unavailable") return Response.json({ error: "temporarily_unavailable" }, { status: 503, headers: { "Retry-After": "5" } });
    return Response.json(
      { error: access.reason === "missing" ? "unauthorized" : "invalid_token" },
      { status: 401, headers: { "WWW-Authenticate": challenge(new URL(request.url).origin, access.reason === "invalid") } },
    );
  }
  const server = assistantServer({ supabase: access.supabase, today: new Date().toISOString().slice(0, 10), origin: new URL(request.url).origin });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(request);
}

/** No stream to listen to and no session to close. */
const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export { notAllowed as GET, notAllowed as DELETE };
