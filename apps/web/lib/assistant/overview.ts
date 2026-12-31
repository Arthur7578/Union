import { duePayments, isOpenTask, isLateTask, nextTasks } from "@union/shared";
import { readBudget } from "@/lib/budgetRead";
import { budgetSummary, paymentView } from "./budget";
import { guestCounts, readGuests } from "./guests";
import type { Scope } from "./server";
import { weddingView } from "./wedding";
import { readTasks, taskView } from "./tasks";

const DAY = 24 * 60 * 60 * 1000;

export async function overview(scope: Scope) {
  const { supabase, today } = scope;
  const { allow_rsvp_maybe, default_locale, you, ...wedding } = weddingView(scope.wedding);
  const [{ list, diets }, tasks, budget] = await Promise.all([readGuests(scope), readTasks(scope), readBudget(supabase, wedding.id)]);
  const open = tasks.filter(isOpenTask);
  return {
    today,
    you,
    wedding: {
      ...wedding, language: default_locale, maybe_is_a_reply: allow_rsvp_maybe,
      days_left: wedding.first_day ? Math.round((Date.parse(wedding.first_day) - Date.parse(today)) / DAY) : null,
    },
    guests: { ...guestCounts(list), with_a_diet: diets.size },
    tasks: { open: open.length, late: open.filter((t) => isLateTask(t, today)).length, next: nextTasks(tasks, today).map((t) => taskView(t, today)) },
    budget: budgetSummary(budget),
    payments_late_or_due_within_7_days: duePayments(budget.payments, today).map(paymentView(budget, today)),
  };
}
