"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  isLatePayment, isPaid, knownName, offerPayments, offerTitle, parsePrice, paymentSubject, paymentTotals, supplierDeals, PAYMENT_LABEL_MAX, PAYMENT_NOTE_MAX, PAYMENT_STATUSES, uniqueNames, vendorPayments,
  type Budget, type BudgetPayment, type OfferPayments, type PaymentStatus,
} from "@union/shared";
import { Check, ChevronRight } from "@/components/icons";
import { NameField } from "@/components/tasks/NameField";
import { useOwnerNames } from "@/components/tasks/TaskSheet";
import { firstOfMonth, localDay, shortDate } from "@/lib/dateLabels";
import { formatLongDate, price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import type { PaymentDraft, useBudget } from "@/lib/useBudget";
import { asText, Field, FormSheet } from "./forms";
import type { useToast } from "./ui";

type BudgetHook = ReturnType<typeof useBudget>;

/** A balance can be due in another year than this one: then the year is said. */
const dayText = (day: string, locale: Locale) =>
  day.slice(0, 4) === localDay().slice(0, 4) ? shortDate(day, locale)! : firstOfMonth(formatLongDate(day, locale), locale);

const euros = (p: BudgetPayment, locale: Locale) => price(Math.round(p.amount * 100), locale);

/** What of the committed amount is paid, and what is left. What was paid for
 *  anything else is said apart, so the two always add up to it. */
export function PaidLines({ budget }: { budget: Budget }) {
  const { t: all, locale } = useLocale();
  const t = all.payments;
  const { committedCents, paidCents, leftCents, outsideCents } = paymentTotals(budget);
  return (
    <>
      {committedCents > 0 ? (
        <dl className="ds-bill ds-num" style={{ borderTop: "none", paddingTop: 0, gap: 8 }}>
          <div>
            <dt>{t.paid}</dt>
            <dd className="ds-row-title">{price(paidCents, locale)}</dd>
          </div>
          <div>
            <dt>{t.left}</dt>
            <dd className="ds-row-title">{price(leftCents, locale)}</dd>
          </div>
        </dl>
      ) : null}
      {outsideCents > 0 && <p className="ds-hint ds-num" style={{ marginInline: 0 }}>{(committedCents > 0 ? t.outside : t.outsideOnly)(price(outsideCents, locale))}</p>}
    </>
  );
}

/** An offer's price against its payments: paid, left, and what comes next. */
export function OfferPaid({ status }: { status: OfferPayments }) {
  const { t: all, locale } = useLocale();
  const t = all.payments;
  const { paidCents, leftCents, unplannedCents, next, payments } = status;
  const money = (c: number) => price(c, locale);
  const late = next && isLatePayment(next, localDay());
  return (
    <>
      <span className="ds-num" style={{ display: "block", fontSize: 14.5, fontWeight: 600, marginTop: 4 }}>
        {leftCents === null ? t.offerUnpriced(money(paidCents)) : leftCents === 0 ? t.offerSettled(money(paidCents)) : t.offerPaid(money(paidCents), money(leftCents))}
      </span>
      {next && (
        <span className={`ds-num ${late ? "ds-warn" : "ds-row-sub"}`} style={{ display: "block", margin: "1px 0 0", fontSize: 13.5, whiteSpace: "normal" }}>
          {t.offerNext(next.label, euros(next, locale), next.due_on ? t.before(dayText(next.due_on, locale)) : "")}{late && ` · ${t.late}`}
        </span>
      )}
      {unplannedCents !== null && unplannedCents > 0 && payments.length > 0 && <span className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{t.offerUnplanned(money(unplannedCents))}</span>}
      {unplannedCents !== null && unplannedCents < 0 && <span className="ds-warn ds-num" style={{ display: "block", margin: "1px 0 0", fontSize: 13.5 }}>{t.offerOver(money(-unplannedCents))}</span>}
    </>
  );
}

/** One payment: the box marks it paid, the rest opens it. On Today (`href`) it
 *  says who to pay, among the tasks, and leads to the schedule. */
export function PaymentRow({ payment, budget, hideVendor = false, href, onToggle, onOpen }: {
  payment: BudgetPayment; budget: Budget; hideVendor?: boolean; href?: string; onToggle: () => void; onOpen?: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.payments;
  const today = localDay();
  const tomorrow = localDay(new Date(new Date().setDate(new Date().getDate() + 1)));
  const paid = isPaid(payment);
  const vendor = budget.suppliers.find((s) => s.id === payment.supplier_id)?.name;
  const subject = paymentSubject(budget, payment);
  const day = payment.due_on;
  const when = paid
    ? payment.paid_on && t.paidOn(dayText(payment.paid_on, locale))
    : day && (day === today ? t.today : day === tomorrow ? t.tomorrow : t.before(dayText(day, locale)));
  const about = [
    payment.status === "check" ? t.toCheck : null,
    when,
    hideVendor || (href && vendor) ? null : (vendor ?? t.noVendor),
    vendor && !subject ? t.noOffer : null,
    payment.payer_name && t.payer(payment.payer_name),
  ].filter(Boolean).join(" · ");
  // What it pays for goes first: a deposit alone says nothing.
  const what = [payment.label, subject].filter(Boolean).join(", ");
  const title = href ? t.todayTitle(what, vendor ?? null) : what;
  const inside = (
    <>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="ds-row-title">{title}</span>
        <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{about}</span>
        {!href && payment.note && <span className="ds-row-sub" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{payment.note}</span>}
      </span>
      <span className="ds-amount">
        <span className="ds-row-title ds-num">{euros(payment, locale)}</span>
        {isLatePayment(payment, today) && <span className="ds-badge is-warn" style={{ display: "inline-block", marginTop: 3 }}>{t.late}</span>}
      </span>
      <span className="ds-chev" aria-hidden><ChevronRight stroke="currentColor" /></span>
    </>
  );
  return (
    <li className={paid ? "ds-todo is-done" : "ds-todo"}>
      <button type="button" className="ds-tick" role="checkbox" aria-checked={paid} aria-label={t.markPaid([what, vendor].filter(Boolean).join(", "))} onClick={onToggle}>
        <span className="ds-check" aria-hidden><Check size={14} stroke="currentColor" /></span>
      </button>
      {href ? <Link href={href} className="ds-row">{inside}</Link> : <button type="button" className="ds-row" onClick={onOpen}>{inside}</button>}
    </li>
  );
}

/** Marks a payment paid or to pay again, and says so with the way back. */
export function usePaidToggle(hook: Pick<BudgetHook, "actions">, say: ReturnType<typeof useToast>["say"]) {
  const t = useLocale().t.payments;
  return (payment: BudgetPayment) => {
    const undo = hook.actions?.togglePaid(payment.id, localDay());
    say(isPaid(payment) ? t.unpaidToast(payment.label) : t.paidToast(payment.label), undo);
  };
}

/** Lists of payments and the sheet that adds or edits one. `sheet` goes once
 *  at the end of the page. `supplierId`: the page is that vendor's. */
export function usePaymentRows(hook: Pick<BudgetHook, "budget" | "actions">, say: ReturnType<typeof useToast>["say"], supplierId?: string) {
  const t = useLocale().t.payments;
  const [open, setOpen] = useState<{ start: PaymentStart } | { id: string } | null>(null);
  const toggle = usePaidToggle(hook, say);
  const { budget, actions } = hook;
  const editing = open && "id" in open ? budget?.payments.find((p) => p.id === open.id) : undefined;
  const close = () => setOpen(null);

  const list = (rows: BudgetPayment[], label: string) => budget && (
    <ul role="list" className="ds-group" aria-label={label}>
      {rows.map((p) => <PaymentRow key={p.id} payment={p} budget={budget} hideVendor={!!supplierId} onOpen={() => setOpen({ id: p.id })} onToggle={() => toggle(p)} />)}
    </ul>
  );
  const sheet = budget && actions && open && ("start" in open || editing) && (
    <PaymentForm
      key={editing?.id ?? "new"}
      budget={budget}
      payment={editing}
      start={"start" in open ? { supplier_id: supplierId, ...open.start } : undefined}
      onClose={close}
      onSave={(draft) => {
        if (editing) actions.editPayment(editing.id, draft);
        else actions.addPayment(draft);
        close();
      }}
      onRemove={() => {
        const undo = actions.removePayment(editing!.id);
        close();
        say(t.removedToast(editing!.label), undo);
      }}
    />
  );
  return { list, sheet, add: (start: PaymentStart = {}) => setOpen({ start }) };
}

/** What a new payment is already known to be for. */
export type PaymentStart = { supplier_id?: string | null; quote_id?: string | null; line_id?: string | null };

const NO_OFFER = "none";

/** Everything about one payment. Nothing changes before the button. */
function PaymentForm({ budget, payment, start, onSave, onRemove, onClose }: {
  budget: Budget; payment?: BudgetPayment; start?: PaymentStart;
  onSave: (draft: PaymentDraft) => void; onRemove: () => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.payments.form;
  const names = uniqueNames([...useOwnerNames(null), ...budget.payments.map((p) => p.payer_name)]);
  const deals = supplierDeals(budget);
  const offersOf = (id: string) => deals.find((d) => d.supplier.id === id)?.offers ?? [];
  /** Said already, or the only one they made; else the couple says. */
  const firstOffer = (id: string) => (offersOf(id).length === 1 ? offersOf(id)[0].quote.id : "");
  const [supplier, setSupplier] = useState((payment ?? start)?.supplier_id ?? "");
  const [quote, setQuote] = useState(payment ? (payment.quote_id ?? NO_OFFER) : (start?.quote_id ?? firstOffer(start?.supplier_id ?? "")));
  const [line, setLine] = useState((payment ?? start)?.line_id ?? "");
  const [label, setLabel] = useState(payment?.label ?? "");
  const [amount, setAmount] = useState(asText(payment?.amount, locale));
  const [due, setDue] = useState(payment?.due_on ?? "");
  const [status, setStatus] = useState<PaymentStatus>(payment?.status ?? "due");
  const [paidOn, setPaidOn] = useState(payment?.paid_on ?? "");
  const [payer, setPayer] = useState(payment?.payer_name ?? "");
  const [note, setNote] = useState(payment?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const offers = offersOf(supplier);
  const offer = offers.find((o) => o.quote.id === quote);
  // What the other payments do not cover yet: of the offer, or of all that is signed with them.
  const rest = { ...budget, payments: budget.payments.filter((p) => p.id !== payment?.id) };
  const others = vendorPayments(rest, supplier);
  const missing = offer ? (offerPayments(rest, offer).unplannedCents ?? 0) : (others.gapCents ?? others.committedCents);

  const submit = () => {
    const value = parsePrice(amount);
    if (offers.length && !quote) return setError(t.needOffer);
    if (!label.trim()) return setError(t.needLabel);
    if (!value) return setError(t.needAmount);
    onSave({
      supplier_id: supplier || null,
      quote_id: offer?.quote.id ?? null,
      line_id: supplier ? null : line || null,
      label: label.trim(),
      amount: value,
      due_on: due || null,
      status,
      paid_on: status === "paid" ? paidOn || null : null,
      // The name as it was, unless retyped: another spelling in use must not replace it.
      payer_name: payer === (payment?.payer_name ?? "") ? (payment?.payer_name ?? null) : knownName(payer, names),
      note: note.trim() || null,
    });
  };

  return (
    <FormSheet title={payment ? t.edit : t.new} submit={payment ? t.save : t.add} error={error} onSubmit={submit} onClose={onClose}>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="payment-to">{t.to}</label>
        <select id="payment-to" value={supplier} onChange={(e) => { setSupplier(e.target.value); setQuote(firstOffer(e.target.value)); }}>
          <option value="">{t.toNone}</option>
          {[...budget.suppliers].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {supplier && (offers.length ? (
        <div className="ds-form-field">
          <label className="ds-label" htmlFor="payment-offer">{t.offer}</label>
          <select id="payment-offer" value={quote} onChange={(e) => setQuote(e.target.value)}>
            {!quote && <option value="">{t.offerPick}</option>}
            {offers.map((o) => (
              <option key={o.quote.id} value={o.quote.id}>{`${offerTitle(o.quote, budget)} · ${o.cents === null ? all.budget.toAsk : price(o.cents, locale)}`}</option>
            ))}
            <option value={NO_OFFER}>{t.offerNone}</option>
          </select>
          {offer?.cents === null && <p className="ds-hint">{t.offerUnpriced}</p>}
        </div>
      ) : (
        <p className="ds-hint" style={{ marginTop: -8, marginBottom: 18 }}>{t.offerMissing}</p>
      ))}
      {!supplier && (
        <div className="ds-form-field">
          <label className="ds-label" htmlFor="payment-line">{t.line}</label>
          <select id="payment-line" value={line} onChange={(e) => setLine(e.target.value)} aria-describedby="payment-line-hint">
            <option value="">{t.lineNone}</option>
            {budget.lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <p className="ds-hint" id="payment-line-hint">{t.lineHint}</p>
        </div>
      )}
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="payment-label">{t.label}</label>
        <input id="payment-label" type="text" autoComplete="off" maxLength={PAYMENT_LABEL_MAX} value={label} placeholder={t.labelPlaceholder} onChange={(e) => setLabel(e.target.value)} />
        <div className="ds-chips is-quiet" role="group" aria-label={t.label} style={{ margin: "8px 0 0", padding: "2px 0" }}>
          {t.labels.map((l) => <button key={l} type="button" className="ds-chip" aria-pressed={label.trim() === l} onClick={() => setLabel(l)}>{l}</button>)}
        </div>
      </div>
      <Field id="payment-amount" label={t.amount} value={amount} onChange={setAmount} inputMode="decimal" maxLength={16} />
      {missing > 0 && Math.round((parsePrice(amount) ?? 0) * 100) !== missing && (
        <button type="button" className="ds-link ds-num" style={{ minHeight: 40, margin: "-14px 2px 10px" }} onClick={() => setAmount(asText(missing / 100, locale))}>
          {t.fill(price(missing, locale))}
        </button>
      )}
      <div className="ds-form-field">
        <p className="ds-label" aria-hidden>{t.status}</p>
        <div className="ds-segments" role="group" aria-label={t.status} style={{ margin: 0 }}>
          {PAYMENT_STATUSES.map((s) => <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>{t.statuses[s]}</button>)}
        </div>
        {status === "check" && <p className="ds-hint">{t.checkHint}</p>}
      </div>
      {status === "paid" && (
        <div className="ds-form-field">
          <label className="ds-label" htmlFor="payment-paid-on">{t.paidOn}</label>
          <input id="payment-paid-on" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        </div>
      )}
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="payment-due">{t.due}</label>
        <input id="payment-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <NameField id="payment-payer" label={t.payer} hint={t.payerHint} value={payer} onChange={setPayer} names={names} />
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="payment-note">{t.note}</label>
        <textarea id="payment-note" rows={2} maxLength={PAYMENT_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {payment && <button type="button" className="ds-link is-danger" style={{ minHeight: 40 }} onClick={onRemove}>{t.remove}</button>}
    </FormSheet>
  );
}
