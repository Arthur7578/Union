"use client";

import React, { useState } from "react";
import { findSupplier, parsePrice, type BudgetLine, type BudgetQuote, type BudgetSupplier } from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { useLocale } from "@/lib/i18n/client";
import type { QuoteDraft } from "@/lib/useBudget";

const asText = (value: number | null | undefined, locale: string) =>
  value === null || value === undefined ? "" : locale === "fr" ? String(value).replace(".", ",") : String(value);

function Field({ id, label, hint, value, onChange, known = [], ...input }: {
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

function Tick({ label, sub, checked, onChange }: { label: string; sub: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <li>
      <label className="ds-choice" style={{ margin: 0 }}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{label}</span>
          <span className="ds-row-sub">{sub}</span>
        </span>
      </label>
    </li>
  );
}

function FormSheet({ title, submit, error, onSubmit, onClose, children }: {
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

export type LineDraft = Pick<BudgetLine, "name" | "category" | "quantity">;

/** Adds a line, or edits one. Nothing changes before the button. */
export function LineForm({ line, quotes = 0, categories, onSave, onRemove, onClose }: {
  line?: BudgetLine; quotes?: number; categories: string[];
  onSave: (draft: LineDraft) => void; onRemove?: () => void; onClose: () => void;
}) {
  const t = useLocale().t.budget;
  const [name, setName] = useState(line?.name ?? "");
  const [category, setCategory] = useState(line?.category ?? "");
  const [quantity, setQuantity] = useState(String(line?.quantity ?? 1));
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const signed = !!line?.signed_at;

  const submit = () => {
    const count = /^\d{1,4}$/.test(quantity.trim()) ? Number(quantity) : 0;
    if (!name.trim()) return setError(t.form.needName);
    if (count < 1) return setError(t.form.needQuantity);
    // A category typed with other capitals is still the same category.
    const typed = category.trim();
    const same = categories.find((c) => c.toLowerCase() === typed.toLowerCase());
    onSave({ name: name.trim(), category: same ?? (typed || null), quantity: count });
  };

  return (
    <FormSheet title={line ? t.form.lineEdit : t.form.lineNew} submit={line ? t.form.save : t.form.lineAdd} error={error} onSubmit={submit} onClose={onClose}>
      <Field id="line-name" label={t.form.name} value={name} onChange={setName} maxLength={80} placeholder={t.form.namePlaceholder} />
      <Field id="line-quantity" label={t.quantity} value={quantity} onChange={setQuantity} maxLength={4} inputMode="numeric" disabled={signed} hint={signed ? t.form.signedLine : undefined} />
      <Field id="line-category" label={t.form.category} value={category} onChange={setCategory} maxLength={60} placeholder={t.form.categoryPlaceholder} known={categories} />
      {onRemove && !signed && (asking ? (
        <div className="ds-note" role="alert">
          <div>{t.form.removeLineAsk(line?.name ?? "", quotes)}</div>
          <button type="button" className="ds-link is-danger" onClick={onRemove}>{t.form.remove}</button>
          <button type="button" className="ds-link" onClick={() => setAsking(false)}>{t.cancel}</button>
        </div>
      ) : (
        <button type="button" className="ds-link is-danger" onClick={() => setAsking(true)}>{t.form.removeLine}</button>
      ))}
    </FormSheet>
  );
}

/** Adds a supplier's quote to a line, or edits one. */
export function QuoteForm({ quote, suppliers, taken, onSave, onRemove, onClose }: {
  quote?: BudgetQuote; suppliers: BudgetSupplier[];
  /** Suppliers who already have another quote on this line. */
  taken: string[];
  onSave: (draft: QuoteDraft) => void; onRemove?: () => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const mine = suppliers.find((s) => s.id === quote?.supplier_id);
  const [supplier, setSupplier] = useState(mine?.name ?? "");
  const [unit, setUnit] = useState(asText(quote?.unit_price, locale));
  const [flat, setFlat] = useState(quote?.is_flat ?? false);
  const [toConfirm, setToConfirm] = useState(quote?.to_confirm ?? false);
  // Null until typed: the fee shown is then the one known for this supplier.
  const [fee, setFee] = useState<string | null>(null);
  const [note, setNote] = useState(quote?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const known = findSupplier(suppliers, supplier);
  const feeText = fee ?? asText(known?.delivery_fee, locale);

  const submit = () => {
    const unit_price = parsePrice(unit);
    const delivery_fee = parsePrice(feeText);
    if (!supplier.trim()) return setError(t.form.needSupplier);
    if (known && taken.includes(known.id)) return setError(t.form.twice);
    if (unit_price === undefined || delivery_fee === undefined) return setError(t.form.badPrice);
    onSave({ supplier, unit_price, is_flat: flat, to_confirm: toConfirm, delivery_fee, note: note.trim() || null });
  };

  return (
    <FormSheet title={quote ? t.form.quoteEdit : t.form.quoteNew} submit={quote ? t.form.save : t.form.quoteAdd} error={error} onSubmit={submit} onClose={onClose}>
      <Field
        id="quote-supplier" label={t.form.supplier} value={supplier} onChange={setSupplier} maxLength={80} placeholder={t.form.supplierPlaceholder}
        known={suppliers.filter((s) => !taken.includes(s.id)).map((s) => s.name)}
      />
      <Field id="quote-price" label={flat ? t.form.wholePrice : t.form.unitPrice} value={unit} onChange={setUnit} inputMode="decimal" maxLength={16} hint={t.form.priceHint} />
      <ul role="list" className="ds-group" style={{ marginBottom: 18 }}>
        <Tick label={t.form.isFlat} sub={t.form.isFlatSub} checked={flat} onChange={setFlat} />
        <Tick label={t.form.toConfirm} sub={t.form.toConfirmSub} checked={toConfirm} onChange={setToConfirm} />
      </ul>
      <Field id="quote-delivery" label={t.form.deliveryFee} value={feeText} onChange={setFee} inputMode="decimal" maxLength={16} hint={t.form.deliveryHint} />
      <Field id="quote-note" label={t.form.note} value={note} onChange={setNote} maxLength={200} placeholder={t.form.notePlaceholder} />
      {onRemove && <button type="button" className="ds-link is-danger" onClick={onRemove}>{t.form.removeQuote}</button>}
    </FormSheet>
  );
}

/** What one supplier charges for delivery, for all their lines. */
export function DeliveryForm({ supplier, onSave, onClose }: { supplier: BudgetSupplier; onSave: (fee: number | null) => void; onClose: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const [fee, setFee] = useState(asText(supplier.delivery_fee, locale));
  const [error, setError] = useState<string | null>(null);
  return (
    <FormSheet
      title={t.form.deliveryTitle(supplier.name)}
      submit={t.form.save}
      error={error}
      onClose={onClose}
      onSubmit={() => {
        const value = parsePrice(fee);
        if (value === undefined) return setError(t.form.badPrice);
        onSave(value);
      }}
    >
      <Field id="supplier-delivery" label={t.form.deliveryFee} value={fee} onChange={setFee} inputMode="decimal" maxLength={16} hint={t.form.deliveryHint} />
    </FormSheet>
  );
}
