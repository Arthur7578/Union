"use client";

import React from "react";
import Link from "next/link";
import { isOpenTask, nextTasks } from "@union/shared";
import { TaskAlerts, useTaskRows } from "@/components/tasks/TaskRows";
import { localDay } from "@/lib/dateLabels";
import { useT } from "@/lib/i18n/client";
import type { useTasks } from "@/lib/useTasks";

const SHOWN = 5;

/** The couple's own next tasks in Today's "Needs you": late, due this week,
 *  or high priority without a date. The full list is Coming up. */
export function TodayTasks({ hook }: { hook: ReturnType<typeof useTasks> }) {
  const t = useT().tasks;
  const rows = useTaskRows(hook);
  const tasks = hook.tasks;
  const next = tasks ? nextTasks(tasks, localDay()) : [];
  return (
    <div>
      <TaskAlerts hook={hook} />
      {tasks && (
        <>
          {next.length > 0 ? (
            rows.list(next.slice(0, SHOWN), t.yours)
          ) : (
            <p className="ds-quiet" style={{ margin: "0 2px" }}>{tasks.length ? t.noneSoon : t.noneYet}</p>
          )}
          <Link href="/plan" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 2px" }}>
            {tasks.length ? t.seeAll(tasks.filter(isOpenTask).length) : t.addFirst}
          </Link>
        </>
      )}
      {rows.over}
    </div>
  );
}
