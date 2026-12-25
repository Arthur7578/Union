"use client";

import React, { useState } from "react";
import { groupLines, momentChoices, parsePrice, targetStatus, themeStatus, type Budget, type BudgetCategory } from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { ChevronRight } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import { asText, Field, FormSheet, MomentPicker, RemoveLink, Tick } from "./forms";
import { useMoney, useWho } from "./ui";

/** The target against the forecast, and what of it has no use yet. */
export function TargetStatus({ budget, onEdit }: { budget: Budget; onEdit: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const { euros, range } = useMoney();
  const status = targetStatus(budget);
  if (!status) return <button type="button" className="ds-link" onClick={onEdit}>{t.targetSet}</button>;
  const { targetCents, marginLowCents: low, marginHighCents: high, unallottedCents } = status;
  const known = targetCents - high > 0;
  return (
    <div style={{ borderTop: "1px solid var(--ds-line)", marginTop: 14, paddingTop: 2 }}>
      <dl className="ds-bill ds-num" style={{ borderTop: "none", gap: 8 }}>
        <div>
          <dt>{t.target}</dt>
          <dd className="ds-row-title">{price(targetCents, locale)}</dd>
        </div>
        {known && (low >= 0 && high > 0 ? (
          <div>
            <dt>{t.targetMargin}</dt>
            <dd className="ds-row-title">{range(low, high)}</dd>
          </div>
        ) : high <= 0 && low < 0 && (
          <div>
            <dt className="ds-warn">{t.targetOver}</dt>
            <dd className="ds-row-title ds-warn">{range(-high, -low)}</dd>
          </div>
        ))}
        {unallottedCents !== 0 && (
          <div>
            <dt>{unallottedCents > 0 ? t.unallotted : t.overAllotted}</dt>
            <dd className="ds-row-title">{price(Math.abs(unallottedCents), locale)}</dd>
          </div>
        )}
      </dl>
      {known && low < 0 && high > 0 && <p className="ds-warn ds-num" style={{ margin: "8px 0 0" }}>{t.targetBetween(euros(-low), euros(high))}</p>}
      {known && low === 0 && high === 0 && <p className="ds-hint" style={{ marginInline: 0 }}>{t.targetExact}</p>}
      <button type="button" className="ds-link" onClick={onEdit}>{t.targetEdit}</button>
    </div>
  );
}

export function TargetForm({ target, onSave, onClose }: { target: number | null; onSave: (target: number | null) => void; onClose: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const [amount, setAmount] = useState(asText(target, locale));
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const value = parsePrice(amount);
    if (value === undefined) return setError(t.form.badPrice);
    onSave(value);
  };
  return (
    <FormSheet title={t.target} submit={t.form.save} error={error} onSubmit={submit} onClose={onClose}>
      <Field id="budget-target" label={t.form.targetAmount} value={amount} onChange={setAmount} inputMode="decimal" maxLength={16} hint={t.form.targetHint} />
    </FormSheet>
  );
}

/** A theme's envelope against its lines, under its name. */
export function ThemeEnvelope({ budget, name }: { budget: Budget; name: string }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const whoOf = useWho();
  const { euros, range } = useMoney();
  const { envelopeCents, complete, lowCents, highCents, packages, pooled } = themeStatus(budget, name);
  if (envelopeCents === null) return null;
  const over = lowCents > envelopeCents;
  const left = range(Math.max(0, envelopeCents - highCents), envelopeCents - lowCents);
  const where = over
    ? t.envelopeOver(range(lowCents - envelopeCents, highCents - envelopeCents))
    : highCents > envelopeCents
      ? t.envelopeMayOver(euros(highCents - envelopeCents))
      : highCents === envelopeCents && lowCents === highCents ? "" : complete ? t.envelopeUnused(left) : t.envelopeLeft(left);
  return (
    <>
      <span className="ds-num" style={{ display: "block", fontSize: 14.5, fontWeight: 600 }}>
        {t.envelopeOf(range(lowCents, highCents), price(envelopeCents, locale))}
        {where && <span className={highCents > envelopeCents ? "ds-warn" : undefined}>, {where}</span>}
      </span>
      {complete && <span className="ds-row-sub">{t.complete}</span>}
      {pooled.length > 0 && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.pooledWith(pooled.join(", "))}</span>}
      {packages.map((offer) => (
        <span key={offer.quote.id} className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>
          {t.packAcross(
            whoOf(offer),
            price(offer.cents ?? 0, locale),
            [...new Set(offer.lines.filter((l) => l.category !== name).map((l) => l.category ?? t.outsideThemes))].join(", "),
          )}
        </span>
      ))}
    </>
  );
}

