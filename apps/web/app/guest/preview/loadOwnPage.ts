import { guestPageTemplate, type Form, type GuestPageTemplate, type StoredText, type Wedding } from "@union/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadGroupPage } from "@/app/join/[code]/loadGroupPage";
import type { PhotoSigner } from "@/lib/guestPhotos";
import { firstVisit } from "../[token]/previewInvitation";
import type { DBInvitation } from "../[token]/page";

/**
 * The couple's own page for their preview. The page itself is read through
 * the wedding's group link, so it is what the server discloses to a guest who
 * has not replied (address tier, no organisers' moment), and it needs no guest
 * on the list. The reply's questions and the couple's forms, which that link
 * does not give, are read with the organiser's own rights. Only reads.
 */
export async function loadOwnPage(
  supabase: SupabaseClient,
  wedding: Wedding,
  tried: GuestPageTemplate | null,
  guestName: string,
): Promise<DBInvitation | null> {
  const [page, forms, texts] = await Promise.all([
    loadGroupPage(supabase, wedding.join_code, supabase as unknown as PhotoSigner),
    supabase
      .from("forms")
      .select("*")
      .eq("wedding_id", wedding.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    // The server gives the shuttle by the look on file, not the one tried.
    supabase.from("guest_pages").select("shuttle").eq("wedding_id", wedding.id).maybeSingle(),
  ]);
  if (forms.error) throw forms.error;
  if (texts.error) throw texts.error;
  if (!page) return null;
  return firstVisit({
    page,
    forms: (forms.data ?? []) as Form[],
    wedding,
    look: tried ?? guestPageTemplate(page.guest_page),
    shuttle: (texts.data?.shuttle ?? null) as StoredText,
    guestName,
  });
}
