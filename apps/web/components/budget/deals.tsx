"use client";

import React from "react";
import Link from "next/link";
import type { SupplierDeal } from "@union/shared";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";

/** Signed and still-to-sign amounts, when a supplier has some of each. */
function useSplit(deal: SupplierDeal) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const mixed = deal.unsigned.length > 0 && deal.unsigned.length < deal.lines.length;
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

/** A supplier in the list: their lines, their delivery, the signature. */
export function SupplierCard({ deal, onSign, onDelivery }: { deal: SupplierDeal; onSign: () => void; onDelivery: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const { supplier } = deal;
  const split = useSplit(deal);
  const goods = price(deal.totalCents - (deal.deliveryCents ?? 0), locale);
  const allSigned = deal.unsigned.length === 0;
  const fee = deal.deliveryCents === null ? t.deliveryToAsk : deal.deliveryCents === 0 ? t.deliveryFree : price(deal.deliveryCents, locale);
  return (
    <li className="ds-offer">
      <div className="ds-offer-line">
        <h2 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>{supplier.name}</h2>
        {deal.lines.length > 0 && (
          <span className="ds-row-title ds-num">{deal.deliveryCents === null ? t.plusDelivery(goods) : price(deal.totalCents, locale)}</span>
        )}
      </div>
      <span className="ds-row-sub ds-num">{deal.lines.length ? t.dealCount(deal.lines.length, deal.priced) : t.pricedOnly(deal.priced)}</span>
      {deal.lines.length > 0 && (
        <span className={`ds-status ds-step ds-num ${allSigned ? "is-attending" : "is-maybe"}`}>
          <span className="ds-dot" aria-hidden />
          {split ?? (allSigned ? t.stage.signed : t.chosenUnsigned)}
        </span>
      )}
      <dl className="ds-bill ds-num">
        {deal.lines.map(({ line, cents }) => (
          <div key={line.id}>
            <dt><Link href={`/plan/budget/${line.id}`} className="ds-link">{line.name}</Link></dt>
            <dd>{price(cents, locale)}</dd>
          </div>
        ))}
        <div>
          <dt>{t.delivery}</dt>
          <dd>
            {fee}{" "}
            <button type="button" className="ds-link" style={{ marginLeft: 8 }} onClick={onDelivery} aria-label={t.editDeliveryOf(supplier.name)}>{t.edit}</button>
          </dd>
        </div>
      </dl>
      {deal.unsigned.length > 0 && (
        <button type="button" className="ds-btn is-ghost" style={{ width: "100%", marginTop: 10 }} onClick={onSign} aria-label={t.signWho(supplier.name)}>{t.sign}</button>
      )}
    </li>
  );
}
