"use client";

import React, { useState } from "react";
import { rsvpAnswers, type FormAnswers, type RsvpStatus } from "@union/shared";
import { clearRsvp, formQuestions, upsertRsvp, type GuestFormAnswers, type GuestLink, type GuestWithRsvp } from "@/lib/data";
import { readableAnswers } from "@/lib/formAnswers";
import { useLocale } from "@/lib/i18n/client";
import { AnswerRows } from "./AnswerRows";

/**
 * The guest's reply as the couple records it (from a phone call, say), with
 * what they answered to the RSVP's own questions for themselves and the
 * relatives they answer for. Replies sent before the RSVP asked its questions
 * through the form kept their dietary note and message on the reply itself:
 * shown when the form holds no answer of its own.
 */
export function RsvpSection({
  guest,
  allowMaybe,
  rsvpForms,
  dependents,
  onSaved,
}: {
  guest: GuestWithRsvp;
  allowMaybe: boolean;
  /** The guest's answers to the RSVP-kind forms; null while loading. */
  rsvpForms: GuestFormAnswers[] | null;
  dependents: GuestLink[];
  onSaved: (rsvps: GuestWithRsvp["rsvps"]) => void;
}) {
  const { t, locale } = useLocale();
  const r = t.guests.record;
  const [status, setStatus] = useState<RsvpStatus | "">(guest.rsvps?.status ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const primary = rsvpForms?.find(({ form }) => form.purpose === "primary")?.response?.answers as
    | FormAnswers
    | null
    | undefined;
  const legacyDiet = guest.rsvps?.dietary_notes?.trim() ?? "";
  const legacyNote = guest.rsvps?.message?.trim() ?? "";
  const showLegacyDiet = legacyDiet.length > 0 && !primary?.["union-rsvp-dietary"];
  const showLegacyNote = legacyNote.length > 0 && !primary?.["union-rsvp-note"];

  const record = async () => {
    if (!status) return;
    setBusy(true);
    setNote(null);
    try {
      const saved = await upsertRsvp({
        guest_id: guest.id,
        status: status as RsvpStatus,
        // No longer edited here; kept so a reply saved before the form asked
        // these questions doesn't lose them.
        dietary_notes: guest.rsvps?.dietary_notes ?? null,
        message: guest.rsvps?.message ?? null,
      });
      onSaved(saved);
      setNote({ ok: true, text: r.rsvp.recorded });
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : r.rsvp.recordError });
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    setNote(null);
    try {
      await clearRsvp(guest.id);
      onSaved(null);
      setStatus("");
      setNote({ ok: true, text: r.rsvp.cleared });
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : r.rsvp.clearError });
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (guestId: string) => {
    const g = dependents.find((l) => l.guest.id === guestId)?.guest;
    return g ? `${g.first_name} ${g.last_name ?? ""}`.trim() : r.rsvp.aRelative;
  };

  return (
    <section aria-labelledby="rec-rsvp">
      <h2 id="rec-rsvp" className="ds-h2">
        {r.rsvp.title}
      </h2>
      <div className="ds-card">
        <p className="ds-quiet" style={{ marginBottom: 12 }}>
          {r.rsvp.lead(guest.first_name)}
        </p>
        {/* The answers a guest gets, for the same reason: "probably, I'll know
            in March" shouldn't be rounded up to a yes. A maybe the couple has
            switched off stays offered while this guest sits at one, so it can
            be read back and corrected. */}
        <div role="group" aria-label={r.rsvp.title} className="ds-actions" style={{ gap: 6 }}>
          {rsvpAnswers(allowMaybe || status === "maybe").map((k) => (
            <button key={k} type="button" className="ds-chip" aria-pressed={status === k} onClick={() => setStatus(k)}>
              {r.status[k]}
            </button>
          ))}
        </div>

        {rsvpForms?.map(({ form, response, relatives }) => {
          const questions = formQuestions(form);
          if (questions.length === 0) return null;
          return (
            <div key={form.id} className="ds-part">
              {form.purpose === "reconfirmation" && <p className="ds-part-title">{r.rsvp.reconfirmation}</p>}
              <AnswerRows
                rows={readableAnswers(questions, (response?.answers ?? null) as FormAnswers | null, locale)}
                empty={r.rsvp.noAnswer}
              />
              {relatives.map(({ guestId, response: theirs }) => (
                <div key={guestId} className="ds-part">
                  <p className="ds-part-title">
                    {r.rsvp.answeredFor} {nameOf(guestId)}
                  </p>
                  <AnswerRows rows={readableAnswers(questions, theirs.answers as FormAnswers, locale)} empty={r.rsvp.noAnswer} />
                </div>
              ))}
            </div>
          );
        })}
        {showLegacyDiet && (
          <div className="ds-part">
            <AnswerRows rows={[{ key: "diet", question: r.rsvp.legacyDiet, answer: legacyDiet }]} empty="" />
          </div>
        )}
        {showLegacyNote && (
          <div className="ds-part">
            <AnswerRows rows={[{ key: "note", question: r.rsvp.legacyNote, answer: legacyNote }]} empty="" />
          </div>
        )}

        <div className="ds-actions" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="ds-btn"
            onClick={record}
            disabled={busy || !status || status === "pending"}
            style={{ flex: 1, minWidth: 160 }}
          >
            {busy ? r.rsvp.saving : r.rsvp.record}
          </button>
          {guest.rsvps && (
            <button type="button" className="ds-btn is-ghost" onClick={clear} disabled={busy}>
              {r.rsvp.clear}
            </button>
          )}
        </div>
        {note && (
          <p role="status" className={note.ok ? "ds-ok" : "ds-error"}>
            {note.text}
          </p>
        )}
      </div>
    </section>
  );
}
