"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lineOffers, lineStage, nextOpenLine, supplierDeals, type Budget, type BudgetLine, type BudgetOffer, type BudgetQuote } from "@union/shared";
import { Stepper } from "@/components/Stepper";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { budgetActions, QuoteDraft } from "@/lib/useBudget";
import { LineForm, QuoteForm } from "./forms";
import { categoriesOf } from "./lines";
import { DealSummary } from "./deals";
import { StageStatus, ToastArea, useToast } from "./ui";

/** One line: how many, the quotes side by side, the choice, the signature. */
export function LineDetail({ budget, line, actions }: { budget: Budget; line: BudgetLine; actions: ReturnType<typeof budgetActions> }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const router = useRouter();
  const { toast, say, hush } = useToast();
  const [sheet, setSheet] = useState<"line" | "quote" | BudgetQuote | null>(null);
  const offers = lineOffers(budget, line);
  const stage = lineStage(line, offers);
  const deals = supplierDeals(budget);
  const chosen = offers.find((o) => o.quote.id === line.chosen_quote_id);
  const deal = chosen && deals.find((d) => d.supplier.id === chosen.supplier.id);
  const next = nextOpenLine(budget, line.id);
  const editing = typeof sheet === "object" ? sheet : null;

  const choose = (offer: BudgetOffer | null) => {
    const before = line.chosen_quote_id;
    actions.choose(line.id, offer?.quote.id ?? null);
    if (offer) say(t.chosenToast(offer.supplier.name), () => actions.choose(line.id, before));
    else hush();
  };

  const saveQuote = (draft: QuoteDraft) => {
    // A choice needs a price: without one there would be nothing to sign.
    if (editing && editing.id === line.chosen_quote_id && draft.unit_price === null) actions.choose(line.id, null);
    actions.saveQuote(line.id, draft, editing ?? undefined);
    setSheet(null);
  };

  /** What this supplier's delivery adds to the couple's budget. */
  const delivery = (offer: BudgetOffer) => {
    const fee = offer.supplier.delivery_fee;
    if (fee === null) return t.deliveryAsk;
    if (fee === 0) return t.deliveryIncluded;
    const others = deals.find((d) => d.supplier.id === offer.supplier.id)?.lines.some((l) => l.line.id !== line.id);
    return others ? t.deliveryCounted : t.deliveryOnce(price(Math.round(fee * 100), locale));
  };

  return (
    <>
      <header className="ds-header" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1" style={{ overflowWrap: "anywhere" }}>{line.name}</h1>
          {line.category && <span className="ds-row-sub">{line.category}</span>}
          <div style={{ marginTop: 4 }}><StageStatus stage={stage} /></div>
        </div>
        <button type="button" className="ds-btn is-ghost is-small" onClick={() => setSheet("line")}>{t.edit}</button>
      </header>

      <div className="ds-group">
        <div className="ds-row is-static" style={{ justifyContent: "space-between" }}>
          <span className="ds-row-title">{t.quantity}</span>
          {line.signed_at ? (
            <span className="ds-row-title ds-num">{line.quantity}</span>
          ) : (
            <Stepper label={t.quantity} value={line.quantity} min={1} max={9999} onChange={(quantity) => actions.editLine(line.id, { quantity })} />
          )}
        </div>
      </div>
      {line.signed_at && <p className="ds-hint">{t.signedHolds}</p>}

      {deal && (
        <DealSummary
          deal={deal}
          signed={!!line.signed_at}
          onSign={() => {
            const ids = deal.unsigned.map((l) => l.id);
            actions.sign(deal);
            say(t.signedToast(deal.supplier.name), () => actions.unsign(ids));
          }}
          onUnsign={() => {
            actions.unsign(deal.lines.filter((l) => l.line.signed_at).map((l) => l.line.id));
            say(t.unsignedToast(deal.supplier.name));
          }}
        />
      )}

      <section aria-labelledby="line-offers" style={{ marginTop: 26 }}>
        <div className="ds-offer-line is-actions" style={{ margin: "0 2px 8px" }}>
          <h2 id="line-offers" className="ds-h2" style={{ margin: 0 }}>{offers.length ? t.offers(offers.length) : t.noOffers}</h2>
          {offers.length > 0 && <button type="button" className="ds-link" onClick={() => setSheet("quote")}>{t.addQuote}</button>}
        </div>
        {offers.length === 0 ? (
          <div className="ds-card">
            <p className="ds-quiet" style={{ marginTop: 0 }}>{t.noQuotes}</p>
            <button type="button" className="ds-btn" onClick={() => setSheet("quote")}>{t.addQuote}</button>
          </div>
        ) : (
          <>
            <ul role="list" className="ds-group">
              {offers.map((offer) => {
                const { quote, supplier, cents } = offer;
                const picked = quote.id === line.chosen_quote_id;
                const unit = quote.unit_price === null ? null : price(Math.round(quote.unit_price * 100), locale);
                return (
                  <li key={quote.id} className={`ds-offer${picked ? (line.signed_at ? " is-attending" : " is-maybe") : ""}`}>
                    <div className="ds-offer-line">
                      <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>{supplier.name}</h3>
                      <span className="ds-row-title ds-num">{cents === null ? t.noPrice : price(cents, locale)}</span>
                    </div>
                    {unit && (quote.is_flat || line.quantity > 1) && (
                      <span className="ds-row-sub ds-num">{quote.is_flat ? t.flat : t.times(line.quantity, unit)}</span>
                    )}
                    {cents !== null && <span className="ds-row-sub ds-num">{delivery(offer)}</span>}
                    {quote.to_confirm && <span className="ds-warn" style={{ display: "block", margin: "1px 0 0", fontSize: 13 }}>{t.toConfirm}</span>}
                    {quote.note && <span className="ds-row-sub" style={{ overflowWrap: "anywhere" }}>{quote.note}</span>}
                    {!(picked && line.signed_at) && (
                      <div className="ds-offer-line is-actions">
                        <button type="button" className="ds-link" style={{ flex: "none" }} onClick={() => setSheet(quote)} aria-label={t.editQuoteOf(supplier.name)}>{t.edit}</button>
                        {picked ? (
                          <button type="button" className="ds-btn is-ghost is-small" onClick={() => choose(null)}>{t.unchoose}</button>
                        ) : (
                          !line.signed_at && cents !== null && (
                            <button type="button" className="ds-btn is-ghost is-small" onClick={() => choose(offer)} aria-label={t.chooseWho(supplier.name)}>{t.choose}</button>
                          )
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {offers.length > 1 && <p className="ds-hint">{t.sortedNote}</p>}
          </>
        )}
      </section>

      {next && chosen && (
        <p style={{ margin: "22px 2px 0" }}>
          <Link href={`/plan/budget/${next.id}`} className="ds-link">{t.next(next.name)}</Link>
        </p>
      )}

      {sheet === "line" && (
        <LineForm
          line={line}
          quotes={offers.length}
          categories={categoriesOf(budget)}
          onClose={() => setSheet(null)}
          onSave={(draft) => {
            // Only what changed: a signed line refuses its quantity, even the same one from an older page.
            const patch = Object.fromEntries(Object.entries(draft).filter(([k, v]) => line[k as keyof typeof draft] !== v));
            if (Object.keys(patch).length) actions.editLine(line.id, patch);
            setSheet(null);
          }}
          onRemove={() => {
            actions.removeLine(line.id);
            router.replace("/plan/budget");
          }}
        />
      )}
      {(sheet === "quote" || editing) && (
        <QuoteForm
          quote={editing ?? undefined}
          suppliers={budget.suppliers}
          taken={offers.filter((o) => o.quote.id !== editing?.id).map((o) => o.supplier.id)}
          onClose={() => setSheet(null)}
          onSave={saveQuote}
          onRemove={
            editing
              ? () => {
                  actions.removeQuote(editing.id);
                  setSheet(null);
                }
              : undefined
          }
        />
      )}
      <ToastArea toast={toast} hush={hush} />
    </>
  );
}
