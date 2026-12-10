import { describe, expect, it, vi } from "vitest";
import { EMPTY_GUEST_PAGE, type GuestPageContent } from "@union/shared";
import { GUEST_PHOTO_BUCKET, signGuestPhotos, type PhotoSigner } from "./guestPhotos";

const W = "20000000-0000-0000-0000-000000000080";
const COVER = `${W}/50000000-0000-0000-0000-000000000001.jpg`;
const VENUE = `${W}/50000000-0000-0000-0000-000000000002.webp`;

const content = (cover: string | null, venue: string | null): GuestPageContent => ({
  ...EMPTY_GUEST_PAGE,
  page: {
    welcome: null, travel_train: null, travel_plane: null, travel_car: null, shuttle: null,
    dress_code: null, dress_text: null, dress_note: null, palette: [],
    cover_photo: cover, venue_photo: venue,
  },
});

function signer(result: Awaited<ReturnType<ReturnType<PhotoSigner["storage"]["from"]>["createSignedUrls"]>>) {
  const createSignedUrls = vi.fn().mockResolvedValue(result);
  const from = vi.fn(() => ({ createSignedUrls }));
  return { s: { storage: { from } } as PhotoSigner, from, createSignedUrls };
}

describe("signGuestPhotos", () => {
  it("signs both photos from the private bucket", async () => {
    const { s, from, createSignedUrls } = signer({
      data: [
        { path: COVER, signedUrl: "https://x/cover?sig" },
        { path: VENUE, signedUrl: "https://x/venue?sig" },
      ],
      error: null,
    });
    expect(await signGuestPhotos(s, content(COVER, VENUE))).toEqual({ cover: "https://x/cover?sig", venue: "https://x/venue?sig" });
    expect(from).toHaveBeenCalledWith(GUEST_PHOTO_BUCKET);
    expect(createSignedUrls.mock.calls[0][0]).toEqual([COVER, VENUE]);
  });

  it("leaves out a photo that failed to sign", async () => {
    const { s } = signer({ data: [{ path: COVER, signedUrl: null, error: "Object not found" }], error: null });
    expect(await signGuestPhotos(s, content(COVER, null))).toEqual({ cover: null, venue: null });
  });

  it("asks nothing without photos, and shows none without a signer or on error", async () => {
    const { s, createSignedUrls } = signer({ data: [], error: null });
    expect(await signGuestPhotos(s, content(null, null))).toEqual({ cover: null, venue: null });
    expect(createSignedUrls).not.toHaveBeenCalled();
    expect(await signGuestPhotos(null, content(COVER, null))).toEqual({ cover: null, venue: null });
    const failing = signer({ data: null, error: new Error("boom") });
    expect(await signGuestPhotos(failing.s, content(COVER, null))).toEqual({ cover: null, venue: null });
    const throwing = { storage: { from: () => ({ createSignedUrls: () => Promise.reject(new Error("net")) }) } } as unknown as PhotoSigner;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await signGuestPhotos(throwing, content(COVER, null))).toEqual({ cover: null, venue: null });
  });
});
