import { authorize } from "@/lib/assistant/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** An assistant sends the organiser here first (docs/assistants.md). */
export { authorize as GET };
