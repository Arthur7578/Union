import type { GuestPageContent, GuestPagePhotos } from "@union/shared";

/** The private bucket the couple's guest page photos live in
 *  (migration 20261210120000_guest_page_template). */
export const GUEST_PHOTO_BUCKET = "guest-page-photos";

/** How long a guest's photo links last: long enough for one visit. */
export const GUEST_PHOTO_TTL_SECONDS = 60 * 60 * 6;

/** What signing needs of a Supabase client: its storage API, nothing else. */
export type PhotoSigner = {
  storage: {
    from(bucket: string): {
      createSignedUrls(
        paths: string[],
        expiresIn: number,
      ): Promise<{ data: { path: string | null; signedUrl: string | null; error?: string | null }[] | null; error: unknown }>;
    };
  };
};

const NO_PHOTOS: GuestPagePhotos = { cover: null, venue: null };

/**
 * Signs the couple's photo paths into short-lived URLs. The paths come from
 * get_guest_page, which has already checked the invitation link; the bucket
 * is private, so the signer is either the server's secret-key client (a
 * guest's link) or the organiser's own session (the "see as a guest"
 * preview, allowed by the bucket's team policies). Any failure leaves the
 * photo out: the design then shows its own artwork, never a broken image.
 */
export async function signGuestPhotos(signer: PhotoSigner | null, content: GuestPageContent): Promise<GuestPagePhotos> {
  const cover = content.page?.cover_photo ?? null;
  const venue = content.page?.venue_photo ?? null;
  const paths = [cover, venue].filter((p): p is string => Boolean(p));
  if (!signer || paths.length === 0) return NO_PHOTOS;
  try {
    const { data, error } = await signer.storage.from(GUEST_PHOTO_BUCKET).createSignedUrls(paths, GUEST_PHOTO_TTL_SECONDS);
    if (error || !data) return NO_PHOTOS;
    const url = (path: string | null) =>
      (path && data.find((d) => d.path === path && !d.error)?.signedUrl) || null;
    return { cover: url(cover), venue: url(venue) };
  } catch (e) {
    console.error("Failed to sign the guest page photos:", e);
    return NO_PHOTOS;
  }
}
