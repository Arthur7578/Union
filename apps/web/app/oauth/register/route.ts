import { register } from "@/lib/assistant/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** An assistant registers here by itself (docs/assistants.md). */
export { register as POST };
