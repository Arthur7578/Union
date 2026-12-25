"use client";

import React, { useState } from "react";
import Link from "next/link";
import { budgetNotes, hasBudgetData, offerTitle, type Budget, type BudgetNote } from "@union/shared";
import { ChevronRight, Spark } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";

const SHOWN = 3;

/** What Union points out in the budget, a few at a time, each leading to where
 *  it is fixed. Before the first price it says what will show here. */
export function UnionNotes({ budget, kinds, onTarget, onTheme }: {
  budget: Budget;
  /** Only these, on a page about something narrower than the whole budget. */
  kinds?: BudgetNote["kind"][];
  onTarget?: () => void; onTheme?: (name: string) => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budgetNotes;
  const [more, setMore] = useState(false);
  const started = hasBudgetData(budget);
  // Before the first price every line lacks an offer: nothing to point out.
  const notes = budgetNotes(budget).filter((n) => (kinds ? kinds.includes(n.kind) : started || n.kind !== "no_offer"));
  const money = (cents: number) => price(Math.abs(cents), locale);

  const read = (note: BudgetNote): { key: string; title: string; sub: string; href?: string; onClick?: () => void } => {
    switch (note.kind) {
      case "target_over":
        return { key: note.kind, title: t.targetOver(money(note.cents)), sub: t.targetOverSub, onClick: onTarget };
      case "envelope_over":
        return { key: `${note.kind}${note.theme}`, title: t.envelopeOver([note.theme, ...note.pooled].join(", "), money(note.cents)), sub: t.envelopeOverSub, onClick: onTheme && (() => onTheme(note.theme)) };
      case "payments_gap":
        return note.cents > 0
          ? { key: `${note.kind}${note.supplier.id}`, title: t.paymentsMissing(note.supplier.name, money(note.cents)), sub: t.paymentsMissingSub, href: `/vendors/${note.supplier.id}` }
          : { key: `${note.kind}${note.supplier.id}`, title: t.paymentsOver(note.supplier.name, money(note.cents)), sub: t.paymentsOverSub, href: `/vendors/${note.supplier.id}` };
      case "paid_open": {
        const { quote, supplier } = note.offer;
        const [title, sub] = note.missing === "price" ? [t.paidUnpriced, t.paidUnpricedSub] : [t.paidUnsigned, t.paidUnsignedSub];
        // Where the offer is chosen, priced and signed.
        return { key: `${note.kind}${quote.id}`, title: title(supplier?.name ?? "", offerTitle(quote, budget), money(note.cents)), sub, href: `/plan/budget/${quote.line_ids[0]}` };
      }
      case "payments_uncounted":
        return { key: note.kind, title: t.uncounted(money(note.cents)), sub: t.uncountedSub, href: "/plan/budget/payments" };
      case "delivery_unknown":
        return { key: note.kind, title: t.delivery(note.suppliers.map((s) => s.name)), sub: t.deliverySub, href: `/vendors/${note.suppliers[0].id}` };
      case "no_offer":
        return { key: note.kind, title: t.noOffer(note.lines.map((l) => l.name)), sub: t.noOfferSub, href: `/plan/budget/${note.lines[0].id}` };
    }
  };

  if (!notes.length) {
    // A page that only shows some of them cannot say there is nothing at all.
    if (kinds && started) return null;
    return (
      <p className="ds-quiet" style={{ display: "flex", gap: 10, margin: "0 2px 22px" }}>
        <span aria-hidden style={{ flexShrink: 0, color: "var(--ds-accent-strong)", marginTop: 2 }}><Spark size={15} color="currentColor" /></span>
        <span>{started ? t.nothing : t.start}</span>
      </p>
    );
  }
  return (
    <section aria-labelledby="union-notes" style={{ marginBottom: 24 }}>
      <h2 id="union-notes" className="ds-h2" style={{ margin: "0 2px 8px" }}>{t.title}</h2>
      <ul role="list" className="ds-group">
        {(more ? notes : notes.slice(0, SHOWN)).map(read).map(({ key, title, sub, href, onClick }) => {
          const inside = (
            <>
              <span className="ds-task-icon" aria-hidden><Spark size={15} color="currentColor" /></span>
              <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{title}</span>
                <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{sub}</span>
              </span>
              <span className="ds-chev" aria-hidden><ChevronRight size={18} /></span>
            </>
          );
          return <li key={key}>{href ? <Link href={href} className="ds-row">{inside}</Link> : <button type="button" className="ds-row" onClick={onClick}>{inside}</button>}</li>;
        })}
      </ul>
      {notes.length > SHOWN && (
        <button type="button" className="ds-link" style={{ minHeight: 40, padding: "0 2px" }} aria-expanded={more} onClick={() => setMore(!more)}>{more ? t.less : t.more(notes.length - SHOWN)}</button>
      )}
    </section>
  );
}