const KEEP = "keep";
const NONE = "none";
const NEW = "new";

/** Every theme, to rename, delete or add, whatever the lines are grouped by. */
export function ThemesSheet({ budget, onTheme, onClose }: { budget: Budget; onTheme: (name: string | null) => void; onClose: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  return (
    <DsSheet
      title={t.manageThemes} closeLabel={t.close} onClose={onClose}
      footer={<button type="button" className="ds-btn" onClick={() => onTheme(null)}>{t.addTheme}</button>}
    >
      <p className="ds-quiet" style={{ marginTop: 0 }}>{t.themesHint}</p>
      <ul role="list" className="ds-group">
        {budget.categories.map((c) => (
          <li key={c.name}>
            <button type="button" className="ds-row" onClick={() => onTheme(c.name)}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{c.name}</span>
                <span className="ds-row-sub ds-num">
                  {t.themeLine(budget.lines.filter((l) => l.category === c.name).length, c.planned_amount === null ? null : price(Math.round(c.planned_amount * 100), locale))}
                </span>
              </span>
              <span className="ds-chev"><ChevronRight size={18} /></span>
            </button>
          </li>
        ))}
      </ul>
    </DsSheet>
  );
}

/** Adds a theme, or edits one: its name, its envelope, whether it is all in. */
export function ThemeForm({ budget, theme, onSave, onRemove, onClose }: {
  budget: Budget; theme?: BudgetCategory; onSave: (theme: BudgetCategory) => void; onRemove?: (to: string | null) => void; onClose: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const [name, setName] = useState(theme?.name ?? "");
  const [envelope, setEnvelope] = useState(asText(theme?.planned_amount, locale));
  // Where its lines go when it is deleted: a theme behind "=", or none.
  const [to, setTo] = useState(NONE);
  const [complete, setComplete] = useState(theme?.complete ?? false);
  const [error, setError] = useState<string | null>(null);
  const taken = (n: string) => budget.categories.some((c) => c.name !== theme?.name && c.name.toLowerCase() === n.trim().toLowerCase());

  const lines = theme ? budget.lines.filter((l) => l.category === theme.name).length : 0;
  const others = budget.categories.filter((c) => c.name !== theme?.name);

  const submit = () => {
    const planned_amount = parsePrice(envelope);
    if (!name.trim()) return setError(t.form.needTheme);
    if (taken(name)) return setError(t.form.themeTwice);
    if (planned_amount === undefined) return setError(t.form.badPrice);
    onSave({ name: name.trim(), planned_amount, complete });
  };

  return (
    <FormSheet title={theme ? t.form.themeEdit : t.form.themeNew} submit={theme ? t.form.save : t.form.themeAdd} error={error} onSubmit={submit} onClose={onClose}>
      <Field
        id="theme-name" label={t.form.name} value={name} onChange={setName} maxLength={60} placeholder={t.form.categoryPlaceholder}
        known={theme ? [] : t.form.themeSuggestions.filter((s) => !taken(s))}
      />
      <Field id="theme-envelope" label={t.form.envelope} value={envelope} onChange={setEnvelope} inputMode="decimal" maxLength={16} hint={t.form.envelopeHint} />
      {theme && (
        <ul role="list" className="ds-group" style={{ marginBottom: 18 }}>
          <Tick label={t.complete} sub={t.form.completeSub} checked={complete} onChange={setComplete} />
        </ul>
      )}
      {onRemove && theme && (
        <RemoveLink label={t.form.removeTheme} question={t.form.removeThemeAsk(theme.name, lines)} onRemove={() => onRemove(to === NONE ? null : to.slice(1))}>
          {theme.planned_amount !== null && <div>{t.form.removeThemeEnvelope(price(Math.round(theme.planned_amount * 100), locale))}</div>}
          {lines > 0 && others.length > 0 && (
            <div className="ds-form-field" style={{ flexBasis: "100%", margin: "10px 0 2px" }}>
              <label className="ds-label" htmlFor="theme-remove-to">{t.form.removeThemeTo}</label>
              <select id="theme-remove-to" value={to} onChange={(e) => setTo(e.target.value)}>
                <option value={NONE}>{t.noCategory}</option>
                {others.map((c) => <option key={c.name} value={`=${c.name}`}>{c.name}</option>)}
              </select>
            </div>
          )}
        </RemoveLink>
      )}
    </FormSheet>
  );
}

/** Moves several lines at once: to a theme, to moments, or both. */
export function SortForm({ budget, onSave, onClose }: {
  budget: Budget; onSave: (lineIds: string[], category: string | null | undefined, momentIds: string[]) => void; onClose: () => void;
}) {
  const t = useLocale().t.budget;
  const [picked, setPicked] = useState<string[]>([]);
  // The themes are free text: their options carry a prefix, so none can pass
  // for one of the three others.
  const [theme, setTheme] = useState(KEEP);
  const [fresh, setFresh] = useState("");
  const [momentIds, setMomentIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const groups = groupLines(budget, "category").filter((g) => g.lines.length);
  const toggle = (ids: string[], on: boolean) => setPicked(on ? [...new Set([...picked, ...ids])] : picked.filter((id) => !ids.includes(id)));

  const submit = () => {
    if (!picked.length) return setError(t.form.needLines);
    if (theme === NEW && !fresh.trim()) return setError(t.form.needTheme);
    if (theme === KEEP && !momentIds.length) return setError(t.form.needSort);
    onSave(picked, theme === KEEP ? undefined : theme === NONE ? null : theme === NEW ? fresh.trim() : theme.slice(1), momentIds);
  };

  return (
    <FormSheet title={t.form.sortTitle} submit={t.form.sortSave(picked.length)} error={error} onSubmit={submit} onClose={onClose}>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="sort-theme">{t.form.sortTheme}</label>
        <select id="sort-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value={KEEP}>{t.form.sortKeep}</option>
          {budget.categories.map((c) => <option key={c.name} value={`=${c.name}`}>{c.name}</option>)}
          <option value={NEW}>{t.form.sortNew}</option>
          <option value={NONE}>{t.form.sortNone}</option>
        </select>
      </div>
      {theme === NEW && (
        <Field
          id="sort-new" label={t.form.sortNewName} value={fresh} onChange={setFresh} maxLength={60} placeholder={t.form.categoryPlaceholder}
          known={t.form.themeSuggestions.filter((s) => !budget.categories.some((c) => c.name.toLowerCase() === s.toLowerCase()))}
        />
      )}
      <MomentPicker label={t.form.sortMoments} moments={momentChoices(budget, [])} picked={momentIds} onChange={setMomentIds} />
      <p className="ds-label">{t.form.sortLines}</p>
      {groups.map(({ key, lines }) => {
        const name = key ?? t.noCategory;
        const ids = lines.map((l) => l.id);
        return (
          <ul key={key === null ? "" : `=${key}`} role="list" className="ds-group" aria-label={name} style={{ marginBottom: 14 }}>
            {lines.length > 1 && <Tick label={t.form.sortAll(name)} checked={ids.every((id) => picked.includes(id))} onChange={(on) => toggle(ids, on)} />}
            {lines.map((l) => (
              <Tick key={l.id} label={l.name} sub={lines.length > 1 ? undefined : name} checked={picked.includes(l.id)} onChange={(on) => toggle([l.id], on)} />
            ))}
          </ul>
        );
      })}
    </FormSheet>
  );
}
