import { parseGuestPage } from "@union/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signGuestPhotos, type PhotoSigner } from "@/lib/guestPhotos";
import type { WeddingPageData } from "@/app/guest/[token]/weddingPage";

type Announced = Pick<
  NonNullable<WeddingPageData["rsvp_form"]>,
  "title" | "subtitle" | "label_attending" | "label_maybe" | "label_declined" | "answer_order" | "published" | "opens_at" | "closes_at"
>;

/**
 * The wedding page behind a group link, as a guest who has not replied reads
 * it: nothing about any guest comes with it, and the reply's questions wait
 * for the guest's own link. Null when it can't be had: an unknown code, or a
 * server that does not know the function yet.
 */
export async function loadGroupPage(
  supabase: SupabaseClient,
  code: string,
  photoSigner: PhotoSigner | null,
): Promise<WeddingPageData | null> {
  const { data, error } = await supabase.rpc("get_wedding_page_by_join_code", { p_join_code: code });
  if (error) console.error("Failed to load the group link's wedding page:", error);
  if (error || !data) return null;
  const raw = data as unknown as { wedding: WeddingPageData["wedding"]; guest_page: unknown; rsvp_form: Announced | null };
  const guestPage = parseGuestPage(raw.guest_page);
  guestPage.photos = await signGuestPhotos(photoSigner, guestPage);
  return {
    wedding: raw.wedding,
    guest_page: guestPage,
    rsvp_form: raw.rsvp_form
      ? { ...raw.rsvp_form, id: "", questions: [], answers: null, companion_answers: null }
      : null,
  };
}
