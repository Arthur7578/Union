import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "@union/shared";
import { OptimisticStore, RefusedError } from "./optimisticStore";
import * as api from "./tasksApi";
import { answerIdea } from "./useTaskIdeas";
import { taskActions } from "./useTasks";

const db = vi.hoisted(() => ({ calls: [] as unknown[][], result: { data: [] as unknown[] | null, error: null as null | { code?: string; message: string } } }));
vi.mock("./supabaseClient", () => ({
  getBrowserSupabase: () => {
    const query: Record<string, unknown> = { then: (ok: (v: unknown) => void) => ok(db.result) };
    for (const name of ["from", "select", "eq", "order", "upsert", "update", "delete"])
      query[name] = (...args: unknown[]) => (db.calls.push([name, ...args]), query);
    return query;
  },
}));

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id, title: id, due_on: null, owner_name: null, status: "todo", priority: "normal", category: null, note: null,
  created_at: "2026-12-01T10:00:00Z", ...over,
});
const sent = (name: string) => db.calls.filter((c) => c[0] === name);
const settle = () => new Promise((resolve) => setTimeout(resolve));

async function setup() {
  const store = new OptimisticStore<"tasks", Task[]>("tasks", async () => [task("a", { status: "waiting" }), task("b")]);
  await store.load();
  return { store, now: () => store.getState().tasks!, actions: taskActions("w", store) };
}
beforeEach(() => {
  db.calls = [];
  db.result = { data: [{ id: "x" }], error: null };
});

describe("taskActions", () => {
  it("adds several tasks in one save, in the order given", async () => {
    const { now, actions } = await setup();
    const ids = actions.add([{ title: "one", owner_name: "Leo" }, { title: "two" }]);
    expect(now().slice(2)).toMatchObject([{ id: ids[0], title: "one", owner_name: "Leo", status: "todo" }, { id: ids[1], title: "two" }]);
    expect(now()[2].created_at < now()[3].created_at).toBe(true);
    await settle();
    expect(sent("upsert")).toHaveLength(1);
    expect(sent("upsert")[0][1]).toMatchObject([{ title: "one", wedding_id: "w" }, { title: "two", wedding_id: "w" }]);
    expect(actions.add([])).toEqual([]);
  });

  it("sends only what changed, and nothing when nothing did", async () => {
    const { actions } = await setup();
    actions.edit("a", { title: "a", status: "waiting", note: null });
    actions.edit("gone", { title: "x" });
    await settle();
    expect(sent("update")).toEqual([]);
    actions.edit("a", { title: "a", note: "hello" });
    await settle();
    expect(sent("update")).toEqual([["update", { note: "hello" }]]);
  });

  it("marks done and gives back the status before", async () => {
    const { now, actions } = await setup();
    const undo = actions.toggle("a");
    expect(now()[0].status).toBe("done");
    undo();
    expect(now()[0].status).toBe("waiting");
    actions.toggle("a");
    actions.toggle("a");
    expect(now()[0].status).toBe("todo");
  });

  it("deletes, and puts the same task back", async () => {
    const { now, actions } = await setup();
    const undo = actions.remove("a");
    expect(now().map((t) => t.id)).toEqual(["b"]);
    undo();
    expect(now()).toContainEqual(task("a", { status: "waiting" }));
    await settle();
    expect(sent("delete")).toHaveLength(1);
    expect(sent("upsert")[0][1]).toMatchObject([{ id: "a" }]);
  });
});

describe("tasksApi", () => {
  it("reads a wedding's tasks, and says when it cannot", async () => {
    db.result = { data: [task("a")], error: null };
    expect(await api.fetchTasks("w")).toEqual([task("a")]);
    db.result = { data: null, error: { message: "down" } };
    await expect(api.fetchTasks("w")).rejects.toThrow("down");
  });

  it("refuses a change to a task someone deleted", async () => {
    db.result = { data: [], error: null };
    await expect(api.updateTask("a", { title: "x" })).rejects.toBeInstanceOf(RefusedError);
    db.result = { data: null, error: { code: "23514", message: "check" } };
    await expect(api.insertTasks("w", [task("a")])).rejects.toBeInstanceOf(RefusedError);
  });
});

describe("answers to suggested tasks", () => {
  it("are read per wedding", async () => {
    db.result = { data: [{ idea: "music", answer: "added" }], error: null };
    expect(await api.fetchIdeaAnswers("w")).toEqual([{ idea: "music", answer: "added" }]);
    db.result = { data: null, error: { message: "no table" } };
    await expect(api.fetchIdeaAnswers("w")).rejects.toThrow("no table");
  });

  it("are kept once each, and can be taken back", async () => {
    const store = new OptimisticStore<"answers", api.IdeaAnswer[]>("answers", async () => [{ idea: "music", answer: "added" }]);
    await store.load();
    const undo = answerIdea("w", store, "music", "dismissed");
    expect(store.getState().answers).toEqual([{ idea: "music", answer: "dismissed" }]);
    undo();
    expect(store.getState().answers).toEqual([]);
    await settle();
    expect(sent("upsert")[0]).toEqual(["upsert", { idea: "music", answer: "dismissed", wedding_id: "w" }, { onConflict: "wedding_id,idea" }]);
    expect(sent("delete")).toHaveLength(1);
    expect(sent("eq")).toContainEqual(["eq", "idea", "music"]);
  });
});
