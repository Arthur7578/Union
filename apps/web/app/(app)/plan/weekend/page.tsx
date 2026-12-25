"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  TIMELINE_VIEWS, groupBySteps, groupMomentsByDay, isStep, isTimelineView, momentEnd, momentsInView, resolveGuestModules, resolveText,
  timelineDays, weddingDateText, type TimelineView, type Wedding,
} from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { planSections } from "@/components/SectionTabs";
import { dayLabel } from "@/lib/dateLabels";
import { useLocale } from "@/lib/i18n/client";
import type { EditableMoment } from "@/lib/momentsData";
import { useWedding } from "@/lib/wedding";
import { MomentSheet } from "./MomentSheet";
import { useTimeline, type Timeline } from "./useTimeline";

/**
 * Plan › Timeline: everything that happens around the wedding, in order. The
 * moments guests see are their programme, the same rows as Guest page
 * content; the others are the organisers' run sheet and never reach a guest.
 * Read hour by hour, or step by step: each big step with what serves it.
 * The reading, the view and the day are in the address, so a reload keeps them.
 */
export default function TimelinePage() {
  return (
    <Suspense>
      <TimelineScreen />
    </Suspense>
  );
}

function TimelineScreen() {
  const { t: dict } = useLocale();
  const { wedding } = useWedding();
  if (!wedding) return null;
  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={planSections(dict)} />
        <TimelineOf key={wedding.id} wedding={wedding} />
      </div>
    </main>
  );
}

