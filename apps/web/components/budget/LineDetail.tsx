"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  isPackage, isPaid, lineOffers, lineOwner, lineStage, lineSupply, nextOpenLine, offerPayments, overPlanned, paymentSchedule, rivalChoices, serviceOf, sortedMoments, supplierDeals, type Budget, type BudgetLine, type BudgetOffer, type BudgetQuote,
} from "@union/shared";
import { Stepper } from "@/components/Stepper";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { budgetActions, QuoteDraft } from "@/lib/useBudget";
import { LineForm, QuoteForm } from "./forms";
import { DealSummary, OfferDetails } from "./deals";
import { HomeSummary } from "./home";
import { OfferPaid, usePaymentRows } from "./payments";
import { SupplyStatusCard } from "./supply";
import { StageStatus, ToastArea, useMomentText, useToast, useWho } from "./ui";

/** One line: how many, the quotes side by side, the choice, the signature. */
export function LineDetail({ budget, line, actions }: { budget: Budget; line: BudgetLine; actions: ReturnType<typeof budgetActions> }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const router = useRouter();
  const { toast, say, hush } = useToast();
  const [sheet, setSheet] = useState<"line" | "quote" | "home" | BudgetQuote | null>(null);
  const offers = lineOffers(budget, line);
  const stage = lineStage(offers);
  const deals = supplierDeals(budget);
  const chosen = offers.find((o) => o.quote.chosen_at);
  const signed = stage === "signed";
  const supply = lineSupply(budget, line);
  const owner = lineOwner(line, chosen);
  const service = serviceOf(line.service);
  // One piece is the usual case: no counter for it, unless it was just turned down to one.
  const [counted, setCounted] = useState(line.quantity > 1);
  const deal = chosen && deals.find((d) => d.supplier.id === chosen.supplier?.id);
  const whoOf = useWho();
  const textOf = useMomentText();
  const moments = sortedMoments(budget).filter((m) => line.moment_ids.includes(m.id)).map((m) => {
    const { title, place } = textOf(m);
    return place ? `${title} (${place})` : title;
  });
  const next = nextOpenLine(budget, line.id);
  const rows = usePaymentRows({ budget, actions }, say);
  const paying = paymentSchedule(budget.payments.filter((p) => p.line_id === line.id || offers.some((o) => o.quote.id === p.quote_id)));
  const payments = [...paying.dated, ...paying.undated, ...paying.paid];
  // The offer it is most likely for: the one chosen, or the only one there is.
  const paidOffer = chosen ?? (offers.length === 1 ? offers[0] : undefined);
  const startPayment = paidOffer?.supplier ? { supplier_id: paidOffer.supplier.id, quote_id: paidOffer.quote.id } : { line_id: line.id };
  const editing = typeof sheet === "object" ? sheet : null;

  const choose = (offer: BudgetOffer) => {
    const undo = actions.choose(offer.quote.id);
    say(t.chosenToast(whoOf(offer)), undo);
  };

  const saveQuote = (draft: QuoteDraft) => {
    actions.saveQuote(draft, editing ?? undefined);
    setSheet(null);
  };

  /** What this supplier's delivery adds to the couple's budget. */
  const delivery = ({ supplier, quote }: BudgetOffer) => {
    if (!supplier) return t.homeCost;
    const fee = supplier.delivery_fee;
    if (fee === null) return t.deliveryAsk;
    if (fee === 0) return t.deliveryIncluded;
    const others = deals.find((d) => d.supplier.id === supplier.id)?.chosen.some((o) => o.quote.id !== quote.id);
    return others ? t.deliveryCounted : t.deliveryOnce(price(Math.round(fee * 100), locale));
  };

  /** The planned amount becomes the mark once there are offers. */
  const against = (offer: BudgetOffer) => {
    const over = overPlanned(line, offer);
    if (over === null) return null;
    return over === 0 ? t.plannedSame : over > 0 ? t.plannedOver(price(over, locale)) : t.plannedUnder(price(-over, locale));
  };

  return (
    <>
      <header className="ds-header" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1" style={{ overflowWrap: "anywhere" }}>{line.name}</h1>
          {(service || line.category) && <span className="ds-row-sub">{[service && t.services[service], line.category].filter(Boolean).join(", ")}</span>}
          {moments.length > 0 && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{moments.join(", ")}</span>}
          {line.planned_amount !== null && <span className="ds-row-sub ds-num">{t.planned(price(Math.round(line.planned_amount * 100), locale))}</span>}
          {/* The card below names who makes it. */}
          {owner && !chosen?.quote.home_made && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{all.supply.handledBy(owner)}</span>}
          <div style={{ marginTop: 4 }}><StageStatus stage={stage} /></div>
        </div>
        <button type="button" className="ds-btn is-ghost is-small" onClick={() => setSheet("line")}>{t.edit}</button>
      </header>

      {(counted || line.quantity > 1) && <div className="ds-group">
        <div className="ds-row is-static" style={{ justifyContent: "space-between" }}>
          <span className="ds-row-title">{t.quantity}</span>
          {signed ? (
            <span className="ds-row-title ds-num">{line.quantity}</span>
          ) : (
            <Stepper label={t.quantity} value={line.quantity} min={1} max={9999} onChange={(quantity) => { setCounted(true); actions.editLine(line.id, { quantity }); }} />
          )}
        </div>
      </div>}
      {signed && <p className="ds-hint">{t.signedHolds}</p>}

      {deal && (
        <DealSummary
          deal={deal}
          signed={signed}
          onSign={() => {
            say(t.signedToast(deal.supplier.name), actions.sign(deal));
          }}
          onUnsign={() => {
            actions.unsign(deal.chosen.filter((o) => o.quote.signed_at).map((o) => o.quote.id));
            say(t.unsignedToast(deal.supplier.name));
          }}
        />
      )}

      {chosen?.quote.home_made && <HomeSummary offer={chosen} onProgress={(progress) => actions.setProgress(chosen.quote.id, progress)} />}

      {supply && <SupplyStatusCard supply={supply} onChange={(status) => actions.setSupply([line.id], status)} />}

      <section aria-labelledby="line-offers" style={{ marginTop: 26 }}>
        <div className="ds-offer-line is-actions" style={{ margin: "0 2px 8px" }}>
          <h2 id="line-offers" className="ds-h2" style={{ margin: 0 }}>{offers.length ? t.offers(offers.length) : t.noOffers}</h2>
          {offers.length > 0 && <button type="button" className="ds-link" onClick={() => setSheet("quote")}>{t.addSupplier}</button>}
        </div>
        {offers.length === 0 ? (
          <div className="ds-card">
            <p className="ds-quiet" style={{ marginTop: 0 }}>{t.noQuotes}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button type="button" className="ds-btn" onClick={() => setSheet("quote")}>{t.addSupplier}</button>
              <button type="button" className="ds-btn is-ghost" onClick={() => setSheet("home")}>{t.addHome}</button>
            </div>
          </div>
        ) : (
          <>
            <ul role="list" className="ds-group">
              {offers.map((offer) => {
                const { quote, supplier, cents } = offer;
                const picked = !!quote.chosen_at;
                const pack = isPackage(quote);
                const who = quote.name ? `${whoOf(offer)}, ${quote.name}` : whoOf(offer);
                const compared = against(offer);
                const rivals = picked ? [] : rivalChoices(budget, quote);
                const names = (list: BudgetOffer[]) => list.map((o) => `${whoOf(o)} (${o.lines.map((l) => l.name).join(", ")})`).join(", ");
                const blocking = rivals.filter((o) => o.quote.signed_at);
                return (
                  <li key={quote.id} className={`ds-offer${picked ? (signed ? " is-attending" : quote.home_made ? " is-home" : " is-maybe") : ""}`}>
                    <div className="ds-offer-line">
                      <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>
                        {supplier ? <Link href={`/vendors/${supplier.id}`} className="ds-link">{who}</Link> : who}
                      </h3>
                      <span className="ds-row-title ds-num">{cents !== null ? price(cents, locale) : supplier ? t.toAsk : t.homeToEstimate}</span>
                    </div>
                    {pack && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.packageOf(offer.lines.map((l) => l.name).join(", "))}</span>}
                    {cents !== null && !pack && line.quantity > 1 && (
                      <span className="ds-row-sub ds-num">
                        {quote.is_flat ? t.flat(line.quantity) : t.times(line.quantity, quote.price_excl_tax !== null ? t.exclTax(price(Math.round(quote.price_excl_tax * 100), locale)) : price(Math.round(quote.unit_price! * 100), locale))}
                      </span>
                    )}
                    {compared && <span className="ds-row-sub ds-num">{compared}</span>}
                    {cents !== null && <span className="ds-row-sub ds-num">{delivery(offer)}</span>}
                    <OfferDetails offer={offer} />
                    {budget.payments.some((p) => p.quote_id === quote.id) && <OfferPaid status={offerPayments(budget, offer)} />}
                    {/* Said when it reaches further than this line. */}
                    {cents !== null && blocking.length > 0 && !signed && <span className="ds-warn" style={{ display: "block" }}>{t.blockedBy(names(blocking))}</span>}
                    {cents !== null && !blocking.length && rivals.some((o) => pack || isPackage(o.quote)) && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.replaces(names(rivals))}</span>}
                    <div className="ds-offer-line is-actions">
                      <span style={{ display: "flex", gap: 18 }}>
                        {!(picked && signed) && <button type="button" className="ds-link" onClick={() => setSheet(quote)} aria-label={t.editOfferOf(who)}>{t.edit}</button>}
                        {supplier && <Link href={`/vendors/${supplier.id}/conversation?offer=${quote.id}`} className="ds-link" aria-label={t.chatWith(who)}>{t.chat}</Link>}
                      </span>
                      {!(picked && signed) && (picked ? (
                          <button
                            type="button"
                            className="ds-btn is-ghost is-small"
                            onClick={() => {
                              actions.unchoose(quote.id);
                              hush();
                            }}
                          >
                            {t.unchoose}
                          </button>
                        ) : (
                          !blocking.length && cents !== null && (
                            <button type="button" className="ds-btn is-ghost is-small" onClick={() => choose(offer)} aria-label={t.chooseWho(who)}>{t.choose}</button>
                          )
                        ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            {offers.length > 1 && <p className="ds-hint">{t.sortedNote}</p>}
            {!signed && !offers.some((o) => o.quote.home_made) && <button type="button" className="ds-link" onClick={() => setSheet("home")}>{t.addHome}</button>}
          </>
        )}
      </section>

      <section aria-labelledby="line-payments">
        <div className="ds-heading-row">
          <h2 id="line-payments" className="ds-h2">{all.payments.title}</h2>
          <button type="button" className="ds-link" onClick={() => rows.add(startPayment)}>{all.payments.add}</button>
        </div>
        {payments.length ? rows.list(payments, all.payments.title) : <p className="ds-quiet" style={{ margin: "0 2px" }}>{all.payments.emptyVendor}</p>}
      </section>

      {next && chosen && (
        <p style={{ margin: "22px 2px 0" }}>
          <Link href={`/plan/budget/${next.id}`} className="ds-link">{t.next(next.name)}</Link>
        </p>
      )}

      {sheet === "line" && (
        <LineForm
          budget={budget}
          line={line}
          offers={offers.filter((o) => !isPackage(o.quote)).length}
          signed={signed}
          owner={owner}
          onClose={() => setSheet(null)}
          onSave={({ handled_by, ...draft }) => {
            // Only what changed: a signed line refuses its quantity, even the same one from an older page.
            const patch = Object.fromEntries(Object.entries(draft).filter(([k, v]) => String(line[k as keyof typeof draft] ?? "") !== String(v ?? "")));
            if (Object.keys(patch).length) actions.editLine(line.id, patch);
            if (handled_by !== owner) actions.assign([line.id], handled_by);
            setSheet(null);
          }}
          onRemove={() => {
            actions.removeLine(line.id);
            router.replace("/plan/budget");
          }}
        />
      )}
      {(sheet === "quote" || sheet === "home" || editing) && (
        <QuoteForm
          budget={budget}
          fixed={line}
          quote={editing ?? undefined}
          paid={budget.payments.some((p) => isPaid(p) && p.quote_id === editing?.id)}
          home={sheet === "home" || editing?.home_made}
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
      {rows.sheet}
      <ToastArea toast={toast} hush={hush} />
    </>
  );
}
