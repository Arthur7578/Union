"use client";

import React from "react";
import Link from "next/link";
import { duePayments, isOpenTask, nextTasks } from "@union/shared";
import { PaymentRow, usePaidToggle } from "@/components/budget/payments";
import { BudgetAlerts } from "@/components/budget/ui";
import { PlanIcon } from "@/components/icons";
import { TaskIdeas } from "@/components/tasks/TaskIdeas";
import { TaskAlerts, useTaskRows } from "@/components/tasks/TaskRows";
import type { GuestWithRsvp } from "@/lib/data";
import { localDay } from "@/lib/dateLabels";
import { useT } from "@/lib/i18n/client";
import type { useBudget } from "@/lib/useBudget";
import type { useTasks } from "@/lib/useTasks";

const SHOWN = 5;
const SCHEDULE = "/plan/budget/payments";

/** The couple's own next tasks in Today's "Needs you" (nextTasks), and among
 *  them the payments due (duePayments), by day: worked out from the schedule,
 *  never copied into tasks. With nothing left to do, a few suggestions. */
export function TodayTasks({ hook, budgetHook, guests, lead, children }: {
  hook: ReturnType<typeof useTasks>;
  budgetHook: ReturnType<typeof useBudget>;
  guests: GuestWithRsvp[] | null;
  /** Nothing else needs the couple: adding tasks is the page's one filled button. */
  lead: boolean;
  /** What Union works out from the guests: real, so before any suggestion. */
  children?: React.ReactNode;
}) {
  const all = useT();
  const t = all.tasks;
  const rows = useTaskRows(hook);
  const tasks = hook.tasks;
  const next = tasks ? nextTasks(tasks, localDay()) : [];
  const open = tasks?.filter(isOpenTask).length ?? 0;
  const { budget } = budgetHook;
  const due = budget ? duePayments(budget.payments, localDay()) : [];
  const togglePaid = usePaidToggle(budgetHook, rows.say);
  const together = [
    ...next.slice(0, SHOWN).map((task) => ({ day: task.due_on, row: rows.row(task) })),
    ...due.slice(0, SHOWN).map((p) => ({ day: p.due_on, row: <PaymentRow key={p.id} payment={p} budget={budget!} href={SCHEDULE} onToggle={() => togglePaid(p)} /> })),
  ];
  // Tasks already come in their own order: only a day moves one past another.
  if (due.length) together.sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999"));
  const link = { display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 2px" } as const;
  return (
    <div>
      <TaskAlerts hook={hook} />
      <BudgetAlerts budget={budgetHook} />
      {together.length > 0 && <ul role="list" className="ds-group" aria-label={due.length ? all.payments.tasksAndPayments : t.yours}>{together.map((item) => item.row)}</ul>}
      {due.length > 0 && <Link href={SCHEDULE} className="ds-link" style={{ ...link, marginRight: 18 }}>{all.payments.todayAll}</Link>}
      {tasks?.length === 0 && (
        <article className="ds-task" style={due.length ? { marginTop: 10 } : undefined}>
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
          {!open && !due.length && <p className="ds-quiet" style={{ margin: "0 2px", color: "var(--ds-ink)" }}>{t.allDone}</p>}
          <Link href="/plan" className="ds-link" style={link}>
            {open ? t.seeAll(open) : t.addAnother}
          </Link>
        </>
      )}
      {children && <div style={{ marginTop: 10 }}>{children}</div>}
      {tasks && open === 0 && !due.length && <TaskIdeas hook={hook} guests={guests} say={rows.say} title={tasks.length ? t.ideasMore : t.ideasStart} />}
      {rows.over}
    </div>
  );
}
