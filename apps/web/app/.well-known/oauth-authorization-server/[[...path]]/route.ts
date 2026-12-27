import { NextResponse } from "next/server";
import { authorizationServer } from "@/lib/assistant/oauth";

export const dynamic = "force-dynamic";

/** Read by an assistant to learn where to register and ask for access. */
export function GET(request: Request) {
  return NextResponse.json(authorizationServer(new URL(request.url).origin), { headers: { "Access-Control-Allow-Origin": "*" } });
}
