"use client";

import { GUEST_PAPERS, type GuestPaper } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";

/**
 * The papers on trial, switched from the organiser's preview band: the page
 * changes at once (no reload, the envelope is not played again), and the
 * address keeps `?paper=` so a reload or a shared link shows the same one.
 * Nothing is saved: guests keep the fine grain until one paper is chosen.
 */
export function PaperSwitch({ paper, onPaper }: { paper: GuestPaper; onPaper: (paper: GuestPaper) => void }) {
  const t = useLocale().t.guests.modules;
  const pick = (next: GuestPaper) => {
    if (next === paper) return;
    onPaper(next);
    const url = new URL(window.location.href);
    url.searchParams.set("paper", next);
    window.history.replaceState(window.history.state, "", url);
  };
  return (
    <p className="wp-paper" role="group" aria-label={t.paperLabel}>
      <span aria-hidden="true">{t.paperLabel}</span>
      {GUEST_PAPERS.map((key) => (
        <button key={key} type="button" aria-pressed={paper === key} onClick={() => pick(key)}>
          {t.papers[key].label}
        </button>
      ))}
    </p>
  );
}
