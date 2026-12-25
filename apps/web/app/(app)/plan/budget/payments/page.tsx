"use client";

import React from "react";
import { paymentsByPayer, paymentSchedule, paymentTotals } from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { PaidLines, usePaymentRows } from "@/components/budget/payments";
import { BudgetAlerts, BudgetLoading, ToastArea, useToast } from "@/components/budget/ui";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** Budget › Payments: what is paid, what is left, what comes next, who pays. */
export default function PaymentsPage() {
  const { wedding } = useWedding();
  const { t: all, locale } = useLocale();
  const t = all.payments;
  const hook = useBudget(wedding?.id);
  const { toast, say, hush } = useToast();
  const rows = usePaymentRows(hook, say);
  if (!wedding) return null;
  const { budget } = hook;
  const payments = budget?.payments ?? [];
  const { dated, undated, paid } = paymentSchedule(payments);
  const payers = paymentsByPayer(payments);
  const committed = budget ? paymentTotals(budget).committedCents : 0;

  const section = (title: string, list: typeof payments) => list.length > 0 && (
    <section aria-label={title} style={{ marginTop: 22 }}>
      <h2 className="ds-h2" style={{ margin: "0 2px 8px" }}>{title}</h2>
      {rows.list(list, title)}
    </section>
  );

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={budgetSections(all)} />
        <header className="ds-header" style={{ alignItems: "center" }}>
          <h1 className="ds-h1">{t.title}</h1>
          {payments.length > 0 && <button type="button" className="ds-btn is-ghost is-small" onClick={rows.add}>{t.add}</button>}
        </header>
        <p className="ds-sub">{t.lead}</p>
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : (
          <>
            {(committed > 0 || payments.length > 0) && (
              <section aria-label={t.committed} className="ds-card">
                {committed > 0 ? (
                  <>
                    <span className="ds-row-sub" style={{ fontWeight: 500, fontSize: 14.5 }}>{t.committed}</span>
                    <p className="ds-figure ds-num is-range" style={{ marginBottom: 12 }}>{price(committed, locale)}</p>
                  </>
                ) : (
                  <p className="ds-quiet" style={{ margin: 0 }}>{t.noneCommitted}</p>
                )}
                <PaidLines budget={budget} />
              </section>
            )}
            {payments.length ? (
              <>
                {section(t.toPay, dated)}
                {section(t.noDate, undated)}
                {!dated.length && !undated.length && <p className="ds-quiet" style={{ margin: "22px 2px 0" }}>{t.nothingToPay}</p>}
                {section(t.paidList, paid)}
                {payers.some((p) => p.payer !== null) && (
                  <section aria-label={t.byPayer} style={{ marginTop: 26 }}>
                    <h2 className="ds-h2" style={{ margin: "0 2px 8px" }}>{t.byPayer}</h2>
                    <dl className="ds-group" style={{ margin: 0 }}>
                      {payers.map(({ payer, paidCents, toComeCents }) => (
                        <div key={payer ?? ""} className="ds-row is-static" style={{ justifyContent: "space-between", borderTop: payer === payers[0].payer ? undefined : "1px solid var(--ds-line)" }}>
                          <dt className="ds-row-title" style={{ minWidth: 0, overflowWrap: "anywhere", whiteSpace: "normal" }}>{payer ?? t.payerNone}</dt>
                          <dd className="ds-amount ds-num" style={{ margin: 0 }}>
                            {paidCents > 0 && <span className="ds-row-sub">{t.payerPaid(price(paidCents, locale))}</span>}
                            {toComeCents > 0 && <span className="ds-row-title">{t.payerToCome(price(toComeCents, locale))}</span>}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}
              </>
            ) : (
              <section className="ds-card" style={{ marginTop: 18 }}>
                <p className="ds-quiet" style={{ margin: "0 0 14px" }}>{t.empty}</p>
                <button type="button" className="ds-btn" onClick={rows.add}>{t.add}</button>
              </section>
            )}
          </>
        )}
      </div>
      {rows.sheet}
      <ToastArea toast={toast} hush={hush} />
    </main>
  );
}
