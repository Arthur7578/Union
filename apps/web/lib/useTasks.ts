"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Task } from "@union/shared";
import { OptimisticStore, type OptimisticState } from "./optimisticStore";
import * as api from "./tasksApi";

type TaskStore = OptimisticStore<"tasks", Task[]>;

const EMPTY: OptimisticState<"tasks", Task[]> = { tasks: null, loadFailed: false, saveFailed: false, refused: 0 };
const stores = new Map<string, TaskStore>();

function storeFor(weddingId: string): TaskStore {
  let store = stores.get(weddingId);
  if (!store) stores.set(weddingId, (store = new OptimisticStore("tasks", () => api.fetchTasks(weddingId))));
  return store;
}

export type NewTask = Pick<Task, "title"> & Partial<api.TaskFields>;

export function taskActions(weddingId: string, store: TaskStore) {
  const find = (id: string) => store.getState().tasks?.find((t) => t.id === id);
  const put = (tasks: Task[]) =>
    store.change(`add:${tasks[0].id}`, (all) => [...all, ...tasks], () => api.insertTasks(weddingId, tasks));
  const actions = {
    /** Adds tasks in the order given, in one go. */
    add(inputs: NewTask[]): string[] {
      if (!inputs.length) return [];
      const now = Date.now();
      const tasks = inputs.map((input, i): Task => ({
        due_on: null, owner_name: null, status: "todo", priority: "normal", category: null, note: null,
        ...input,
        id: crypto.randomUUID(),
        // A millisecond apart, so a pasted list keeps its order.
        created_at: new Date(now + i).toISOString(),
      }));
      put(tasks);
      return tasks.map((t) => t.id);
    },
    /** Sends only what changed: someone else may be editing the rest. */
    edit(id: string, fields: Partial<api.TaskFields>) {
      const task = find(id);
      if (!task) return;
      const patch = Object.fromEntries(
        Object.entries(fields).filter(([key, value]) => task[key as keyof api.TaskFields] !== value),
      ) as Partial<api.TaskFields>;
      if (!Object.keys(patch).length) return;
      store.change(
        `edit:${Object.keys(patch).sort().join()}:${id}`,
        (all) => all.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        () => api.updateTask(id, patch),
      );
    },
    /** Marks done, or to do again. Gives the way back to the status before. */
    toggle(id: string): () => void {
      const before = find(id)?.status ?? "todo";
      actions.edit(id, { status: before === "done" ? "todo" : "done" });
      return () => actions.edit(id, { status: before });
    },
    /** Deletes a task. Gives the way back. */
    remove(id: string): () => void {
      const task = find(id);
      store.change(`remove:${id}`, (all) => all.filter((t) => t.id !== id), () => api.deleteTask(id));
      return () => task && put([task]);
    },
  };
  return actions;
}

const never = () => () => {};

/** The wedding's tasks and what can be done to them (lib/optimisticStore.ts). */
export function useTasks(weddingId: string | undefined) {
  const store = weddingId ? storeFor(weddingId) : null;
  const state = useSyncExternalStore(store?.subscribe ?? never, store?.getState ?? (() => EMPTY), () => EMPTY);
  useEffect(() => {
    void store?.load();
  }, [store]);
  const actions = useMemo(() => (weddingId && store ? taskActions(weddingId, store) : null), [weddingId, store]);
  return { ...state, actions, reload: store?.load, retry: store?.retry };
}
