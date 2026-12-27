"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/client";
import { previewExit } from "@/lib/previewExit";
import "./PreviewBar.css";

/**
 * The one way out of "see as a guest", the same whatever the look and the
 * moment: over the envelope, the page, an open form, while loading and on an
 * error. It belongs to the organiser, not to the wedding, so it wears Union's
 * colours. PreviewBar.css moves the guest page down under it.
 */
export function PreviewBar() {
  const router = useRouter();
  const t = useLocale().t.guests.modules;
  // Back rather than a new visit: the settings come back where they were
  // scrolled, and their own Back button doesn't reopen the preview.
  const close = () => {
    if (window.history.length > 1) router.back();
    else router.replace(previewExit(window.location.search));
  };
  return (
    <div className="pv-bar" role="region" aria-label={t.previewBar}>
      <p>
        <b>{t.previewBar}</b> <span>{t.previewNothingSaved}</span>
      </p>
      <button type="button" onClick={close} aria-label={t.previewClose}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
        {t.previewCloseShort}
      </button>
    </div>
  );
}
