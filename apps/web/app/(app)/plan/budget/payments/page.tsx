"use client";

import React from "react";
import Link from "next/link";
import { offersToPay, offerTitle, paymentsByPayer, paymentSchedule, paymentTotals } from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { OfferPaid, PaidLines, usePaymentRows } from "@/components/budget/payments";
import { ChevronRight } from "@/components/icons";
import { BudgetAlerts, BudgetLoading, StageStatus, ToastArea, useToast } from "@/components/budget/ui";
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

  const offers = budget ? offersToPay(budget) : [];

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
          {payments.length > 0 && <button type="button" className="ds-btn is-ghost is-small" onClick={() => rows.add()}>{t.add}</button>}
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
            {offers.length > 0 && (
              <section aria-label={t.byOffer} style={{ marginTop: 22 }}>
                <h2 className="ds-h2" style={{ margin: "0 2px 8px" }}>{t.byOffer}</h2>
                <ul role="list" className="ds-group">
                  {offers.map((status) => {
                    const { quote, supplier, cents } = status.offer;
                    const total = status.totalCents === null ? all.budget.toAsk : (status.deliveryCents ? t.offerWithDelivery : t.offerPrice)(price(status.totalCents, locale));
                    return (
                      <li key={quote.id}>
                        <Link href={`/vendors/${supplier!.id}`} className="ds-row">
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{offerTitle(quote, budget)}</span>
                            <span className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{[supplier!.name, total].join(" · ")}</span>
                            <OfferPaid status={status} />
                            <StageStatus stage={quote.signed_at ? "signed" : quote.chosen_at ? "chosen" : cents === null ? "unpriced" : "open"} />
                          </span>
                          <span className="ds-chev"><ChevronRight size={18} /></span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {offers.some((o) => o.deliveryCents === null && o.offer.supplier!.delivery_fee) && <p className="ds-hint">{t.offerDelivery}</p>}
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
                <button type="button" className="ds-btn" onClick={() => rows.add()}>{t.add}</button>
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
