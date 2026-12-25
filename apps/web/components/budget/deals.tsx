"use client";

import React from "react";
import Link from "next/link";
import type { BudgetOffer, SupplierDeal } from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { percent, price } from "@/lib/format";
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
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const lists = [[t.included, quote.included], [t.options, quote.options]] as const;
  return (
    <>
      {quote.sourcing && <span className="ds-row-sub">{all.supply.sourcing[quote.sourcing]}</span>}
      {quote.price_excl_tax !== null && quote.tax_rate !== null && (
        <span className="ds-row-sub ds-num">{t.quotedExclTax(price(Math.round(quote.price_excl_tax * 100), locale), percent(quote.tax_rate, locale))}</span>
      )}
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
export function SupplierRow({ deal, under }: { deal: SupplierDeal; under: string | null }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const others = deal.services.filter((s) => s !== under).map((s) => t.services[s]);
  const priced = deal.offers.some((o) => o.cents !== null);
  return (
    <li>
      <Link href={`/vendors/${deal.supplier.id}`} className="ds-row">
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
      </Link>
    </li>
  );
}
