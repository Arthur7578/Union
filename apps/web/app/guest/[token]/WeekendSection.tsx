"use client";

import { useState } from "react";
import { groupMomentsByDay, resolveText, type CalendarMoment, type GuestPageContent, type StoredText } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";
import { LOCALES, type Locale } from "@/lib/i18n";
import { CalendarSheet } from "./CalendarSheet";
import { dayLabel } from "@/lib/dateLabels";
import { SectionHead } from "./SectionHead";

/** The programme's moments as calendar events, in page order. */
export function calendarMoments(
  content: GuestPageContent,
  locale: Locale,
  venueName: string | null | undefined,
): CalendarMoment[] {
  const say = (value: StoredText) => resolveText(value, locale, LOCALES);
  return groupMomentsByDay(content.moments).flatMap((day) =>
    day.moments.map((m) => ({
      id: m.id,
      date: day.date,
      startsAt: m.starts_at,
      title: say(m.title) || "",
      location: say(m.place) || venueName || null,
      description: say(m.note) || null,
    })),
  );
}

/** Le programme: each day and its moments, and "add to my calendar". */
export function WeekendSection({
  content,
  venueName,
  calendarName,
}: {
  content: GuestPageContent;
  venueName: string | null | undefined;
  calendarName: string;
}) {
  const { t, locale } = useLocale();
  const copy = t.weddingPage;
  const say = (value: StoredText) => resolveText(value, locale, LOCALES);
  const days = groupMomentsByDay(content.moments);
  const forCalendar = calendarMoments(content, locale, venueName);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      <SectionHead title={copy.weekendTitle} lead={copy.weekendLead} />
      {days.map((day) => {
        const heading = dayLabel(day.date, locale);
        return (
          <section key={day.date} className="wp-day" aria-label={heading}>
            <h3 className="wp-day-head">{heading}</h3>
            <ol className="wp-events">
              {day.moments.map((m) => {
                const place = say(m.place);
                const note = say(m.note);
                return (
                  <li key={m.id} className="wp-event">
                    <time>{m.starts_at ?? ""}</time>
                    <div>
                      <h4>{say(m.title)}</h4>
                      {place ? <p className="wp-event-place">{place}</p> : null}
                      {note ? <p>{note}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      {forCalendar.length ? (
        <div className="wp-actions">
          <button type="button" className="gh-btn gh-btn--ghost" onClick={() => setSheetOpen(true)}>
            {copy.addToCalendar}
          </button>
        </div>
      ) : null}
      {sheetOpen ? (
        <CalendarSheet
          moments={forCalendar}
          calendarName={calendarName}
          labelOf={(m) => [dayLabel(m.date, locale), m.startsAt].filter(Boolean).join(", ")}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </>
  );
}
