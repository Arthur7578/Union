"use client";

import React, { useState } from "react";
import { isLateTask, type Task } from "@union/shared";
import { Check, ChevronRight } from "@/components/icons";
import { ToastArea, useToast } from "@/components/budget/ui";
import { localDay, shortDate } from "@/lib/dateLabels";
import { useLocale } from "@/lib/i18n/client";
import type { useTasks } from "@/lib/useTasks";
import { TaskSheet } from "./TaskSheet";

type TasksHook = ReturnType<typeof useTasks>;

/** What went wrong with the last changes, above the tasks. */
export function TaskAlerts({ hook }: { hook: TasksHook }) {
  const t = useLocale().t.tasks;
  const [seen, setSeen] = useState(hook.refused);
  return (
    <>
      {hook.saveFailed && (
        <div className="ds-note" role="alert">
          <div><b>{t.saveFailed.strong}</b> {t.saveFailed.rest}</div>
          <button type="button" className="ds-link" onClick={() => void hook.retry?.()}>{t.retry}</button>
        </div>
      )}
      {hook.refused > seen && (
        <div className="ds-note" role="alert">
          <div>{t.refused}</div>
          <button type="button" className="ds-link" onClick={() => setSeen(hook.refused)}>{t.close}</button>
        </div>
      )}
      {hook.loadFailed && (
        <div className="ds-note" role="alert">
          <div>{t.loadFailed}</div>
          <button type="button" className="ds-link" onClick={() => void hook.reload?.()}>{t.retry}</button>
        </div>
      )}
    </>
  );
}

function TaskRow({ task, onToggle, onOpen }: { task: Task; onToggle: () => void; onOpen: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.tasks;
  const today = localDay();
  const tomorrow = localDay(new Date(new Date().setDate(new Date().getDate() + 1)));
  const done = task.status === "done";
  const due = task.due_on === today ? t.today : task.due_on === tomorrow ? t.tomorrow : shortDate(task.due_on, locale);
  const about = [
    due,
    task.owner_name,
    task.status === "doing" || task.status === "waiting" ? t.statuses[task.status] : null,
    task.category,
  ].filter(Boolean).join(" · ");
  const high = task.priority === "high" && !done;
  return (
    <li className={done ? "ds-todo is-done" : "ds-todo"}>
      <button type="button" className="ds-tick" role="checkbox" aria-checked={done} aria-label={t.markDone(task.title)} onClick={onToggle}>
        <span className="ds-check" aria-hidden><Check size={14} stroke="currentColor" /></span>
      </button>
      <button type="button" className="ds-row" onClick={onOpen}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="ds-row-title">{task.title}</span>
          {(about || high) && (
            <span className="ds-row-sub">
              {high && <b style={{ color: "var(--ds-ink)", fontWeight: 600 }}>{t.high}</b>}
              {high && about && " · "}
              {about}
            </span>
          )}
        </span>
        {isLateTask(task, today) && <span className="ds-badge is-warn">{t.lateBadge}</span>}
        <span className="ds-chev" aria-hidden><ChevronRight stroke="currentColor" /></span>
      </button>
    </li>
  );
}

/** Lists of tasks and what a tap does to one: done (with the way back), or
 *  opened to change it. `over` goes once at the end of the page. */
export function useTaskRows(hook: TasksHook) {
  const t = useLocale().t.tasks;
  const { toast, say, hush } = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const { tasks, actions } = hook;
  const open = tasks?.find((task) => task.id === openId);

  const list = (rows: Task[], label: string) => (
    <ul role="list" className="ds-group" aria-label={label}>
      {rows.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onOpen={() => setOpenId(task.id)}
          onToggle={() => {
            const undo = actions?.toggle(task.id);
            say(task.status === "done" ? t.reopenedToast(task.title) : t.doneToast(task.title), undo);
          }}
        />
      ))}
    </ul>
  );

  const over = (
    <>
      {open && tasks && actions && (
        <TaskSheet
          key={open.id}
          task={open}
          tasks={tasks}
          onClose={() => setOpenId(null)}
          onSave={(fields) => {
            actions.edit(open.id, fields);
            setOpenId(null);
          }}
          onRemove={() => {
            const undo = actions.remove(open.id);
            setOpenId(null);
            say(t.removedToast(open.title), undo);
          }}
        />
      )}
      <ToastArea toast={toast} hush={hush} />
    </>
  );
  return { list, over, say };
}
