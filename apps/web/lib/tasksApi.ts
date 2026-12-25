"use client";

import type { Task } from "@union/shared";
import { throwIfFailed } from "./budgetApi";
import { RefusedError } from "./optimisticStore";
import { getBrowserSupabase } from "./supabaseClient";

export type TaskFields = Omit<Task, "id" | "created_at">;

export async function fetchTasks(weddingId: string): Promise<Task[]> {
  const { data, error } = await getBrowserSupabase().from("tasks").select("*").eq("wedding_id", weddingId).order("created_at").order("id");
  if (error) throw new Error(error.message);
  // The database checks the status and the priority; its types say string.
  return (data ?? []) as Task[];
}

/** Ids are made in the browser and rows upserted, so a save whose answer was
 *  lost can be sent again without adding the tasks twice. */
export async function insertTasks(weddingId: string, tasks: Task[]): Promise<void> {
  const { error } = await getBrowserSupabase()
    .from("tasks")
    .upsert(tasks.map((task) => ({ ...task, wedding_id: weddingId })), { onConflict: "id" });
  throwIfFailed(error);
}

export async function updateTask(id: string, patch: Partial<TaskFields>): Promise<void> {
  const { data, error } = await getBrowserSupabase().from("tasks").update(patch).eq("id", id).select("id");
  throwIfFailed(error);
  if (!data?.length) throw new RefusedError("task is gone");
}

export async function deleteTask(id: string): Promise<void> {
  const { error } = await getBrowserSupabase().from("tasks").delete().eq("id", id);
  throwIfFailed(error);
}
