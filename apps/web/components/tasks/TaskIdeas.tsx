"use client";

import React, { useState } from "react";
import { TASK_IDEAS, taskIdeas, type TaskIdea, type TaskIdeaKey } from "@union/shared";
import type { GuestWithRsvp } from "@/lib/data";
import { daysUntil } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useIdeaAnswers } from "@/lib/useTaskIdeas";
import type { useTasks } from "@/lib/useTasks";
import { useWedding } from "@/lib/wedding";

const SHOWN = 3;

/** A few tasks worth planning (taskIdeas), each to add or to turn down for
 *  good. Nothing shows until all it is worked out from is known. */
export function TaskIdeas({ hook, guests, say, title }: {
  hook: ReturnType<typeof useTasks>; guests: GuestWithRsvp[] | null; say: (text: string, undo?: () => void) => void; title: string;
}) {
  const t = useT().tasks;
  const { wedding } = useWedding();
  const { budget } = useBudget(wedding?.id);
  const { answers, answer, saveFailed, retry } = useIdeaAnswers(wedding?.id);
  const [showDismissed, setShowDismissed] = useState(false);
  const { tasks, actions } = hook;
  if (!wedding || !tasks || !actions || !budget || !guests || !answers || !answer) return null;
  const ideas = taskIdeas({
    tasks, budget, guests, venue: wedding.venue_name, days: daysUntil(wedding.first_day), answered: answers.map((a) => a.idea),
  }).slice(0, SHOWN);
  const dismissed = dismissedIdeas(answers);
  if (!ideas.length && !dismissed.length && !saveFailed) return null;

  const why = ({ key, reason }: TaskIdea) => {
    const words = t.ideaReason;
    switch (reason.kind) {
      case "budget": return words.budget;
      case "after": return words.after;
      case "tip": return key === "rain_plan" || key === "day_contact" ? words[key] : null;
      case "usual": return words.usual(reason.months);
      default: return words[reason.kind](reason.count);
    }
  };

  return (
    <section aria-label={title} style={{ marginTop: 22 }}>
      {ideas.length > 0 && (
        <>
          <h3 className="ds-h2" style={{ margin: "0 2px 2px" }}>{title}</h3>
          <p className="ds-row-sub" style={{ margin: "0 2px 10px" }}>{t.ideasLead}</p>
        </>
      )}
      {saveFailed && (
        <div className="ds-note" role="alert">
          <div><b>{t.saveFailed.strong}</b> {t.saveFailed.rest}</div>
          <button type="button" className="ds-link" onClick={() => void retry?.()}>{t.retry}</button>
        </div>
      )}
      {ideas.length > 0 && <ul role="list" className="ds-group" aria-label={title}>
        {ideas.map((idea) => {
          const { key } = idea;
          const name = t.ideas[key];
          return (
            <li key={key} className="ds-idea">
              <div>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{name}</span>
                <span className="ds-row-sub">{why(idea)}</span>
              </div>
              <div className="ds-idea-actions">
                <button
                  type="button"
                  className="ds-btn is-ghost is-small"
                  aria-label={t.ideaAddOf(name)}
                  onClick={() => {
                    const [id] = actions.add([{ title: name }]);
                    const forget = answer(key, "added");
                    say(t.added(name), () => {
                      actions.remove(id);
                      forget();
                    });
                  }}
                >
                  {t.ideaAdd}
                </button>
                <button type="button" className="ds-link" aria-label={t.ideaNoOf(name)} onClick={() => say(t.ideaNoToast(name), answer(key, "dismissed"))}>
                  {t.ideaNo}
                </button>
              </div>
            </li>
          );
        })}
      </ul>}
      {dismissed.length > 0 && (
        <button type="button" className="ds-link" style={{ minHeight: 44, padding: "0 2px" }} aria-expanded={showDismissed} onClick={() => setShowDismissed(!showDismissed)}>
          {showDismissed ? t.dismissedHide : t.dismissedShow(dismissed.length)}
        </button>
      )}
      {showDismissed && <DismissedIdeas hook={hook} ideas={dismissed} answer={answer} say={say} near />}
    </section>
  );
}

/** The suggestions turned down, in the order they are usually planned. */
export function dismissedIdeas(answers: ReturnType<typeof useIdeaAnswers>["answers"]): TaskIdeaKey[] {
  return TASK_IDEAS.filter((key) => answers?.some((a) => a.idea === key && a.answer === "dismissed"));
}

/** What the couple said they do not need: Union no longer suggests it, and they
 *  can still take it up. Under Done, and a tap away below the suggestions
 *  (`near`), where they turned it down. */
export function DismissedIdeas({ hook, ideas, answer, say, near = false }: {
  hook: ReturnType<typeof useTasks>; ideas: TaskIdeaKey[]; answer: ReturnType<typeof useIdeaAnswers>["answer"]; say: (text: string, undo?: () => void) => void; near?: boolean;
}) {
  const t = useT().tasks;
  const { actions } = hook;
  if (!ideas.length || !actions || !answer) return null;
  return (
    <section aria-label={t.dismissedTitle} style={{ marginTop: near ? 10 : 26 }}>
      <h2 className="ds-h2" style={{ margin: "0 2px 2px" }}>{t.dismissedTitle}</h2>
      <p className="ds-row-sub" style={{ margin: "0 2px 10px" }}>{t.dismissedLead}</p>
      <ul role="list" className="ds-group" aria-label={t.dismissedTitle}>
        {ideas.map((key) => {
          const name = t.ideas[key];
          return (
            <li key={key} className="ds-idea">
              <span className="ds-row-title" style={{ whiteSpace: "normal", fontWeight: 500, color: "var(--ds-muted)" }}>{name}</span>
              <button
                type="button"
                className="ds-link"
                style={{ minHeight: 40 }}
                aria-label={t.ideaBackOf(name)}
                onClick={() => {
                  const [id] = actions.add([{ title: name }]);
                  answer(key, "added");
                  say(t.added(name), () => {
                    actions.remove(id);
                    answer(key, "dismissed");
                  });
                }}
              >
                {t.ideaBack}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
