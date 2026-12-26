"use client";

import React, { useState } from "react";
import { isLateTask, isOpenTask, isOwnedBy, tasksByMonth, uniqueNames } from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { planSections } from "@/components/SectionTabs";
import { AddTask } from "@/components/tasks/AddTask";
import { DismissedIdeas, TaskIdeas, dismissedIdeas } from "@/components/tasks/TaskIdeas";
import { TaskAlerts, useTaskRows } from "@/components/tasks/TaskRows";
import { useOwnerNames } from "@/components/tasks/TaskSheet";
import { localDay, monthLabel } from "@/lib/dateLabels";
import { useLocale } from "@/lib/i18n/client";
import { useIdeaAnswers } from "@/lib/useTaskIdeas";
import { useTasks } from "@/lib/useTasks";
import { useWedding } from "@/lib/wedding";
import { useGuests } from "../guests/useGuests";

/** Whose tasks: everyone's, those nobody has taken, or one person's. */
type Who = { all: true } | { all: false; name: string | null };

/** Plan › Coming up: every task of the couple and those who help, by month. */
export default function ComingUpPage() {
  const { wedding } = useWedding();
  const { t: all, locale } = useLocale();
  const t = all.tasks;
  const hook = useTasks(wedding?.id);
  const { guests } = useGuests(wedding?.id);
  const { answers, answer } = useIdeaAnswers(wedding?.id);
  const rows = useTaskRows(hook);
  const names = useOwnerNames(hook.tasks);
  const [done, setDone] = useState(false);
  const [chosen, setWho] = useState<Who>({ all: true });
  if (!wedding) return null;

  const tasks = hook.tasks ?? [];
  const today = localDay();
  const open = tasks.filter(isOpenTask);
  const late = open.filter((task) => isLateTask(task, today)).length;
  const owners = uniqueNames(tasks.map((task) => task.owner_name));
  // The last task of the person shown can go: back to everyone's.
  const who: Who = chosen.all || tasks.some((task) => isOwnedBy(task, chosen.name)) ? chosen : { all: true };
  const theirs = tasks.filter((task) => who.all || isOwnedBy(task, who.name));
  const shown = theirs.filter((task) => isOpenTask(task) !== done);
  const dismissed = dismissedIdeas(answers);
  const openCount = theirs.filter(isOpenTask).length;

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={planSections(all)} />
        <header className="ds-header">
          <div>
            <h1 className="ds-h1">{all.sections.comingUp}</h1>
            {tasks.length > 0 && (
              <p className="ds-sub ds-num" style={{ marginBottom: 0 }}>
                {t.open(open.length)}
                {late > 0 && <> · <span className="ds-status is-pending">{t.late(late)}</span></>}
              </p>
            )}
          </div>
        </header>
        <TaskAlerts hook={hook} />
        {!hook.tasks ? (
          !hook.loadFailed && (
            <ul role="list" className="ds-group" aria-busy="true" aria-label={t.loading}>
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="ds-row is-static">
                  <span className="ds-skeleton" style={{ height: 14, width: `${60 - i * 8}%` }} />
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            <AddTask
              names={names}
              owner={who.all ? null : who.name}
              onAdd={(added) => {
                hook.actions?.add(added);
                // What was just added must be on screen.
                setDone(false);
                if (!who.all && added[0].owner_name !== who.name) setWho({ all: true });
              }}
            />
            {(tasks.length > 0 || dismissed.length > 0) && (
              <>
                <div className="ds-chips is-quiet" role="group" aria-label={t.show} style={{ marginBottom: 6 }}>
                  <button type="button" className="ds-chip" aria-pressed={!done} onClick={() => setDone(false)}>
                    {t.showOpen} <span className="ds-num">{openCount}</span>
                  </button>
                  <button type="button" className="ds-chip" aria-pressed={done} onClick={() => setDone(true)}>
                    {t.showDone} <span className="ds-num">{theirs.length - openCount}</span>
                  </button>
                </div>
                {owners.length > 0 && (
                  <div className="ds-chips is-quiet" role="group" aria-label={t.who}>
                    <button type="button" className="ds-chip" aria-pressed={who.all} onClick={() => setWho({ all: true })}>{t.everyone}</button>
                    {owners.map((name) => (
                      <button key={name} type="button" className="ds-chip" aria-pressed={!who.all && who.name === name} onClick={() => setWho({ all: false, name })}>
                        {name}
                      </button>
                    ))}
                    {tasks.some((task) => task.owner_name === null) && (
                      <button type="button" className="ds-chip" aria-pressed={!who.all && who.name === null} onClick={() => setWho({ all: false, name: null })}>
                        {t.nobody}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            {tasks.length === 0 && !done ? (
              <section className="ds-card">
                <h2 className="ds-lede" style={{ margin: 0 }}>{t.emptyTitle}</h2>
                <p className="ds-quiet" style={{ marginTop: 8 }}>{t.emptyBody}</p>
              </section>
            ) : (
              <>
                {shown.length === 0 && !(done && who.all && dismissed.length) && <p className="ds-quiet" style={{ margin: "18px 2px" }}>{done ? t.noDone : t.noOpen}</p>}
                {tasksByMonth(shown).map((group) => {
                  const label = group.month ? monthLabel(group.month, locale) : t.noDate;
                  return (
                    <section key={label} aria-label={label} style={{ marginTop: 20 }}>
                      <h2 className="ds-h2" style={{ margin: "0 2px 8px" }}>{label}</h2>
                      {rows.list(group.tasks, label)}
                    </section>
                  );
                })}
              </>
            )}
            {done && who.all && <DismissedIdeas hook={hook} ideas={dismissed} answer={answer} say={rows.say} />}
            {!done && who.all && <TaskIdeas hook={hook} guests={guests} say={rows.say} title={tasks.length ? t.ideasMore : t.ideasStart} />}
          </>
        )}
        <p className="ds-quiet" style={{ margin: "26px 2px 0", fontSize: 13.5 }}>{t.unionLater}</p>
      </div>
      {rows.over}
    </main>
  );
}
