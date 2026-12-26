"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  isPackage, isPaid, offerPayments, paymentSchedule, vendorPayments, websiteName, websiteUrl, type Budget, type BudgetQuote, type OfferPayments, type SupplierDeal, type VendorContact,
} from "@union/shared";
import { DsSample } from "@/components/DsSample";
import { ChevronRight } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { useBudget } from "@/lib/useBudget";
import { ContactForm, ContactList } from "./contacts";
import { DealSummary, OfferDetails } from "./deals";
import { QuoteForm, SupplierForm } from "./forms";
import { OfferPaid, usePaymentRows } from "./payments";
import { hasSupply, OfferSupply, SupplyForm } from "./supply";
import { StageStatus, ToastArea, useToast } from "./ui";

type Hook = ReturnType<typeof useBudget>;
type Sheet = { show: "vendor" | "supply" } | { show: "contact"; contact?: VendorContact } | { show: "offer"; quote?: BudgetQuote };

/** Everything about one vendor: who to call, their offers and one delivery, the
 *  signature, what is paid and left to pay, the couple's note. */
export function VendorDetail({ hook, budget, deal }: { hook: Hook & { actions: NonNullable<Hook["actions"]> }; budget: Budget; deal: SupplierDeal }) {
  const { t: all, locale } = useLocale();
  const { budget: t, vendorPage: v, payments: p } = all;
  const { actions } = hook;
  const { supplier } = deal;
  const router = useRouter();
  const { toast, say, hush } = useToast();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const close = () => setSheet(null);
  const rows = usePaymentRows(hook, say, supplier.id);
  const site = websiteUrl(supplier.website);
  const signed = deal.chosen.length > 0 && deal.unsigned.length === 0;
  const pay = vendorPayments(budget, supplier.id);
  const schedule = paymentSchedule(pay.payments);
  const fee = deal.deliveryCents === null ? t.deliveryToAsk : deal.deliveryCents === 0 ? t.deliveryFree : price(deal.deliveryCents, locale);

  return (
    <>
      <header className="ds-header" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1" style={{ overflowWrap: "anywhere" }}>{supplier.name}</h1>
          {deal.services.length > 0 && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{deal.services.map((s) => t.services[s]).join(", ")}</span>}
          {supplier.place && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{supplier.place}</span>}
          {site && (
            <a href={site} target="_blank" rel="noopener noreferrer" className="ds-link" aria-label={v.websiteOpen(websiteName(supplier.website!))} style={{ display: "inline-flex", alignItems: "center", minHeight: 40, overflowWrap: "anywhere" }}>
              {websiteName(supplier.website!)}
            </a>
          )}
        </div>
        <button type="button" className="ds-btn is-ghost is-small" aria-label={t.editSupplier} onClick={() => setSheet({ show: "vendor" })}>{t.edit}</button>
      </header>

      <section aria-labelledby="vendor-contacts">
        <div className="ds-heading-row" style={{ marginTop: 8 }}>
          <h2 id="vendor-contacts" className="ds-h2">{v.contacts}</h2>
          <button type="button" className="ds-link" onClick={() => setSheet({ show: "contact" })}>{v.addContact}</button>
        </div>
        {supplier.contacts.length ? (
          <ContactList contacts={supplier.contacts} label={v.contacts} onEdit={(contact) => setSheet({ show: "contact", contact })} />
        ) : (
          <p className="ds-quiet" style={{ margin: "0 2px" }}>{v.contactsEmpty}</p>
        )}
      </section>

      {supplier.note && (
        <section aria-labelledby="vendor-note">
          <h2 id="vendor-note" className="ds-h2" style={{ margin: "26px 2px 6px" }}>{v.note}</h2>
          <p style={{ margin: "0 2px", whiteSpace: "pre-line", overflowWrap: "anywhere", fontSize: 15, lineHeight: 1.5 }}>{supplier.note}</p>
        </section>
      )}

      {deal.chosen.length > 0 && (
        <div style={{ marginTop: 26 }}>
          <DealSummary
            deal={deal}
            signed={signed}
            onSign={() => say(t.signedToast(supplier.name), actions.sign(deal))}
            onUnsign={() => {
              actions.unsign(deal.chosen.filter((o) => o.quote.signed_at).map((o) => o.quote.id));
              say(t.unsignedToast(supplier.name));
            }}
          />
        </div>
      )}

      <section aria-labelledby="vendor-offers">
        <div className="ds-heading-row">
          <h2 id="vendor-offers" className="ds-h2">{deal.offers.length ? t.offers(deal.offers.length) : v.offers}</h2>
          {budget.lines.length > 0 && <button type="button" className="ds-link" onClick={() => setSheet({ show: "offer" })}>{t.addOffer}</button>}
        </div>
        {deal.offers.length === 0 ? (
          <p className="ds-quiet" style={{ margin: "0 2px" }}>{t.noOfferYet}</p>
        ) : (
          <ul role="list" className="ds-group">
            {deal.offers.map((offer) => <VendorOffer key={offer.quote.id} budget={budget} status={offerPayments(budget, offer)} onEdit={() => setSheet({ show: "offer", quote: offer.quote })} onPay={() => rows.add({ quote_id: offer.quote.id })} />)}
          </ul>
        )}
        {hasSupply(budget, supplier.id) && <button type="button" className="ds-link" onClick={() => setSheet({ show: "supply" })}>{all.supply.updateVendor}</button>}
        {/* The summary above says it once something is chosen. */}
        {deal.chosen.length === 0 && (
          <dl className="ds-bill ds-num" style={{ borderTop: "none", margin: "4px 2px 0" }}>
            <div>
              <dt>{t.delivery}</dt>
              <dd>{fee}</dd>
            </div>
          </dl>
        )}
      </section>

      <section aria-labelledby="vendor-payments">
        <div className="ds-heading-row">
          <h2 id="vendor-payments" className="ds-h2">{p.title}</h2>
          <button type="button" className="ds-link" onClick={() => rows.add()}>{p.add}</button>
        </div>
        {pay.committedCents > 0 && (
          <dl className="ds-bill ds-num" style={{ borderTop: "none", margin: "0 2px 12px", paddingTop: 0 }}>
            <div>
              <dt>{p.paid}</dt>
              <dd className="ds-row-title">{price(pay.paidOnSignedCents, locale)}</dd>
            </div>
            <div>
              <dt>{p.left}</dt>
              <dd className="ds-row-title">{deal.deliveryCents === null ? t.plusDelivery(price(pay.leftCents, locale)) : price(pay.leftCents, locale)}</dd>
            </div>
          </dl>
        )}
        {pay.payments.length ? (
          rows.list([...schedule.dated, ...schedule.undated, ...schedule.paid], p.title)
        ) : (
          <p className="ds-quiet" style={{ margin: "0 2px" }}>{p.emptyVendor}</p>
        )}
        {pay.gapCents ? (
          <p className="ds-warn ds-num" style={{ margin: "10px 2px 0" }}>
            {(pay.gapCents > 0 ? p.gapMissing : p.gapOver)(price(Math.abs(pay.gapCents), locale))}
            {deal.deliveryCents === null && ` ${p.gapDelivery}`}
          </p>
        ) : null}
        {pay.payments.length > 0 && pay.committedCents === 0 && <p className="ds-hint">{p.unsigned}</p>}
      </section>

      <ul role="list" className="ds-group" style={{ marginTop: 26 }}>
        <li>
          <Link href={`/vendors/${supplier.id}/conversation`} className="ds-row">
            <span style={{ flex: 1, minWidth: 0 }}><span className="ds-row-title">{t.chat}</span></span>
            <DsSample />
            <span className="ds-chev"><ChevronRight size={18} /></span>
          </Link>
        </li>
      </ul>

      {sheet?.show === "vendor" && (
        <SupplierForm
          suppliers={budget.suppliers}
          supplier={supplier}
          offers={deal.offers.length}
          signed={deal.chosen.length > deal.unsigned.length}
          payments={pay.payments.length}
          paid={pay.payments.some(isPaid)}
          onClose={close}
          onSave={(draft) => {
            actions.saveSupplier(draft, supplier.id);
            close();
          }}
          onRemove={() => {
            actions.removeSupplier(supplier.id);
            router.replace("/vendors");
          }}
        />
      )}
      {sheet?.show === "supply" && (
        <SupplyForm
          budget={budget}
          vendor={supplier.id}
          onClose={close}
          onSave={(ids, status) => {
            if (status) say(all.supply.updated(ids.length), actions.setSupply(ids, status));
            close();
          }}
        />
      )}
      {sheet?.show === "contact" && (
        <ContactForm
          contact={sheet.contact}
          onClose={close}
          onSave={(draft) => {
            actions.saveContact(supplier.id, draft, sheet.contact?.id);
            close();
          }}
          onRemove={() => {
            const undo = actions.removeContact(sheet.contact!);
            close();
            say(v.contactRemoved(sheet.contact!.name ?? sheet.contact!.phone ?? sheet.contact!.email ?? ""), undo);
          }}
        />
      )}
      {sheet?.show === "offer" && (
        <QuoteForm
          budget={budget}
          supplier={supplier}
          quote={sheet.quote}
          paid={budget.payments.some((x) => isPaid(x) && x.quote_id === sheet.quote?.id)}
          onClose={close}
          onSave={(draft) => {
            actions.saveQuote(draft, sheet.quote);
            close();
          }}
          onRemove={
            sheet.quote &&
            (() => {
              actions.removeQuote(sheet.quote!.id);
              close();
            })
          }
        />
      )}
      {rows.sheet}
      <ToastArea toast={toast} hush={hush} />
    </>
  );
}

