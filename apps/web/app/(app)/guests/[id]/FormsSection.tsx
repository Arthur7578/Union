"use client";

import React from "react";
import Link from "next/link";
import type { FormAnswers } from "@union/shared";
import { formQuestions, formStatus, type GuestFormAnswers, type GuestLink, type GuestWithRsvp } from "@/lib/data";
import { answeredCount, readableAnswers } from "@/lib/formAnswers";
import { useLocale } from "@/lib/i18n/client";
import { AnswerRows } from "./AnswerRows";

/** A form's state in the colour the forms hub uses for it. */
const STATUS_CLASS = { live: "is-attending", scheduled: "is-maybe", closed: "is-declined", draft: "is-pending" } as const;

/**
 * What the guest answered in the couple's own forms, and for the people
 * they bring: those answers also live on each person's page, but a caterer
 * reading one page shouldn't have to click through a household.
 */
export function FormsSection({
  guest,
  forms,
  failed,
  dependents,
}: {
  guest: GuestWithRsvp;
  /** The custom forms with this guest's answers; null while loading. */
  forms: GuestFormAnswers[] | null;
  failed: boolean;
  dependents: GuestLink[];
}) {
  const { t, locale } = useLocale();
  const f = t.guests.record.forms;

  const nameOf = (guestId: string) => {
    const g = dependents.find((l) => l.guest.id === guestId)?.guest;
    return g ? `${g.first_name} ${g.last_name ?? ""}`.trim() : t.guests.record.rsvp.aRelative;
  };

  return (
    <section aria-labelledby="rec-forms">
      <h2 id="rec-forms" className="ds-h2">
        {f.title}
      </h2>
      {forms === null ? (
        <span className="ds-skeleton" aria-busy="true" aria-label={f.loading} style={{ display: "block", height: 72 }} />
      ) : forms.length === 0 ? (
        <div className="ds-card">
          <p className="ds-quiet">
            {failed ? f.loadError : f.none}{" "}
            <Link href="/guests/forms" className="ds-link">
              {f.yourForms}
            </Link>
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {forms.map(({ form, response, relatives }) => {
            const questions = formQuestions(form);
            const rows = readableAnswers(questions, (response?.answers ?? null) as FormAnswers | null, locale);
            const status = formStatus(form);
            const submitted = response
              ? new Date(response.submitted_at).toLocaleDateString(locale, { month: "short", day: "numeric" })
              : null;
            const meta = [
              response
                ? [f.answered(answeredCount(rows), questions.length), submitted].filter(Boolean).join(" · ")
                : status === "draft" || status === "scheduled"
                  ? f.notSent
                  : f.noAnswerYet,
              form.per_person ? f.perPerson : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <article key={form.id} className="ds-card" aria-label={form.title}>
                <div className="ds-actions" style={{ gap: 8, marginBottom: 10 }}>
                  <Link href={`/guests/forms/${form.id}`} className="ds-row-title" style={{ color: "var(--ds-ink)" }}>
                    {form.title}
                  </Link>
                  <span className={`ds-row-sub ds-status ${STATUS_CLASS[status]}`} style={{ marginTop: 0 }}>
                    {f.status[status]}
                  </span>
                  <span className="ds-row-sub" style={{ marginTop: 0 }}>
                    {meta}
                  </span>
                </div>
                {response ? (
                  rows.length === 0 ? (
                    <p className="ds-quiet">{f.noQuestions}</p>
                  ) : (
                    <AnswerRows rows={rows} empty={f.leftBlank} />
                  )
                ) : (
                  <p className="ds-quiet">
                    {status === "live" ? f.notAnswered(guest.first_name) : status === "closed" ? f.closedNoAnswer : f.hidden}
                  </p>
                )}
                {relatives.map(({ guestId, response: theirs }) => (
                  <div key={guestId} className="ds-part">
                    <p className="ds-part-title">
                      {t.guests.record.rsvp.answeredFor}{" "}
                      <Link href={`/guests/${guestId}`} className="ds-link" style={{ fontSize: 13 }}>
                        {nameOf(guestId)}
                      </Link>
                    </p>
                    <AnswerRows
                      rows={readableAnswers(questions, (theirs.answers ?? null) as FormAnswers | null, locale)}
                      empty={f.leftBlank}
                    />
                  </div>
                ))}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
