"use client";

import React from "react";
import { PROGRESS, type BudgetOffer, type Progress } from "@union/shared";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";

/** A line the couple makes themselves: covered, with how far it is in place of
 *  a signature. */
export function HomeSummary({ offer: { quote, cents }, onProgress }: { offer: BudgetOffer; onProgress: (progress: Progress) => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  return (
    <section className="ds-deal is-home" aria-labelledby="home-title">
      <h2 id="home-title" className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>{quote.made_by ? t.homeMadeBy(quote.made_by) : t.homeTitle}</h2>
      <p className="ds-num" style={{ margin: "4px 0 12px", fontSize: 14.5, lineHeight: 1.45 }}>{cents ? t.homeCovered(price(cents, locale)) : t.homeFree}</p>
      <div className="ds-segments" role="group" aria-label={t.progressLabel} style={{ margin: 0 }}>
        {PROGRESS.map((p) => (
          <button key={p} type="button" aria-pressed={quote.progress === p} onClick={() => onProgress(p)}>{t.progress[p]}</button>
        ))}
      </div>
    </section>
  );
}