function TimelineOf({ wedding }: { wedding: Wedding }) {
  const { t: dict, locale } = useLocale();
  const t = dict.timeline;
  const router = useRouter();
  const params = useSearchParams();
  const timeline = useTimeline(wedding);
  const { moments } = timeline;
  /** The moment open in the sheet, or a new one, maybe for a step. */
  const [editing, setEditing] = useState<EditableMoment | { step?: EditableMoment } | null>(null);
  const edited = editing && "id" in editing ? editing : null;
  const step = editing && !("id" in editing) ? editing.step : undefined;
  const byStep = params.get("by") === "step";

  const asked = params.get("view");
  const view = isTimelineView(asked) ? asked : "all";
  const days = groupMomentsByDay(momentsInView(moments ?? [], view));
  // A day the view does not have (its last moment moved) shows them all.
  const day = days.find((d) => d.date === params.get("day"))?.date ?? null;
  const address = (next: { view?: TimelineView; day?: string | null; byStep?: boolean }) => {
    const to = { view, day, byStep, ...next };
    const query = new URLSearchParams();
    if (to.byStep) query.set("by", "step");
    if (to.view !== "all") query.set("view", to.view);
    if (to.day) query.set("day", to.day);
    return `/plan/weekend${query.size ? `?${query}` : ""}`;
  };
  const go = (next: Parameters<typeof address>[0]) => router.replace(address(next), { scroll: false });

  const { first_day, last_day } = moments ? timelineDays(moments) : wedding;
  const range = weddingDateText(first_day, last_day, locale)?.short;
  const seenDays = new Set(momentsInView(moments ?? [], "guests").map((m) => m.day));
  const programmeOff = !resolveGuestModules(wedding.guest_modules).weekend;

  const saved = (moment: EditableMoment) => {
    setEditing(null);
    if (byStep) return;
    // What was just written stays in sight.
    const inView = view === "all" || moment.visibility === view;
    if (!inView || (day && day !== moment.day)) go({ view: inView ? view : "all", day: day && moment.day });
  };

  return (
    <>
      <header className="ds-header">
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1">{t.title}</h1>
          <p className="ds-sub">{range ? t.dates(range) : t.noDates}</p>
        </div>
        {moments && (
          <button type="button" className="ds-btn is-small" onClick={() => setEditing({})}>{t.add}</button>
        )}
      </header>

      {timeline.failed ? (
        <div className="ds-note" role="alert">
          <div>{t.loadFailed}</div>
          <button type="button" className="ds-link" onClick={() => void timeline.load()}>{t.retry}</button>
        </div>
      ) : !moments ? (
        <div aria-busy="true" aria-label={t.loading}>
          {[0, 1, 2].map((i) => (
            <span key={i} className="ds-skeleton" style={{ height: 76, borderRadius: 18, marginBottom: 12 }} />
          ))}
        </div>
      ) : (
        <>
          <nav aria-label={t.reading} className="ds-segments">
            <Link href={address({ byStep: false })} replace scroll={false} aria-current={byStep ? undefined : "page"}>{t.byHour}</Link>
            <Link href={address({ byStep: true })} replace scroll={false} aria-current={byStep ? "page" : undefined}>{t.byStep}</Link>
          </nav>
          {byStep ? (
            <StepsView timeline={timeline} moments={moments} onOpen={setEditing} onAdd={(s) => setEditing({ step: s })} />
          ) : (
            <>
              <div className="ds-chips" role="group" aria-label={t.views}>
                {TIMELINE_VIEWS.map((v) => (
                  <button key={v} type="button" className="ds-chip" aria-pressed={v === view} onClick={() => go({ view: v })}>
                    {t.view[v]} <span className="ds-num">{momentsInView(moments, v).length}</span>
                  </button>
                ))}
              </div>
              {days.length > 1 && (
                <div className="ds-days" role="group" aria-label={t.days}>
                  <button type="button" className="ds-day" aria-pressed={!day} onClick={() => go({ day: null })}>{t.allDays}</button>
                  {days.map((d) => (
                    <button key={d.date} type="button" className="ds-day" aria-pressed={d.date === day} aria-label={dayLabel(d.date, locale)} onClick={() => go({ day: d.date })}>
                      <small>{shortDay(d.date, locale, { weekday: "short" })}</small>
                      {shortDay(d.date, locale, { day: "numeric", month: "short" })}
                    </button>
                  ))}
                </div>
              )}
              {view === "guests" && programmeOff && (
                <div className="ds-note">
                  <div>{t.programmeOff}</div>
                  <Link href="/guests/modules" className="ds-link">{t.programmeOffLink}</Link>
                </div>
              )}

              {days.length === 0 ? (
                <div className="ds-card">
                  <h2 className="ds-lede" style={{ fontSize: 21 }}>{t.empty[view].title}</h2>
                  <p className="ds-quiet" style={{ marginTop: 8 }}>{t.empty[view].body}</p>
                </div>
              ) : (
                days
                  .filter((d) => !day || d.date === day)
                  .map((d) => (
                    <section key={d.date} aria-label={dayLabel(d.date, locale)}>
                      <h2 className="ds-h2" style={{ marginTop: 22 }}>{dayLabel(d.date, locale)}</h2>
                      {!seenDays.has(d.date) && <p className="ds-hint" style={{ margin: "-8px 2px 10px" }}>{t.hiddenDay}</p>}
                      <ul role="list" className="ds-group">
                        {d.moments.map((m) => (
                          <MomentRow key={m.id} moment={m} view={view} timeline={timeline} onOpen={() => setEditing(m)} />
                        ))}
                      </ul>
                    </section>
                  ))
              )}
            </>
          )}
        </>
      )}

      {editing && moments && (
        <MomentSheet
          key={edited?.id ?? "new"}
          moment={edited}
          day={step?.day ?? day ?? first_day ?? ""}
          forStep={step?.id}
          wedding={wedding}
          timeline={timeline}
          onSaved={saved}
          onClose={() => setEditing(null)}
        />
      )}
      <div className="ds-toast-area" role="status">
        {timeline.notice && <div className="ds-toast" key={timeline.notice.id}><span>{timeline.notice.text}</span></div>}
      </div>
    </>
  );
}

