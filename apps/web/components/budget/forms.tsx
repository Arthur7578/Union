"use client";

import React, { useState } from "react";
import {
  findSupplier,
  isPackage,
  isThing,
  knownName,
  parsePrice,
  serviceOf,
  SERVICES,
  addTax,
  momentChoices,
  parseRate,
  priceWithTax,
  TAX_RATES,
  usualTaxRate,
  type Budget,
  type BudgetLine,
  type BudgetMoment,
  type BudgetQuote,
  type BudgetSupplier,
  type Service,
  type Sourcing,
  websiteUrl,
} from "@union/shared";
import { NameField } from "@/components/tasks/NameField";
import { DsSheet } from "@/components/DsSheet";
import { percent, price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { LineDraft, QuoteDraft, SupplierDraft } from "@/lib/useBudget";
import { categoriesOf, useIdeas } from "./lines";
import { SourcingField, useHandlerNames } from "./supply";
import { useMomentText } from "./ui";

export const asText = (value: number | null | undefined, locale: string) =>
  value === null || value === undefined ? "" : locale === "fr" ? String(value).replace(".", ",") : String(value);

export function Field({ id, label, hint, value, onChange, known = [], ...input }: {
  id: string; label: string; hint?: string; value: string; onChange: (value: string) => void;
  /** Values already in use, one tap away. */
  known?: string[];
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, "placeholder" | "maxLength" | "inputMode" | "disabled">) {
  const typed = value.trim().toLowerCase();
  const offered = known.some((k) => k.toLowerCase() === typed) ? [] : known.filter((k) => k.toLowerCase().includes(typed)).slice(0, 6);
  return (
    <div className="ds-form-field">
      <label className="ds-label" htmlFor={id}>{label}</label>
      <input id={id} type="text" autoComplete="off" value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} {...input} />
      {hint && <p className="ds-hint" id={`${id}-hint`}>{hint}</p>}
      {offered.length > 0 && (
        <div className="ds-chips" role="group" aria-label={label} style={{ marginTop: 8 }}>
          {offered.map((k) => (
            <button key={k} type="button" className="ds-chip" onClick={() => onChange(k)}>{k}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Tick({ label, sub, checked, onChange }: { label: string; sub?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <li>
      <label className="ds-choice" style={{ margin: 0 }}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{label}</span>
          {sub && <span className="ds-row-sub">{sub}</span>}
        </span>
      </label>
    </li>
  );
}

export function FormSheet({ title, submit, error, onSubmit, onClose, children }: {
  title: string; submit: string; error: string | null; onSubmit: () => void; onClose: () => void; children: React.ReactNode;
}) {
  const t = useLocale().t.budget;
  return (
    <DsSheet
      title={title}
      closeLabel={t.close}
      onClose={onClose}
      footer={
        <>
          {error && <p className="ds-error" role="alert" style={{ margin: "0 2px 10px" }}>{error}</p>}
          <button type="submit" form="budget-form" className="ds-btn">{submit}</button>
        </>
      }
    >
      <form
        id="budget-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        {children}
      </form>
    </DsSheet>
  );
}

/** Deleting asks once, in place. */
export function RemoveLink({ label, question, onRemove, children }: { label: string; question: string; onRemove: () => void; children?: React.ReactNode }) {
  const t = useLocale().t.budget;
  const [asking, setAsking] = useState(false);
  return asking ? (
    <div className="ds-note" role="alert">
      <div>{question}</div>
      {children}
      <button type="button" className="ds-link is-danger" onClick={onRemove}>{t.form.remove}</button>
      <button type="button" className="ds-link" onClick={() => setAsking(false)}>{t.cancel}</button>
    </div>
  ) : (
    <button type="button" className="ds-link is-danger" onClick={() => setAsking(true)}>{label}</button>
  );
}

/** One item per row, as typed; empty rows are dropped. */
function ItemsField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  const t = useLocale().t.budget;
  return (
    <div className="ds-form-field">
      <label className="ds-label" htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} maxLength={4000} value={value} aria-describedby={`${id}-hint`} onChange={(e) => onChange(e.target.value)} />
      <p className="ds-hint" id={`${id}-hint`}>{t.form.includedHint}</p>
    </div>
  );
}
const items = (text: string) => text.split("\n").map((row) => row.trim()).filter(Boolean).slice(0, 40);

/** The programme's moments, each on or off. Nothing without a programme. */
export function MomentPicker({ label, hint, moments, picked, onChange }: {
  label: string; hint?: string; moments: BudgetMoment[]; picked: string[]; onChange: (ids: string[]) => void;
}) {
  const textOf = useMomentText();
  if (!moments.length) return null;
  return (
    <div className="ds-form-field">
      <p className="ds-label">{label}</p>
      <div role="group" aria-label={label} className="ds-chips is-wrap">
        {moments.map((m) => (
          <button
            key={m.id} type="button" className="ds-chip" aria-pressed={picked.includes(m.id)}
            onClick={() => onChange(picked.includes(m.id) ? picked.filter((id) => id !== m.id) : [...picked, m.id])}
          >
            {textOf(m).title}
          </button>
        ))}
      </div>
      {hint && <p className="ds-hint">{hint}</p>}
    </div>
  );
}

/** Adds a line, or edits one. Nothing changes before the button. */
export function LineForm({ budget, line, owner = line?.handled_by ?? null, offers = 0, signed = false, onSave, onRemove, onClose }: {
  budget: Budget; line?: BudgetLine; offers?: number; signed?: boolean;
  /** Who handles it now: who makes it, when that is the choice. */
  owner?: string | null;
  onSave: (draft: LineDraft) => void; onRemove?: () => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const categories = categoriesOf(budget);
  const ideas = useIdeas(budget);
  const [name, setName] = useState(line?.name ?? "");
  const [service, setService] = useState<Service | "">(serviceOf(line?.service ?? null) ?? "");
  const [category, setCategory] = useState(line?.category ?? "");
  const [quantity, setQuantity] = useState(String(line?.quantity ?? 1));
  const [planned, setPlanned] = useState(asText(line?.planned_amount, locale));
  const [momentIds, setMomentIds] = useState<string[]>(line?.moment_ids ?? []);
  const names = useHandlerNames(budget);
  const [who, setWho] = useState(owner ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const count = /^\d{1,4}$/.test(quantity.trim()) ? Number(quantity) : 0;
    if (!name.trim()) return setError(t.form.needName);
    if (count < 1) return setError(t.form.needQuantity);
    const planned_amount = parsePrice(planned);
    if (planned_amount === undefined) return setError(t.form.badPrice);
    // A category typed with other capitals is still the same category.
    const typed = category.trim();
    const same = categories.find((c) => c.toLowerCase() === typed.toLowerCase());
    onSave({ name: name.trim(), service: service || null, category: same ?? (typed || null), quantity: count, planned_amount, moment_ids: momentIds, handled_by: who === (owner ?? "") ? owner : knownName(who, names) });
  };

  return (
    <FormSheet title={line ? t.form.lineEdit : t.form.lineNew} submit={line ? t.form.save : t.form.lineAdd} error={error} onSubmit={submit} onClose={onClose}>
      {!line && ideas.length > 0 && (
        <div className="ds-form-field">
          <p className="ds-label" id="line-ideas">{t.form.suggestions}</p>
          <div className="ds-chips" role="group" aria-labelledby="line-ideas">
            {ideas.map((idea) => (
              <button
                key={idea.name}
                type="button"
                className="ds-chip"
                aria-pressed={name === idea.name}
                onClick={() => {
                  setName(idea.name);
                  setService(idea.service);
                }}
              >
                {idea.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <Field id="line-name" label={t.form.name} value={name} onChange={setName} maxLength={80} placeholder={t.form.namePlaceholder} />
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="line-service">{t.form.service}</label>
        <select id="line-service" value={service} onChange={(e) => setService(e.target.value as Service | "")}>
          <option value="">{t.form.noService}</option>
          {SERVICES.map((s) => <option key={s} value={s}>{t.services[s]}</option>)}
        </select>
      </div>
      <Field id="line-quantity" label={t.quantity} value={quantity} onChange={setQuantity} maxLength={4} inputMode="numeric" disabled={signed} hint={signed ? t.form.signedLine : t.form.quantityHint} />
      {(isThing(service || null) || owner) && <NameField id="line-who" label={all.supply.form.who} value={who} onChange={setWho} names={names} />}
      <Field id="line-planned" label={t.form.planned} value={planned} onChange={setPlanned} inputMode="decimal" maxLength={16} hint={t.form.plannedHint} />
      <Field id="line-category" label={t.form.category} value={category} onChange={setCategory} maxLength={60} placeholder={t.form.categoryPlaceholder} hint={t.form.categoryHint} known={categories} />
      <MomentPicker label={t.form.moments} hint={t.form.momentsHint} moments={momentChoices(budget, line?.moment_ids ?? [])} picked={momentIds} onChange={setMomentIds} />
      {onRemove && !signed && <RemoveLink label={t.form.removeLine} question={t.form.removeLineAsk(line?.name ?? "", offers)} onRemove={onRemove} />}
    </FormSheet>
  );
}

/** One tick when the quote is without tax. Then the rate, and what it comes to
 *  before anything is saved. */
function TaxField({ excl, onExcl, rate, onRate, amount, count }: {
  excl: boolean; onExcl: (excl: boolean) => void; rate: string; onRate: (rate: string) => void;
  /** The price as typed, and how many pieces it is for. */
  amount: number | null | undefined; count: number;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const known = parseRate(rate);
  const before = typeof amount === "number" ? Math.round(amount * 100) * count : null;
  const after = before !== null && known !== undefined ? addTax(before, known) : null;
  return (
    <div className="ds-form-field">
      <label className="ds-check-line">
        <input type="checkbox" checked={excl} onChange={(e) => onExcl(e.target.checked)} />
        <span>{t.form.exclTax}</span>
      </label>
      {excl && (
        <div style={{ marginTop: 10 }}>
          <Field id="quote-tax" label={t.form.taxRate} value={rate} onChange={onRate} inputMode="decimal" maxLength={6} />
          <div className="ds-chips is-quiet is-wrap" role="group" aria-label={t.form.taxRates}>
            {TAX_RATES.map((r) => (
              <button key={r} type="button" className="ds-chip" aria-pressed={known === r} onClick={() => onRate(asText(r, locale))}>{percent(r, locale)}</button>
            ))}
          </div>
          <p className="ds-num" role="status" style={{ margin: "0 2px", fontSize: 14.5, fontWeight: 600 }}>
            {after !== null && before !== null && t.form.withTax(price(after, locale), price(after - before, locale), count)}
          </p>
        </div>
      )}
    </div>
  );
}

/** Adds a vendor's offer, with or without a price yet, or edits one. From a
 *  line's page that line is always covered (`fixed`); others can join it.
 *  `home`: the couple's own offer, a cost of materials and who makes it. */
export function QuoteForm({ budget, quote, fixed, supplier: from, home = quote?.home_made ?? false, paid = false, onSave, onRemove, onClose }: {
  budget: Budget; quote?: BudgetQuote; fixed?: BudgetLine; supplier?: BudgetSupplier; home?: boolean;
  /** Something was paid for it: it is not deleted before that payment. */
  paid?: boolean;
  onSave: (draft: QuoteDraft) => void; onRemove?: () => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const { suppliers } = budget;
  const mine = from ?? suppliers.find((s) => s.id === quote?.supplier_id);
  const [supplier, setSupplier] = useState(mine?.name ?? "");
  const [madeBy, setMadeBy] = useState(quote ? (quote.made_by ?? "") : (fixed?.handled_by ?? ""));
  const [picked, setPicked] = useState<string[]>(quote?.line_ids ?? (fixed ? [fixed.id] : []));
  const [amount, setAmount] = useState(asText(quote?.price_excl_tax ?? quote?.unit_price, locale));
  // Null until said: an offer keeps what it was typed as, a new one follows the
  // vendor's last. The amount stays as typed; only its meaning changes.
  const [exclSaid, setExclSaid] = useState<boolean | null>(null);
  const [rateSaid, setRateSaid] = useState<string | null>(null);
  const [each, setEach] = useState(quote ? !quote.is_flat : false);
  const [sourcing, setSourcing] = useState<Sourcing | null>(quote?.sourcing ?? null);
  const [toConfirm, setToConfirm] = useState(quote?.to_confirm ?? false);
  // Null until typed: the fee shown is then the one known for this supplier.
  const [fee, setFee] = useState<string | null>(null);
  const [name, setName] = useState(quote?.name ?? "");
  const [included, setIncluded] = useState((quote?.included ?? []).join("\n"));
  const [options, setOptions] = useState((quote?.options ?? []).join("\n"));
  const [note, setNote] = useState(quote?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const known = findSupplier(suppliers, supplier);
  const feeText = fee ?? asText(known?.delivery_fee, locale);
  const usual = quote ? quote.tax_rate : usualTaxRate(budget, known?.id);
  const excl = !home && (exclSaid ?? usual !== null);
  const rateText = rateSaid ?? asText(usual ?? TAX_RATES[0], locale);
  const lines = budget.lines.filter((l) => picked.includes(l.id));
  const others = budget.lines.filter((l) => l.id !== fixed?.id);
  const many = lines.length > 1;
  // A price each only means something for one line counted in pieces.
  const canBeEach = lines.length === 1 && lines[0].quantity > 1;
  const isEach = canBeEach && each;

  // Asked up front for things only; for a service it waits in the details.
  const things = lines.some((l) => isThing(l.service));
  const rentOrBuy = <SourcingField value={sourcing} onChange={setSourcing} />;

  const submit = () => {
    const typed = parsePrice(amount);
    const rate = parseRate(rateText);
    if (excl && rate === undefined) return setError(t.form.badRate);
    const taxed = excl && typeof typed === "number" && rate !== undefined;
    const unit_price = taxed ? priceWithTax(typed, rate) : typed;
    const delivery_fee = home ? null : parsePrice(feeText);
    if (!home && !supplier.trim()) return setError(t.form.needSupplier);
    if (!lines.length) return setError(t.form.needLines);
    if (unit_price === undefined || delivery_fee === undefined || (unit_price !== null && unit_price >= 100_000_000)) return setError(t.form.badPrice);
    onSave({
      supplier: home ? null : supplier, made_by: madeBy.trim() || null, sourcing: home ? null : sourcing, unit_price, price_excl_tax: taxed ? typed : null, tax_rate: taxed ? rate : null, delivery_fee, is_flat: !isEach, to_confirm: toConfirm, line_ids: lines.map((l) => l.id),
      name: name.trim() || null, included: items(included), options: items(options), note: note.trim() || null,
    });
  };

  const covers = (
    <>
      <p className="ds-hint" style={{ marginBottom: 10 }}>{home ? t.form.homeCoversHint : t.form.coversHint}</p>
      <ul role="list" className="ds-group ds-pick-list" aria-label={t.form.covers}>
        {others.map((l) => (
          <Tick
            key={l.id}
            label={l.name}
            sub={serviceOf(l.service) ? t.services[serviceOf(l.service)!] : undefined}
            checked={picked.includes(l.id)}
            onChange={(on) => setPicked(on ? [...picked, l.id] : picked.filter((id) => id !== l.id))}
          />
        ))}
      </ul>
    </>
  );

  return (
    <FormSheet title={home ? (quote ? t.form.homeEdit : t.form.homeNew) : quote ? t.form.quoteEdit : t.form.quoteNew} submit={quote ? t.form.save : t.form.quoteAdd} error={error} onSubmit={submit} onClose={onClose}>
      {home ? (
        <Field id="quote-maker" label={t.form.homeWho} value={madeBy} onChange={setMadeBy} maxLength={80} placeholder={t.form.homeWhoPlaceholder} />
      ) : from ? (
        <p className="ds-row-title" style={{ margin: "0 2px 18px" }}>{from.name}</p>
      ) : (
        <Field
          id="quote-supplier" label={t.form.supplier} value={supplier} onChange={setSupplier} maxLength={80} placeholder={t.form.supplierPlaceholder}
          known={suppliers.map((s) => s.name)}
        />
      )}
      {!fixed && (
        <div className="ds-form-field">
          <p className="ds-label">{t.form.covers}</p>
          {covers}
        </div>
      )}
      {canBeEach && (
        <div className="ds-segments" role="group" aria-label={t.form.priceKind} style={{ marginBottom: 14 }}>
          <button type="button" aria-pressed={!each} onClick={() => setEach(false)}>{t.form.whole}</button>
          <button type="button" aria-pressed={each} onClick={() => setEach(true)}>{t.form.each}</button>
        </div>
      )}
      <Field id="quote-price" label={home ? (isEach ? t.form.homePriceEach : t.form.homePrice) : t.form.priceLabel(many ? "package" : isEach ? "each" : "whole", excl)} value={amount} onChange={setAmount} inputMode="decimal" maxLength={16} hint={home ? t.form.homePriceHint : t.form.priceHint} />
      {!home && (
        <TaxField
          excl={excl} onExcl={setExclSaid} rate={rateText} onRate={setRateSaid}
          amount={parsePrice(amount)} count={isEach ? lines[0].quantity : 1}
        />
      )}
      {!home && things && rentOrBuy}
      {fixed && others.length > 0 && (
        <details className="ds-more" open={quote ? isPackage(quote) : undefined}>
          <summary>{many ? t.form.coversCount(lines.length) : home ? t.form.homeCoversMore : t.form.coversMore}</summary>
          {covers}
        </details>
      )}
      {home ? (
        <Field id="quote-note" label={t.form.note} value={note} onChange={setNote} maxLength={200} />
      ) : (
        <details className="ds-more" open={!!quote || undefined}>
          <summary>{t.form.details}</summary>
          <Field id="quote-name" label={t.form.offerName} value={name} onChange={setName} maxLength={80} placeholder={t.form.offerNamePlaceholder} />
          {!things && rentOrBuy}
          <ItemsField id="quote-included" label={t.included} value={included} onChange={setIncluded} />
          <ItemsField id="quote-options" label={t.form.optionsLabel} value={options} onChange={setOptions} />
          <ul role="list" className="ds-group" style={{ marginBottom: 18 }}>
            <Tick label={t.form.toConfirm} sub={t.form.toConfirmSub} checked={toConfirm} onChange={setToConfirm} />
          </ul>
          <Field id="quote-delivery" label={t.form.deliveryFee} value={feeText} onChange={setFee} inputMode="decimal" maxLength={16} hint={excl ? `${t.form.deliveryHint} ${t.form.deliveryTaxed}` : t.form.deliveryHint} />
          <Field id="quote-note" label={t.form.note} value={note} onChange={setNote} maxLength={200} placeholder={t.form.notePlaceholder} />
        </details>
      )}
      {onRemove && (paid ? <p className="ds-hint">{all.payments.paidFirst}</p> : <button type="button" className="ds-link is-danger" onClick={onRemove}>{t.form.removeQuote}</button>)}
    </FormSheet>
  );
}

/** Adds a vendor before any quote, or edits one: name, what they do, then
 *  place, website, the couple's note and delivery. */
export function SupplierForm({ suppliers, supplier, offers = 0, signed = false, payments = 0, paid = false, onSave, onRemove, onClose }: {
  suppliers: BudgetSupplier[]; supplier?: BudgetSupplier; offers?: number; signed?: boolean;
  /** Payments written down with them, and whether one is made: money paid is
   *  not erased with a vendor. */
  payments?: number; paid?: boolean;
  onSave: (draft: SupplierDraft) => void; onRemove?: () => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const v = all.vendorPage;
  const [name, setName] = useState(supplier?.name ?? "");
  const [services, setServices] = useState<string[]>(supplier?.services ?? []);
  const [fee, setFee] = useState(asText(supplier?.delivery_fee, locale));
  const [place, setPlace] = useState(supplier?.place ?? "");
  const [website, setWebsite] = useState(supplier?.website ?? "");
  const [note, setNote] = useState(supplier?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const delivery_fee = parsePrice(fee);
    if (!name.trim()) return setError(t.form.needSupplier);
    if ((findSupplier(suppliers, name)?.id ?? supplier?.id) !== supplier?.id) return setError(t.form.supplierTwice);
    if (delivery_fee === undefined) return setError(t.form.badPrice);
    if (website.trim() && !websiteUrl(website)) return setError(v.badWebsite);
    onSave({ name: name.trim(), services, delivery_fee, place: place.trim() || null, website: website.trim() || null, note: note.trim() || null });
  };

  return (
    <FormSheet title={supplier ? t.form.supplierEdit : t.form.supplierNew} submit={supplier ? t.form.save : t.form.quoteAdd} error={error} onSubmit={submit} onClose={onClose}>
      <Field id="supplier-name" label={t.form.supplier} value={name} onChange={setName} maxLength={80} placeholder={t.form.supplierPlaceholder} />
      <div className="ds-form-field">
        <p className="ds-label" id="supplier-services">{t.form.supplierServices}</p>
        <div role="group" aria-labelledby="supplier-services" aria-describedby="supplier-services-hint" className="ds-chips is-wrap">
          {SERVICES.map((s) => (
            <button
              key={s}
              type="button"
              className="ds-chip"
              aria-pressed={services.includes(s)}
              onClick={() => setServices(services.includes(s) ? services.filter((o) => o !== s) : [...services, s])}
            >
              {t.services[s]}
            </button>
          ))}
        </div>
        <p className="ds-hint" id="supplier-services-hint">{t.form.supplierServicesHint}</p>
      </div>
      <details className="ds-more" open={!!supplier || undefined}>
        <summary>{v.more}</summary>
        <Field id="supplier-place" label={v.place} value={place} onChange={setPlace} maxLength={120} placeholder={v.placePlaceholder} />
        <Field id="supplier-website" label={v.website} value={website} onChange={setWebsite} maxLength={300} inputMode="url" placeholder={v.websitePlaceholder} />
        <div className="ds-form-field">
          <label className="ds-label" htmlFor="supplier-note">{v.noteLabel}</label>
          <textarea id="supplier-note" rows={3} maxLength={2000} value={note} placeholder={v.notePlaceholder} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Field id="supplier-delivery" label={t.form.deliveryFee} value={fee} onChange={setFee} inputMode="decimal" maxLength={16} hint={t.form.deliveryHint} />
      </details>
      {onRemove && !signed && (paid
        ? <p className="ds-hint">{v.paidFirst}</p>
        : <RemoveLink label={t.form.removeSupplier} question={v.removeAsk(supplier?.name ?? "", offers, payments)} onRemove={onRemove} />)}
    </FormSheet>
  );
}
