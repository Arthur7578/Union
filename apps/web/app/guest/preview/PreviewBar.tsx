"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { GuestPaper } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";
import { previewExit } from "@/lib/previewExit";
import { PaperSwitch } from "./PaperSwitch";
import "./PreviewBar.css";

/**
 * The one way out of the previews, the same whatever the look and the
 * moment: over the envelope, the page, an open form, while loading and on an
 * error. It belongs to the organiser, not to the wedding, so it wears Union's
 * colours, and it is the only place where the organiser is told anything: the
 * page under it is a guest's. PreviewBar.css moves that page down under it.
 */
export function PreviewBar({
  sample,
  note,
  paper,
}: {
  /** A fictional couple's page, not theirs. */
  sample: boolean;
  /** Why guests can't reply now, with the form's address. */
  note: { text: string; href: string } | null;
  /** The papers on trial, when the couple is comparing them. */
  paper: { value: GuestPaper; onChange: (paper: GuestPaper) => void } | null;
}) {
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
      <div className="pv-row">
        <p>
          <b>{sample ? t.previewSample : t.previewBar}</b>{" "}
          <span>{sample ? t.previewSampleNote : (note?.text ?? t.previewNothingSaved)}</span>
        </p>
        {note ? (
          <Link href={note.href} aria-label={t.replyEditDates}>
            {t.previewDates}
          </Link>
        ) : null}
        <button type="button" onClick={close} aria-label={t.previewClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
          {t.previewCloseShort}
        </button>
      </div>
      {paper ? <PaperSwitch paper={paper.value} onPaper={paper.onChange} /> : null}
    </div>
  );
}