/** Each step with the actions that serve it, by the hour, then the rest. */
function StepsView({ timeline, moments, onOpen, onAdd }: {
  timeline: Timeline; moments: EditableMoment[]; onOpen: (m: EditableMoment) => void; onAdd: (step: EditableMoment) => void;
}) {
  const { t: dict, locale } = useLocale();
  const t = dict.timeline;
  const { steps, loose } = groupBySteps(moments, timeline.links);
  if (!moments.length) {
    return (
      <div className="ds-card">
        <h2 className="ds-lede" style={{ fontSize: 21 }}>{t.empty.all.title}</h2>
        <p className="ds-quiet" style={{ marginTop: 8 }}>{t.empty.all.body}</p>
      </div>
    );
  }
  return (
    <>
      {steps.length === 0 && <p className="ds-quiet">{t.noSteps}</p>}
      {steps.map(({ step, actions }) => {
        const title = resolveText(step.title, locale) ?? "";
        return (
          <section key={step.id} aria-label={title}>
            <div className="ds-heading-row">
              <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <h2 className="ds-h2">{title}</h2>
                <p className="ds-hint ds-num" style={{ margin: "2px 0 0" }}>
                  {[dayLabel(step.day, locale), step.day_part ? t.dayParts[step.day_part] : step.starts_at].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button type="button" className="ds-link" aria-label={t.editNamed(title)} onClick={() => onOpen(step)}>{t.edit}</button>
            </div>
            {actions.length > 0 ? (
              <ul role="list" className="ds-group">
                {actions.map((m) => <MomentRow key={m.id} moment={m} view="organisers" under={step} timeline={timeline} onOpen={() => onOpen(m)} />)}
              </ul>
            ) : (
              <p className="ds-quiet" style={{ margin: "0 2px" }}>{t.noAction}</p>
            )}
            <button type="button" className="ds-link" style={{ minHeight: 44, padding: "0 2px" }} aria-label={t.addActionTo(title)} onClick={() => onAdd(step)}>{t.addAction}</button>
          </section>
        );
      })}
      {loose.length > 0 && (
        <section aria-label={t.loose}>
          <h2 className="ds-h2" style={{ marginTop: 26 }}>{t.loose}</h2>
          <ul role="list" className="ds-group">
            {loose.map((m) => <MomentRow key={m.id} moment={m} view="organisers" under={null} timeline={timeline} onOpen={() => onOpen(m)} />)}
          </ul>
        </section>
      )}
    </>
  );
}

/** `under`: read by step, the step this row is listed under (null: none). */
function MomentRow({ moment: m, view, under, timeline, onOpen }: {
  moment: EditableMoment; view: TimelineView; under?: EditableMoment | null; timeline: Timeline; onOpen: () => void;
}) {
  const { t: dict, locale } = useLocale();
  const t = dict.timeline;
  const say = (text: EditableMoment["title"]) => resolveText(text, locale);
  // What guests see is shown as they get it, without the organisers' details.
  const team = view !== "guests";
  const end = team ? momentEnd(m.starts_at, m.duration_minutes) : null;
  const vendor = timeline.vendors.find((v) => v.id === m.supplier_id)?.name;
  const who = team ? [vendor, m.responsible].filter(Boolean).join(" · ") : "";
  const note = m.visibility === "guests" ? say(m.note) : undefined;
  const step = isStep(m);
  const all = timeline.moments ?? [];
  const actions = step ? timeline.links.filter((l) => l.step_id === m.id).length : 0;
  const mine = step ? [] : timeline.links.filter((l) => l.moment_id === m.id);
  // In the timeline's own order; the step it is listed under goes without saying.
  const serves = all.filter((s) => isStep(s) && s.id !== under?.id && mine.some((l) => l.step_id === s.id)).map((s) => say(s.title)).join(", ");
  const toReview = mine.some((l) => l.to_review && (!under || l.step_id === under.id));
  return (
    <li>
      <button type="button" className={`ds-row ds-moment${step && view === "all" ? " is-step" : ""}`} onClick={onOpen}>
        <span className="ds-moment-time ds-num">
          {under !== undefined && under?.day !== m.day && <small>{shortDay(m.day, locale, { weekday: "short", day: "numeric", month: "short" })}</small>}
          {m.day_part ? t.dayParts[m.day_part] : m.starts_at || <span className="ds-quiet">{t.noTime}</span>}
          {end && <small>{t.until(end.time, end.nextDay)}</small>}
        </span>
        <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{say(m.title)}</span>
          {say(m.place) && <span className="ds-row-sub">{say(m.place)}</span>}
          {who && <span className="ds-row-sub">{who}</span>}
          {note && <span className="ds-row-sub">{note}</span>}
          {team && m.team_note && <span className="ds-row-sub" style={{ whiteSpace: "pre-line" }}>{m.team_note}</span>}
          {team && serves && <span className="ds-row-sub">{under ? t.alsoFor(serves) : t.servesSteps(serves)}</span>}
          {team && actions > 0 && <span className="ds-row-sub">{t.actions(actions)}</span>}
          {team && toReview && <span className="ds-badge is-warn" style={{ display: "inline-block", margin: "6px 6px 0 0" }}>{t.toReview}</span>}
          {view === "all" && (
            <span className={`ds-badge${m.visibility === "organisers" ? " is-quiet" : ""}`} style={{ display: "inline-block", marginTop: 6 }}>
              {t.badge[m.visibility]}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function shortDay(iso: string, locale: "en" | "fr", format: Intl.DateTimeFormatOptions): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", format);
}
