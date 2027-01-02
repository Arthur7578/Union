"use client";

import { useEffect, useState } from "react";
import type { GuestPageTemplate } from "@union/shared";
import { fetchGuestPageLook } from "@/lib/guestPageData";

/** The look guests see the page in; null while it loads, or if it can't be read. */
export function useGuestPageLook(weddingId: string): GuestPageTemplate | null {
  const [look, setLook] = useState<GuestPageTemplate | null>(null);
  useEffect(() => {
    let live = true;
    fetchGuestPageLook(weddingId)
      .then((found) => live && setLook(found))
      .catch((e) => console.error("Failed to load the page's look:", e));
    return () => {
      live = false;
    };
  }, [weddingId]);
  return look;
}
