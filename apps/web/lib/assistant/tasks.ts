import { isLateTask, isOpenTask, sortTasks, type Task } from "@union/shared";
import { isMany } from "./confirm";
import { missing } from "./missing";
import type { Scope } from "./server";
import { before, fold, given, needChange, recapOf, RefusedByUnion } from "./wedding";

export async function readTasks({ supabase, wedding }: Pick<Scope, "supabase" | "wedding">): Promise<Task[]> {
  const { data, error } = await supabase.from("tasks").select("*").eq("wedding_id", wedding.id).order("created_at").order("id");
  if (error) throw error;
  return data as Task[];
}

export const taskView = (task: Task, today: string) => ({
  id: task.id, title: task.title, status: task.status, due_on: task.due_on, late: isLateTask(task, today),
  owner_name: task.owner_name, priority: task.priority, category: task.category, note: task.note,
});

export async function listTasks(scope: Scope, { include_done, search }: { include_done?: boolean; search?: string }) {
  const all = sortTasks(await readTasks(scope));
  const open = all.filter(isOpenTask);
  const found = search === undefined ? all : all.filter((t) => [t.title, t.owner_name, t.category, t.note].some((text) => fold(text ?? "").includes(fold(search))));
  return {
    open_count: open.length, late_count: open.filter((t) => isLateTask(t, scope.today)).length, done_count: all.length - open.length,
    ...(search === undefined ? {} : { matching_open: found.filter(isOpenTask).length, matching_done: found.filter((t) => !isOpenTask(t)).length }),
    tasks: found.filter((t) => include_done || isOpenTask(t)).map((t) => taskView(t, scope.today)),
  };
}

type Fields = Partial<Pick<Task, "due_on" | "owner_name" | "priority" | "category" | "note">>;

export async function addTasks(scope: Scope, input: { tasks: ({ title: string } & Fields)[] }) {
  const known = new Set((await readTasks(scope)).filter(isOpenTask).map((t) => fold(t.title)));
  const already_open: string[] = [];
  const rows = input.tasks.flatMap((t) => {
    const key = fold(t.title);
    if (known.has(key)) {
      already_open.push(t.title);
      return [];
    }
    known.add(key);
    // Every row names the same columns: a bulk insert needs them alike.
    return [{
      wedding_id: scope.wedding.id, title: t.title, due_on: t.due_on ?? null, owner_name: t.owner_name ?? null,
      priority: t.priority ?? "normal", category: t.category ?? null, note: t.note ?? null,
    }];
  });
  if (!rows.length) return { added: [], already_open };
  if (isMany(rows)) scope.confirm({ add_tasks: rows.map(recapOf), already_open });
  const { data, error } = await scope.supabase.from("tasks").insert(rows).select("*");
  if (error) throw error;
  return { added: (data as Task[]).map((t) => taskView(t, scope.today)), already_open };
}

export async function updateTask(scope: Scope, { task_id, ...fields }: { task_id: string } & Fields & Partial<Pick<Task, "title" | "status">>) {
  const patch = given(fields);
  needChange(patch);
  const was = (await readTasks(scope)).find((t) => t.id === task_id);
  if (!was) throw await missing(scope, task_id, "No such task in this wedding. list_tasks gives them.");
  const { data, error } = await scope.supabase.from("tasks").update(patch).eq("id", task_id).eq("wedding_id", scope.wedding.id).select("*");
  if (error) throw error;
  if (!data.length) throw new RefusedByUnion("This task was deleted in the meantime.");
  return { task: taskView(data[0] as Task, scope.today), before: before(was, patch) };
}
