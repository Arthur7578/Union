"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import {
  DAY_PARTS, MOMENT_VISIBILITIES, isDayPart, isLocaleKey, isStep, isTextEmpty, minutesBetween, momentEnd, resolveText,
  setTextForLocale, textForLocale, timeChanged, timelineDays, weddingDateText, type LocalizedText, type Wedding,
} from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { ContactList } from "@/components/budget/contacts";
import { useLocale } from "@/lib/i18n/client";
import { dayLabel } from "@/lib/dateLabels";
import { newMoment, type EditableMoment } from "@/lib/momentsData";
import { newId, OtherLanguages } from "../../guests/page-content/fields";
import type { Timeline } from "./useTimeline";

/** The language a moment is written in here: the reader's, unless its title
 *  exists only in another one. */
function writingLocale(title: LocalizedText, locale: string): string {
  return title[locale] ? locale : (Object.keys(title).find(isLocaleKey) ?? locale);
}

/** Adds a moment (`moment` null, for organisers only until said otherwise) or
 *  edits one. Nothing can be typed while it saves, so nothing typed is lost. */
export function MomentSheet({ moment, day, forStep, wedding, timeline, onSaved, onClose }: {
  moment: EditableMoment | null;
  /** The day a new moment starts on. */
  day: string;
  /** The step a new moment is added to. */
  forStep?: string;
  wedding: Wedding;
  timeline: Timeline;
  onSaved: (moment: EditableMoment) => void;
  onClose: () => void;
}) {
  const { t: dict, locale: uiLocale } = useLocale();
  const t = dict.timeline.form;
  const id = useId();
  const [start] = useState<EditableMoment>(() => moment ?? newMoment(newId(), "organisers", day));
  const [draft, setDraft] = useState(start);
  const contacts = timeline.contacts.filter((c) => c.supplier_id === draft.supplier_id);
  // Typed as a time, stored as a duration: moving the start keeps the end typed here.
  const [firstEnd] = useState(() => momentEnd(start.starts_at, start.duration_minutes)?.time ?? "");
  const [end, setEnd] = useState(firstEnd);
  const [locale] = useState(() => writingLocale(start.title, uiLocale));
  const mine = timeline.links.filter((l) => l.moment_id === start.id);
  const [firstSteps] = useState<string[]>(() => (moment ? mine.map((l) => l.step_id) : forStep ? [forStep] : []));
  const [stepIds, setStepIds] = useState(firstSteps);
  const [asking, setAsking] = useState<"leave" | "remove" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<EditableMoment>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };
  const next: EditableMoment = draft.day_part
    ? { ...draft, starts_at: "", duration_minutes: null }
    : { ...draft, duration_minutes: end ? minutesBetween(draft.starts_at, end) : null };
  const forGuests = draft.visibility === "guests";
  const changed = JSON.stringify(draft) !== JSON.stringify(start) || end !== firstEnd || [...stepIds].sort().join() !== [...firstSteps].sort().join();

  const step = isStep(next);
  const steps = (timeline.moments ?? []).filter((m) => m.id !== start.id && isStep(m));
  const severalDays = new Set(steps.map((m) => m.day)).size > 1;
  // What this step's change means for the actions that serve it.
  const linked = timeline.links.filter((l) => l.step_id === start.id).length;
  const linkedNote = !moment || !linked ? null : !step ? t.unlinks(linked) : timeChanged(moment, next) ? t.willReview(linked) : null;
  const movedSteps = mine
    .filter((l) => l.to_review && !step)
    .map((l) => resolveText(steps.find((m) => m.id === l.step_id)?.title, uiLocale))
    .filter((title): title is string => !!title);

  // What this does to the dates guests read.
  const others = (timeline.moments ?? []).filter((m) => m.id !== start.id);
  const datesOf = (moments: EditableMoment[]) => {
    const days = timelineDays(moments);
    return weddingDateText(days.first_day, days.last_day, uiLocale)?.short ?? null;
  };
  const datesNow = datesOf(timeline.moments ?? []);
  const datesNext = datesOf(asking === "remove" ? others : [...others, next]);
  const datesNote =
    datesNext === datesNow || (!draft.day && asking !== "remove") ? null : datesNext ? t.newDates(datesNext) : t.noMoreDates;

  const run = async (change: () => Promise<void>, done: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await change();
    } catch (e) {
      console.error("Failed to save a moment:", e);
      setBusy(false);
      setAsking(null);
      setError(t.saveFailed);
      return;
    }
    done();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTextEmpty(draft.title)) return setError(t.titleMissing);
    if (!draft.day) return setError(t.dayMissing);
    if (!draft.day_part && end && !draft.starts_at) return setError(t.endNeedsStart);
    void run(() => timeline.save(moment, next, stepIds), () => onSaved(next));
  };
  const close = () => {
    if (busy) return;
    if (asking) setAsking(null);
    else if (changed) setAsking("leave");
    else onClose();
  };

  const text = (key: "title" | "place" | "note") => ({
    id: `${id}-${key}`,
    lang: locale,
    value: textForLocale(draft[key], locale),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [key]: setTextForLocale(draft[key], locale, e.target.value) }),
    "aria-describedby": forGuests && !isTextEmpty(draft[key]) ? `${id}-${key}-others` : undefined,
  });
  // Guests may read the other language, which is not written here.
  const otherLanguages = (key: "title" | "place" | "note") =>
    forGuests && <OtherLanguages id={`${id}-${key}-others`} value={draft[key]} locale={locale} className="ds-hint" />;
  const languages = Object.keys(draft.title).filter(isLocaleKey);
  const ends = momentEnd(next.starts_at, next.duration_minutes);

  return (
    <DsSheet
      title={moment ? t.editTitle : t.addTitle}
      closeLabel={t.close}
      onClose={close}
      footer={
        asking ? (
          <div role="alertdialog" aria-label={asking === "leave" ? t.leaveAsk : t.removeAsk}>
            <p style={{ margin: "0 2px 10px" }}>
              {asking === "leave" ? t.leaveAsk : start.visibility === "guests" ? t.removeAskGuests : t.removeAsk}
              {asking === "remove" && datesNote && ` ${datesNote}`}
              {asking === "remove" && linked > 0 && ` ${t.removeKeeps(linked)}`}
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="ds-btn is-ghost" disabled={busy} onClick={() => setAsking(null)}>{t.keep}</button>
              <button
                type="button"
                className="ds-btn is-ghost"
                style={{ color: "var(--ds-danger)" }}
                disabled={busy}
                onClick={asking === "leave" ? onClose : () => void run(() => timeline.remove(start.id), onClose)}
              >
                {asking === "leave" ? t.leave : t.removeConfirm}
              </button>
            </div>
          </div>
        ) : (
          <>
            {linkedNote && <p className="ds-hint" style={{ margin: "0 2px 10px" }} role="status">{linkedNote}</p>}
            {datesNote && <p className="ds-hint" style={{ margin: "0 2px 10px" }} role="status">{datesNote}</p>}
            {error && <p className="ds-error" style={{ margin: "0 2px 10px" }} role="alert">{error}</p>}
            <button type="submit" form={`${id}-form`} className="ds-btn" disabled={busy}>{busy ? t.saving : t.save}</button>
          </>
        )
      }
    >
      <form id={`${id}-form`} onSubmit={submit} noValidate>
        <fieldset className="ds-plain-fieldset" disabled={busy || asking !== null}>
          {movedSteps.length > 0 && (
            <div className="ds-note">
              <div>{t.review(movedSteps)}</div>
              <button type="button" className="ds-link" onClick={() => void timeline.reviewed(start.id).catch(() => setError(t.saveFailed))}>{t.reviewed}</button>
            </div>
          )}
          <div className="ds-form-field">
            <label className="ds-label" htmlFor={`${id}-title`}>{t.what}</label>
            <input type="text" maxLength={160} placeholder={resolveText(draft.title, locale) ?? t.whatPlaceholder} {...text("title")} />
            {(locale !== uiLocale || languages.length > 1) && (
              <p className="ds-hint">{t.writtenIn(dict.lang[locale as keyof typeof dict.lang] ?? locale)}</p>
            )}
            {otherLanguages("title")}
          </div>

          <div className="ds-form-field" role="group" aria-label={t.who}>
            <span className="ds-label" aria-hidden>{t.who}</span>
            <div className="ds-options">
              {MOMENT_VISIBILITIES.map((v) => (
                <button key={v} type="button" className="ds-option" aria-pressed={draft.visibility === v} onClick={() => set({ visibility: v })}>
                  {t[v]}
                  <small>{v === "guests" ? t.guestsSub : t.organisersSub}</small>
                </button>
              ))}
            </div>
            {forGuests && (
              <p className="ds-hint">
                {t.guestsRead} {t.moreForGuests} <Link
                  href="/guests/page-content?part=weekend"
                  className="ds-link"
                  style={{ fontSize: "inherit" }}
                  onClick={(e) => {
                    // Like closing: what is typed is not dropped without asking.
                    if (!changed) return;
                    e.preventDefault();
                    setAsking("leave");
                  }}
                >
                  {t.pageContent}
                </Link>.
              </p>
            )}
          </div>

          <div className="ds-pair">
            <div className="ds-form-field">
              <label className="ds-label" htmlFor={`${id}-day`}>{t.day}</label>
              <input id={`${id}-day`} type="date" value={draft.day} onChange={(e) => set({ day: e.target.value })} />
            </div>
            <div className="ds-form-field">
              <label className="ds-label" htmlFor={`${id}-when`}>{t.when}</label>
              <select id={`${id}-when`} value={draft.day_part ?? ""} onChange={(e) => set({ day_part: isDayPart(e.target.value) ? e.target.value : null })}>
                <option value="">{t.exactTime}</option>
                {DAY_PARTS.map((part) => <option key={part} value={part}>{dict.timeline.dayParts[part]}</option>)}
              </select>
            </div>
          </div>
          {!draft.day_part && (
            <div className="ds-form-field">
              <div className="ds-pair">
                <div>
                  <label className="ds-label" htmlFor={`${id}-start`}>{t.start}</label>
                  <input id={`${id}-start`} type="time" value={draft.starts_at} onChange={(e) => set({ starts_at: e.target.value })} />
                </div>
                <div>
                  <label className="ds-label" htmlFor={`${id}-end`}>{t.end}</label>
                  <input id={`${id}-end`} type="time" value={end} onChange={(e) => { setEnd(e.target.value); setError(null); }} />
                </div>
              </div>
              {ends?.nextDay && <p className="ds-hint">{t.endNextDay}</p>}
            </div>
          )}

          <div className="ds-form-field">
            <label className="ds-check-line">
              <input type="checkbox" checked={step} aria-describedby={`${id}-step-hint`} onChange={(e) => set({ is_step: e.target.checked })} />
              {t.step}
            </label>
            <p id={`${id}-step-hint`} className="ds-hint">{t.stepHint}</p>
          </div>
          {!step && (
            <div className="ds-form-field" role="group" aria-label={t.serves}>
              <span className="ds-label" aria-hidden>{t.serves}</span>
              {steps.length > 0 ? (
                <div className="ds-chips is-wrap" style={{ marginBottom: 0 }}>
                  {steps.map((m) => {
                    const on = stepIds.includes(m.id);
                    return (
                      <button key={m.id} type="button" className="ds-chip is-long" aria-pressed={on} onClick={() => { setStepIds(on ? stepIds.filter((x) => x !== m.id) : [...stepIds, m.id]); setError(null); }}>
                        {resolveText(m.title, uiLocale)}
                        {severalDays && <span style={{ fontWeight: 400 }}>{dayLabel(m.day, uiLocale).split(/[ ,]/)[0].toLowerCase()}</span>}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="ds-hint">{t.noSteps}</p>
              )}
            </div>
          )}

          <div className="ds-form-field">
            <label className="ds-label" htmlFor={`${id}-place`}>{t.where}</label>
            <input type="text" maxLength={200} placeholder={resolveText(draft.place, locale) ?? t.wherePlaceholder} {...text("place")} />
            {otherLanguages("place")}
          </div>
          {forGuests && (
            <div className="ds-form-field">
              <label className="ds-label" htmlFor={`${id}-note`}>{t.guestNote}</label>
              <textarea rows={2} placeholder={resolveText(draft.note, locale)} {...text("note")} />
              {otherLanguages("note")}
            </div>
          )}

          <div className="ds-form-field">
            <label className="ds-label" htmlFor={`${id}-vendor`}>{t.vendor}</label>
            {timeline.vendors.length > 0 ? (
              <>
                <select id={`${id}-vendor`} value={draft.supplier_id ?? ""} onChange={(e) => set({ supplier_id: e.target.value || null })} aria-describedby={`${id}-vendor-hint`}>
                  <option value="">{t.noVendor}</option>
                  {timeline.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                <p id={`${id}-vendor-hint`} className="ds-hint">{t.vendorHint}</p>
                {draft.supplier_id && (contacts.length ? (
                  <div style={{ marginTop: 10 }}><ContactList contacts={contacts} label={dict.vendorPage.contacts} /></div>
                ) : (
                  <p className="ds-hint">{dict.vendorPage.noContact}</p>
                ))}
              </>
            ) : (
              <p className="ds-hint">{t.noVendors}</p>
            )}
          </div>
          <div className="ds-form-field">
            <label className="ds-label" htmlFor={`${id}-responsible`}>{t.responsible}</label>
            <input id={`${id}-responsible`} type="text" maxLength={80} list={`${id}-people`} value={draft.responsible} placeholder={t.responsiblePlaceholder} onChange={(e) => set({ responsible: e.target.value })} />
            <datalist id={`${id}-people`}>
              {[wedding.partner_one, wedding.partner_two].filter(Boolean).map((name, i) => <option key={i} value={name!} />)}
            </datalist>
          </div>
          <div className="ds-form-field">
            <label className="ds-label" htmlFor={`${id}-team`}>{t.teamNote}</label>
            <textarea id={`${id}-team`} rows={3} maxLength={1000} value={draft.team_note} placeholder={t.teamNotePlaceholder} onChange={(e) => set({ team_note: e.target.value })} />
          </div>
          {moment && (
            <div style={{ textAlign: "center" }}>
              <button type="button" className="ds-link is-danger" style={{ minHeight: 44 }} onClick={() => setAsking("remove")}>{t.remove}</button>
            </div>
          )}
        </fieldset>
      </form>
    </DsSheet>
  );
}
