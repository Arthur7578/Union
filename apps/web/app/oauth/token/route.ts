import { token } from "@/lib/assistant/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** An assistant gets and renews its tokens here (docs/assistants.md). */
export { token as POST };
