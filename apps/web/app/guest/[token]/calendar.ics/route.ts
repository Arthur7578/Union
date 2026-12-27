import { weddingToIcs } from "@union/shared";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase";
import { weddingEvent } from "@/lib/weddingEvent";
import { demoInvitation } from "../demoInvitation";
import { loadInvitation } from "../loadInvitation";

export const dynamic = "force-dynamic";

/**
 * The wedding as a calendar file, one event, behind the guest's own link: a
 * plain address the phone opens itself (iOS offers "Add to Calendar", Android
 * hands it to the calendar app), where a file made in the page is often
 * blocked by the browsers inside messaging apps (#117). Says nothing the
 * guest's page doesn't.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const asked = new URL(request.url).searchParams.get("lang");
  const locale: Locale = LOCALES.find((l) => l === asked) ?? DEFAULT_LOCALE;
  let invitation;
  try {
    invitation = token === "demo" ? demoInvitation() : (await loadInvitation(getSupabase(), token, null))?.invitation;
  } catch (error) {
    console.error("Failed to load the invitation for its calendar file:", error);
    return new Response("Unavailable", { status: 503 });
  }
  const event = invitation ? weddingEvent(invitation, locale) : null;
  if (!event) return new Response("Not found", { status: 404 });
  return new Response(weddingToIcs(event, new Date()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="wedding.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
