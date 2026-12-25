/**
 * The couple's tasks (Plan › Coming up, and the next ones on Today). A point
 * to check is a task with only a title. Days are "YYYY-MM-DD" strings, and
 * `today` is always given, so nothing here depends on the clock.
 */

export const TASK_STATUSES = ["todo", "doing", "waiting", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_PRIORITIES = ["high", "normal", "low"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export type Task = {
  id: string;
  title: string;
  due_on: string | null;
  /** Anyone who helps, as typed: they need no Union account. */
  owner_name: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  category: string | null;
  note: string | null;
  created_at: string;
};

export const TASK_TITLE_MAX = 200;
export const TASK_NOTE_MAX = 2000;

export const isOpenTask = (task: Task) => task.status !== "done";
export const isLateTask = (task: Task, today: string) => isOpenTask(task) && task.due_on !== null && task.due_on < today;

/** By day (no day last), then priority, then the order they were typed in. */
export function sortTasks(tasks: readonly Task[]): Task[] {
  const rank = (t: Task) => TASK_PRIORITIES.indexOf(t.priority);
  return [...tasks].sort(
    (a, b) =>
      (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") ||
      rank(a) - rank(b) ||
      Date.parse(a.created_at) - Date.parse(b.created_at),
  );
}

/** Sorted tasks under their month ("YYYY-MM"), then those with no date (null). */
export function tasksByMonth(tasks: readonly Task[]): { month: string | null; tasks: Task[] }[] {
  const groups: { month: string | null; tasks: Task[] }[] = [];
  for (const task of sortTasks(tasks)) {
    const month = task.due_on?.slice(0, 7) ?? null;
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.tasks.push(task);
    else groups.push({ month, tasks: [task] });
  }
  return groups;
}

const fold = (name: string) => name.trim().toLowerCase();

/** Names once each, whatever their capitals: the first spelling wins. */
export function uniqueNames(names: readonly (string | null | undefined)[]): string[] {
  const seen = new Map<string, string>();
  for (const name of names) if (name?.trim() && !seen.has(fold(name))) seen.set(fold(name), name.trim());
  return [...seen.values()];
}

/** What was typed, in the spelling already in use; null when empty. */
export function knownName(typed: string, known: readonly string[]): string | null {
  return known.find((k) => fold(k) === fold(typed)) ?? (typed.trim() || null);
}

const plain = (text: string) => fold(text.normalize("NFD").replace(/\p{Diacritic}/gu, ""));

/** The names to offer under a name field. Nothing typed, or a name already in
 *  use: all of them, so another is one tap away. Otherwise those with a word
 *  starting with what was typed, accents and capitals aside. */
export function suggestNames(typed: string, known: readonly string[]): { offered: string[]; current: string | null } {
  const current = known.find((name) => fold(name) === fold(typed)) ?? null;
  const start = plain(typed);
  if (current || !start) return { offered: [...known], current };
  return {
    offered: known.filter((name) => plain(name).startsWith(start) || plain(name).split(/[\s-]+/).some((word) => word.startsWith(start))),
    current,
  };
}

export const isOwnedBy = (task: Task, name: string | null) =>
  name === null ? task.owner_name === null : task.owner_name !== null && fold(task.owner_name) === fold(name);

export const NEXT_TASK_DAYS = 7;

function addDays(day: string, count: number): string {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + count);
  return at.toISOString().slice(0, 10);
}

/** The last day Today looks ahead to, for tasks and payments alike. */
export const nextDays = (today: string) => addDays(today, NEXT_TASK_DAYS);

/** Today shows at least this many while there are open tasks. */
export const NEXT_TASK_MIN = 3;

/** What Today shows: late, then due within a week, then high priority with no
 *  date. When those are few, the following ones: nearest day first, then
 *  without a date, by priority. */
export function nextTasks(tasks: readonly Task[], today: string): Task[] {
  const until = nextDays(today);
  const open = sortTasks(tasks.filter(isOpenTask));
  const presses = (t: Task) => (t.due_on ? t.due_on <= until : t.priority === "high");
  const pressing = open.filter(presses);
  return [...pressing, ...open.filter((t) => !presses(t)).slice(0, Math.max(0, NEXT_TASK_MIN - pressing.length))];
}

/** One task per line of a typed or pasted text. List marks ("- ", "• ",
 *  "[ ] ", "1. ") go. A line too long for a title is kept whole in the note. */
export function parseTaskLines(text: string): { title: string; note: string | null }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[-*•–]\s+|\d{1,3}[.)]\s+)?(?:\[[ xX]?\]\s*|[☐☑✓]\s*)?/, "").trim())
    .filter(Boolean)
    .map((line) =>
      line.length <= TASK_TITLE_MAX
        ? { title: line, note: null }
        : { title: `${line.slice(0, TASK_TITLE_MAX - 1).trimEnd()}…`, note: line.slice(0, TASK_NOTE_MAX) },
    );
}
