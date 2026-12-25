"use client";

import React from "react";
import { taskIdeas, type TaskIdeaReason } from "@union/shared";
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
  const { tasks, actions } = hook;
  if (!wedding || !tasks || !actions || !budget || !guests || !answers || !answer) return null;
  const ideas = taskIdeas({
    tasks, budget, guests, venue: wedding.venue_name, days: daysUntil(wedding.first_day), answered: answers.map((a) => a.idea),
  }).slice(0, SHOWN);
  if (!ideas.length && !saveFailed) return null;

  const why = (reason: TaskIdeaReason) => {
    const words = t.ideaReason;
    switch (reason.kind) {
      case "budget": return words.budget;
      case "after": return words.after;
      case "usual": return words.usual(reason.months);
      default: return words[reason.kind](reason.count);
    }
  };

  return (
    <section aria-label={title} style={{ marginTop: 22 }}>
      <h3 className="ds-h2" style={{ margin: "0 2px 2px" }}>{title}</h3>
      <p className="ds-row-sub" style={{ margin: "0 2px 10px" }}>{t.ideasLead}</p>
      {saveFailed && (
        <div className="ds-note" role="alert">
          <div><b>{t.saveFailed.strong}</b> {t.saveFailed.rest}</div>
          <button type="button" className="ds-link" onClick={() => void retry?.()}>{t.retry}</button>
        </div>
      )}
      <ul role="list" className="ds-group" aria-label={title}>
        {ideas.map(({ key, reason }) => {
          const name = t.ideas[key];
          return (
            <li key={key} className="ds-idea">
              <div>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{name}</span>
                <span className="ds-row-sub">{why(reason)}</span>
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
      </ul>
    </section>
  );
}
