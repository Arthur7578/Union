"use client";

import React from "react";
import Link from "next/link";
import { isOpenTask, nextTasks } from "@union/shared";
import { PlanIcon } from "@/components/icons";
import { TaskAlerts, useTaskRows } from "@/components/tasks/TaskRows";
import { localDay } from "@/lib/dateLabels";
import { useT } from "@/lib/i18n/client";
import type { useTasks } from "@/lib/useTasks";

const SHOWN = 5;

/** The couple's own next tasks in Today's "Needs you": late, due this week,
 *  or high priority without a date. The full list is Coming up. */
export function TodayTasks({ hook, lead }: {
  hook: ReturnType<typeof useTasks>;
  /** Nothing else needs the couple: adding tasks is the page's one filled button. */
  lead: boolean;
}) {
  const t = useT().tasks;
  const rows = useTaskRows(hook);
  const tasks = hook.tasks;
  const next = tasks ? nextTasks(tasks, localDay()) : [];
  const open = tasks?.filter(isOpenTask).length ?? 0;
  return (
    <div>
      <TaskAlerts hook={hook} />
      {tasks?.length === 0 && (
        <article className="ds-task">
          <span className="ds-task-icon is-calm" aria-hidden>
            <PlanIcon size={19} stroke="currentColor" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 className="ds-task-title">{t.startTitle}</h3>
            <p className="ds-task-body">{t.startBody}</p>
            <div className="ds-task-actions">
              <Link href="/plan" className={lead ? "ds-btn is-small" : "ds-btn is-ghost is-small"}>{t.addFirst}</Link>
            </div>
          </div>
        </article>
      )}
      {tasks && tasks.length > 0 && (
        <>
          {next.length > 0 ? (
            rows.list(next.slice(0, SHOWN), t.yours)
          ) : (
            <p className="ds-quiet" style={{ margin: "0 2px" }}>{open ? t.noneSoon : t.allDone}</p>
          )}
          <Link href="/plan" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 2px" }}>
            {t.seeAll(open)}
          </Link>
        </>
      )}
      {rows.over}
    </div>
  );
}