function VendorOffer({ budget, status, onEdit, onPay }: { budget: Budget; status: OfferPayments; onEdit: () => void; onPay: () => void }) {
  const { offer } = status;
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const { quote, supplier, lines, cents } = offer;
  const names = lines.map((l) => l.name).join(", ");
  const title = quote.name ?? names;
  return (
    <li className={`ds-offer${quote.signed_at ? " is-attending" : quote.chosen_at ? " is-maybe" : ""}`}>
      <div className="ds-offer-line">
        <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>
          {quote.name ?? (isPackage(quote) ? t.packageOf(names) : <Link href={`/plan/budget/${lines[0].id}`} className="ds-link">{names}</Link>)}
        </h3>
        <span className="ds-row-title ds-num">{cents === null ? t.toAsk : price(cents, locale)}</span>
      </div>
      {quote.name && <span className="ds-row-sub">{isPackage(quote) ? t.packageOf(names) : names}</span>}
      {quote.chosen_at && <StageStatus stage={quote.signed_at ? "signed" : "chosen"} />}
      <OfferSupply budget={budget} offer={offer} />
      <OfferDetails offer={offer} />
      {(status.payments.length > 0 || quote.signed_at) && <OfferPaid status={status} />}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0 18px", marginTop: 4 }}>
        {!quote.signed_at && <button type="button" className="ds-link" style={{ minHeight: 40 }} onClick={onEdit} aria-label={t.editOfferOf(title)}>{t.edit}</button>}
        <Link href={`/vendors/${supplier!.id}/conversation?offer=${quote.id}`} className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 40 }} aria-label={t.chatWith(`${supplier!.name}, ${title}`)}>{t.chat}</Link>
        <button type="button" className="ds-link" style={{ minHeight: 40 }} onClick={onPay} aria-label={all.payments.addFor(title)}>{all.payments.add}</button>
      </div>
    </li>
  );
}
