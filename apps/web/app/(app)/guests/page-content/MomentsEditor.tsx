"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { DAY_PARTS, MOMENT_ICONS, compareMomentTimes, isDayPart, isMomentIcon, isTextEmpty, lookDrawsMoments, programmeDays, weddingDateText, type GuestPageTemplate, type WeddingDays } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";
import { saveMoments } from "@/lib/guestPageData";
import { hasOrganiserDetails, newMoment, type EditableMoment } from "@/lib/momentsData";
import { useLookWords } from "../lookWords";
import { EditorCard, ItemBox, LocalizedField, MiniButton, newId, useSave } from "./fields";

/**
 * Le programme. Each moment has its own date, and the programme's first and
 * last days are the wedding's dates: nothing else sets them. Saving tells the
 * page, so the rest of the app shows the new range without a reload.
 */
export function MomentsEditor({
  weddingId,
  initial,
  locale,
  sourceLocale,
  onDaysChange,
  template,
}: {
  weddingId: string;
  initial: EditableMoment[];
  locale: string;
  sourceLocale: string;
  onDaysChange?: (days: WeddingDays) => void;
  /** The look guests see the page in: not all draw the moments. */
  template: GuestPageTemplate;
}) {
  const { t: dict, locale: uiLocale } = useLocale();
  const t = dict.guests.pageContent;
  const words = useLookWords();
  const [moments, setMoments] = useState<EditableMoment[]>(initial);
  // What the database holds, as far as this page knows: saving writes the difference.
  const [saved, setSaved] = useState<EditableMoment[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const { state, run } = useSave();
  // What guests see now: the saved programme's range, not unsaved edits.
  const [savedDays, setSavedDays] = useState<WeddingDays>(() => programmeDays(initial.filter((m) => m.day)));
  const baseId = useId();

  const range = weddingDateText(savedDays.first_day, savedDays.last_day, uiLocale)?.short;

  const set = (id: string, patch: Partial<EditableMoment>) =>
    setMoments((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const save = () => {
    if (moments.some((m) => isTextEmpty(m.title))) {
      setError(t.momentTitleMissing);
      return;
    }
    if (moments.some((m) => !m.day)) {
      setError(t.momentDayMissing);
      return;
    }
    setError(null);
    // Saved in reading order, the order guests see.
    const ordered = [...moments].sort(
      (a, b) => a.day.localeCompare(b.day) || compareMomentTimes(a, b),
    );
    run(async () => {
      await saveMoments(weddingId, ordered, saved, sourceLocale);
      // Shown in the saved order, but with what was typed since: a change made
      // while saving is not lost. A moment added meanwhile stays last.
      const place = new Map(ordered.map((m, i) => [m.id, i]));
      setMoments((now) => [...now].sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity) || 0));
      setSaved(ordered);
      const days = programmeDays(ordered);
      setSavedDays(days);
      onDaysChange?.(days);
    });
  };

  return (
    <EditorCard id="pc-weekend" title={t.weekendTitle} lead={t.weekendLead} state={state} error={error} onSave={save}>
      {moments.length === 0 ? <p style={{ fontSize: 13.5, margin: "0 0 12px" }}>{t.noMoments}</p> : null}
      {range ? (
        <p data-testid="programme-range" style={{ fontSize: 13.5, fontWeight: 600, margin: "0 0 12px" }}>
          {t.programmeRange(range)}
        </p>
      ) : null}
      {moments.map((m, i) => {
        const dayId = `${baseId}-day-${i}`;
        const whenId = `${baseId}-when-${i}`;
        const timeId = `${baseId}-time-${i}`;
        return (
          <ItemBox
            key={m.id}
            head={
              <>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  {m.title[locale] && typeof m.title[locale] === "string" ? (m.title[locale] as string) : `${t.momentTitleLabel} ${i + 1}`}
                </span>
                <MiniButton label={`${t.removeMoment} ${i + 1}`} onClick={() => setMoments((prev) => prev.filter((x) => x.id !== m.id))}>
                  ×
                </MiniButton>
              </>
            }
          >
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 0 }}>
              <div className="field" style={{ marginBottom: 14 }}>
                <label htmlFor={dayId}>{t.dayLabel}</label>
                <input id={dayId} type="date" value={m.day} onChange={(e) => set(m.id, { day: e.target.value })} />
              </div>
              <div className="field" style={{ marginBottom: 14, maxWidth: 200 }}>
                <label htmlFor={whenId}>{t.whenLabel}</label>
                <select
                  id={whenId}
                  value={m.day_part ?? ""}
                  onChange={(e) => set(m.id, { day_part: isDayPart(e.target.value) ? e.target.value : null })}
                >
                  <option value="">{t.exactTime}</option>
                  {DAY_PARTS.map((part) => (
                    <option key={part} value={part}>
                      {t.dayParts[part]}
                    </option>
                  ))}
                </select>
              </div>
              {m.day_part ? null : (
                <div className="field" style={{ marginBottom: 14, maxWidth: 200 }}>
                  <label htmlFor={timeId}>{t.timeLabel}</label>
                  <input id={timeId} type="time" value={m.starts_at} onChange={(e) => set(m.id, { starts_at: e.target.value })} />
                </div>
              )}
            </div>
            <LocalizedField
              label={t.momentTitleLabel}
              value={m.title}
              locale={locale}
              onChange={(title) => set(m.id, { title })}
              placeholder={t.momentTitlePlaceholder}
            />
            <LocalizedField
              label={t.placeLabel}
              value={m.place}
              locale={locale}
              onChange={(place) => set(m.id, { place })}
              placeholder={t.placePlaceholder}
            />
            <LocalizedField
              label={t.noteLabel}
              value={m.note}
              locale={locale}
              onChange={(note) => set(m.id, { note })}
              placeholder={t.notePlaceholder}
            />
            <div className="field" style={{ marginBottom: 14 }}>
              <label htmlFor={`${baseId}-icon-${i}`}>{t.iconLabel}</label>
              <select
                id={`${baseId}-icon-${i}`}
                value={m.icon ?? ""}
                aria-describedby={`${baseId}-icon-hint`}
                onChange={(e) => set(m.id, { icon: isMomentIcon(e.target.value) ? e.target.value : null })}
              >
                <option value="">{t.iconAuto}</option>
                {MOMENT_ICONS.map((icon) => (
                  <option key={icon} value={icon}>
                    {t.icons[icon]}
                  </option>
                ))}
              </select>
            </div>
            {hasOrganiserDetails(m) ? (
              <p style={{ fontSize: 12.5, margin: "0 0 12px" }}>{dict.timeline.alsoOnTimeline}</p>
            ) : null}
          </ItemBox>
        );
      })}
      {moments.length ? (
        <p id={`${baseId}-icon-hint`} style={{ fontSize: 12, margin: "-4px 0 12px" }}>
          {lookDrawsMoments(template) ? t.iconHint : `${words.hidden(template)}. ${t.iconHint}`}
        </p>
      ) : null}
      <div style={{ marginBottom: 12 }}>
        <MiniButton
          wide
          onClick={() =>
            setMoments((prev) => [
              ...prev,
              // On the last moment's day: moments are mostly added in order.
              newMoment(newId(), "guests", prev[prev.length - 1]?.day ?? ""),
            ])
          }
        >
          {t.addMoment}
        </MiniButton>
      </div>
      <p style={{ fontSize: 13, margin: "0 0 12px" }}>
        {dict.timeline.fromProgramme}{" "}
        <Link href="/plan/weekend" style={{ fontWeight: 600, textDecoration: "underline" }}>
          {dict.timeline.openTimeline}
        </Link>
      </p>
    </EditorCard>
  );
}
