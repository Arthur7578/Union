import { NextResponse } from "next/server";
import { resourceMetadata } from "@/lib/assistant/access";

export const dynamic = "force-dynamic";

/** Read by an assistant before it asks an organiser to sign in. */
export function GET(request: Request) {
  return NextResponse.json(resourceMetadata(new URL(request.url).origin), {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
