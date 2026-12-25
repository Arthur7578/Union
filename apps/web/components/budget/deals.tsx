"use client";

import React from "react";
import Link from "next/link";
import { isPackage, type BudgetOffer, type SupplierDeal } from "@union/shared";
import { DsSample } from "@/components/DsSample";
import { DsSheet } from "@/components/DsSheet";
import { ChevronRight } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { StageStatus } from "./ui";

/** Signed and still-to-sign amounts, when a supplier has some of each. */
function useSplit(deal: SupplierDeal) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const mixed = deal.unsigned.length > 0 && deal.unsigned.length < deal.chosen.length;
  return mixed
    ? `${t.committedAmount(price(deal.signedCents, locale))}, ${t.leftToSign(price(deal.totalCents - deal.signedCents, locale))}`
    : null;
}

/** What the couple gets from the supplier they chose: goods, one delivery. */
export function DealSummary({ deal, signed, onSign, onUnsign }: { deal: SupplierDeal; signed: boolean; onSign: () => void; onUnsign: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const split = useSplit(deal);
  const goods = price(deal.totalCents - (deal.deliveryCents ?? 0), locale);
  return (
    <section className={`ds-deal${signed ? " is-attending" : ""}`} aria-labelledby="deal-title">
      <h2 id="deal-title" className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>{t.dealTitle(deal.supplier.name, deal.lines.length)}</h2>
      <p className="ds-num" style={{ margin: "4px 0 0", fontSize: 14.5, lineHeight: 1.45 }}>
        {deal.deliveryCents === null
          ? t.dealUnknown(goods)
          : deal.deliveryCents === 0
            ? t.dealIncluded(goods)
            : t.dealWithDelivery(goods, price(deal.deliveryCents, locale), price(deal.totalCents, locale))}{" "}
        {!split && (signed ? t.dealSigned : t.dealPlanned)}
      </p>
      {split && <p className="ds-num" style={{ margin: "4px 0 0", fontSize: 14.5, fontWeight: 600 }}>{split}</p>}
      {signed ? (
        <button type="button" className="ds-link" onClick={onUnsign}>{t.unsign}</button>
      ) : (
        <button type="button" className="ds-btn" onClick={onSign}>{t.sign}</button>
      )}
    </section>
  );
}

/** What the quote says beyond its price. */
export function OfferDetails({ offer: { quote } }: { offer: BudgetOffer }) {
  const t = useLocale().t.budget;
  const lists = [[t.included, quote.included], [t.options, quote.options]] as const;
  return (
    <>
      {quote.to_confirm && <span className="ds-warn" style={{ display: "block", margin: "1px 0 0", fontSize: 13 }}>{t.toConfirm}</span>}
      {quote.note && <span className="ds-row-sub" style={{ overflowWrap: "anywhere" }}>{quote.note}</span>}
      {lists.map(([title, list]) => list.length > 0 && (
        <details key={title} className="ds-more" style={{ margin: 0 }}>
          <summary>{title} ({list.length})</summary>
          <ul>{list.map((item, i) => <li key={i}>{item}</li>)}</ul>
        </details>
      ))}
    </>
  );
}

const amountOf = (deal: SupplierDeal, locale: Locale, plusDelivery: (amount: string) => string) =>
  deal.deliveryCents === null ? plusDelivery(price(deal.totalCents, locale)) : price(deal.totalCents, locale);

/** A supplier in the list, under one of the things they do. */
export function SupplierRow({ deal, under, onOpen }: { deal: SupplierDeal; under: string | null; onOpen: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const others = deal.services.filter((s) => s !== under).map((s) => t.services[s]);
  const priced = deal.offers.some((o) => o.cents !== null);
  return (
    <li>
      <button type="button" className="ds-row" onClick={onOpen}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{deal.supplier.name}</span>
          {deal.offers.length > 0 && <span className="ds-row-sub ds-num">{t.offers(deal.offers.length)}</span>}
          {others.length > 0 && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.alsoDoes(others.join(", "))}</span>}
        </span>
        <span className="ds-amount">
          {deal.chosen.length > 0 && <span className="ds-row-title ds-num">{amountOf(deal, locale, t.plusDelivery)}</span>}
          {deal.chosen.length > 0 ? (
            <StageStatus stage={deal.unsigned.length ? "chosen" : "signed"} />
          ) : (
            <span className="ds-row-sub">{priced ? "" : t.noOfferYet}</span>
          )}
        </span>
        <span className="ds-chev"><ChevronRight size={18} /></span>
      </button>
    </li>
  );
}

/** One supplier: every offer they made, their one delivery, the signature. */
export function SupplierSheet({ deal, onSign, onEdit, onOffer, onAddOffer, onClose }: {
  deal: SupplierDeal; onSign: () => void; onEdit: () => void; onOffer: (offer: BudgetOffer) => void;
  /** Absent while the budget has no line an offer could be for. */
  onAddOffer?: () => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const split = useSplit(deal);
  const fee = deal.deliveryCents === null ? t.deliveryToAsk : deal.deliveryCents === 0 ? t.deliveryFree : price(deal.deliveryCents, locale);
  return (
    <DsSheet
      title={deal.supplier.name}
      closeLabel={t.close}
      onClose={onClose}
      footer={deal.unsigned.length > 0 && <button type="button" className="ds-btn" onClick={onSign}>{t.sign}</button>}
    >
      {deal.services.length > 0 && <p className="ds-quiet" style={{ marginTop: 0 }}>{deal.services.map((s) => t.services[s]).join(", ")}</p>}
      <ul role="list" className="ds-group" style={{ margin: "10px 0 14px" }}>
        <li>
          <Link href={`/vendors/${deal.supplier.id}`} className="ds-row">
            <span style={{ flex: 1, minWidth: 0 }}><span className="ds-row-title">{t.chat}</span></span>
            <DsSample />
            <span className="ds-chev"><ChevronRight size={18} /></span>
          </Link>
        </li>
      </ul>
      {deal.offers.length === 0 ? (
        <p className="ds-quiet">{t.noOfferYet}</p>
      ) : (
        <ul role="list" className="ds-group">
          {deal.offers.map((offer) => {
            const { quote, lines, cents } = offer;
            const names = lines.map((l) => l.name).join(", ");
            return (
              <li key={quote.id} className={`ds-offer${quote.signed_at ? " is-attending" : quote.chosen_at ? " is-maybe" : ""}`}>
                <div className="ds-offer-line">
                  <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>
                    {quote.name ?? (isPackage(quote) ? t.packageOf(names) : <Link href={`/plan/budget/${lines[0].id}`} className="ds-link">{names}</Link>)}
                  </h3>
                  <span className="ds-row-title ds-num">{cents === null ? t.toAsk : price(cents, locale)}</span>
                </div>
                {quote.name && <span className="ds-row-sub">{isPackage(quote) ? t.packageOf(names) : names}</span>}
                {quote.chosen_at && <StageStatus stage={quote.signed_at ? "signed" : "chosen"} />}
                <OfferDetails offer={offer} />
                {!quote.signed_at && (
                  <div className="ds-offer-line is-actions">
                    <button type="button" className="ds-link" style={{ flex: "none" }} onClick={() => onOffer(offer)} aria-label={t.editOfferOf(quote.name ?? names)}>{t.edit}</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {onAddOffer && <button type="button" className="ds-link" onClick={onAddOffer}>{t.addOffer}</button>}
      <dl className="ds-bill ds-num">
        <div>
          <dt>{t.delivery}</dt>
          <dd>{fee}</dd>
        </div>
        {deal.chosen.length > 0 && (
          <div>
            <dt>{t.total}</dt>
            <dd className="ds-row-title">{amountOf(deal, locale, t.plusDelivery)}</dd>
          </div>
        )}
      </dl>
      {split && <p className="ds-hint ds-num">{split}</p>}
      <button type="button" className="ds-link" onClick={onEdit}>{t.editSupplier}</button>
    </DsSheet>
  );
}
