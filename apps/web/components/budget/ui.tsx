"use client";

import React, { useEffect, useState } from "react";
import { groupLines, HOME_GROUP, resolveText, type Budget, type BudgetMoment, type BudgetOffer, type BudgetStage, type LineGrouping, type Service } from "@union/shared";
import { price } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/client";
import type { useBudget } from "@/lib/useBudget";

type BudgetHook = ReturnType<typeof useBudget>;

/** Where a line stands, in the four-state colours (DESIGN.md, "Reply status"). */
export const STAGE_CLASS: Record<BudgetStage, string> = {
  unpriced: "is-pending",
  open: "is-pending",
  chosen: "is-maybe",
  home: "is-home",
  signed: "is-attending",
};

export function StageStatus({ stage }: { stage: BudgetStage }) {
  const t = useT().budget;
  return (
    <span className={`ds-status ds-step ${STAGE_CLASS[stage]}`}>
      <span className="ds-dot" aria-hidden />
      {t.stage[stage]}
    </span>
  );
}

/** Who an offer is from: the vendor, or the couple themselves. */
export function useWho(): (offer: BudgetOffer) => string {
  const t = useT().budget;
  return ({ supplier, quote }) => supplier?.name ?? (quote.made_by ? t.homeMadeBy(quote.made_by) : t.homeMade);
}

/** A moment's title and place, in the language of the page when written in it. */
export function useMomentText(): (moment: BudgetMoment) => { title: string; place: string } {
  const { locale } = useLocale();
  return ({ title, place }) => ({ title: resolveText(title, locale) ?? "", place: resolveText(place, locale) ?? "" });
}

/** What a group of lines is called; null when it needs no title. */
export function useGroupName(budget: Budget, by: LineGrouping): (key: string | null) => string | null {
  const t = useT().budget;
  const textOf = useMomentText();
  const alone = groupLines(budget, by).length <= 1;
  return (key) => {
    if (key === null) return by === "supplier" ? t.notChosen : by === "moment" ? t.noMoment : alone ? null : t.noCategory;
    if (by === "moment") return textOf(budget.moments.find((m) => m.id === key)!).title;
    if (by === "supplier" && key === HOME_GROUP) return t.stage.home;
    if (by === "service") return t.services[key as Service];
    if (by === "stage") return t.stage[key as BudgetStage];
    return by === "supplier" ? (budget.suppliers.find((s) => s.id === key)?.name ?? "") : key;
  };
}

/** A range is an estimate, in whole euros; a single amount is exact. */
export function useMoney() {
  const { t, locale } = useLocale();
  const euros = (cents: number) => price(Math.round(cents / 100) * 100, locale);
  const range = (low: number, high: number) => (low === high ? price(low, locale) : t.budget.range(euros(low), euros(high)));
  return { euros, range };
}

/** What went wrong with the last changes, above the content it is about. */
export function BudgetAlerts({ budget }: { budget: BudgetHook }) {
  const t = useT().budget;
  const [seen, setSeen] = useState(budget.refused);
  return (
    <>
      {budget.saveFailed && (
        <div className="ds-note" role="alert">
          <div>
            <b>{t.saveFailed.strong}</b> {t.saveFailed.rest}
          </div>
          <button type="button" className="ds-link" onClick={() => void budget.retry?.()}>{t.retry}</button>
        </div>
      )}
      {budget.refused > seen && (
        <div className="ds-note" role="alert">
          <div>{t.refused}</div>
          <button type="button" className="ds-link" onClick={() => setSeen(budget.refused)}>{t.close}</button>
        </div>
      )}
      {budget.loadFailed && (
        <div className="ds-note" role="alert">
          <div>{t.loadFailed}</div>
          <button type="button" className="ds-link" onClick={() => void budget.reload?.()}>{t.retry}</button>
        </div>
      )}
    </>
  );
}

export function BudgetLoading() {
  const t = useT().budget;
  return (
    <ul role="list" className="ds-group" aria-busy="true" aria-label={t.loading} style={{ marginTop: 24 }}>
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="ds-row is-static">
          <span className="ds-skeleton" style={{ height: 14, width: `${60 - i * 8}%` }} />
        </li>
      ))}
    </ul>
  );
}

export type Toast = { text: string; undo?: () => void; id: number };

/** One message at a time, gone after a few seconds. */
export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const say = (text: string, undo?: () => void) => setToast({ text, undo, id: Date.now() });
  return { toast, say, hush: () => setToast(null) };
}

export function ToastArea({ toast, hush }: { toast: Toast | null; hush: () => void }) {
  const t = useT().budget;
  return (
    <div className="ds-toast-area" role="status">
      {toast && (
        <div className="ds-toast" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                hush();
              }}
            >
              {t.undo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
