import { describe, expect, it } from "vitest";
import { isLateTask, isOwnedBy, knownName, nextTasks, parseTaskLines, sortTasks, suggestNames, tasksByMonth, uniqueNames, type Task } from "@union/shared";
import { localDay, monthLabel } from "./dateLabels";

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id, title: id, due_on: null, owner_name: null, status: "todo", priority: "normal", category: null, note: null,
  created_at: "2026-12-01T10:00:00Z", ...over,
});
const ids = (tasks: Task[]) => tasks.map((t) => t.id);
const TODAY = "2027-03-10";

describe("late tasks", () => {
  it("are the open ones whose day has passed, not today's", () => {
    expect(isLateTask(task("a", { due_on: "2027-03-09" }), TODAY)).toBe(true);
    expect(isLateTask(task("a", { due_on: TODAY }), TODAY)).toBe(false);
    expect(isLateTask(task("a", { due_on: "2027-03-09", status: "done" }), TODAY)).toBe(false);
    expect(isLateTask(task("a", { due_on: "2027-03-09", status: "waiting" }), TODAY)).toBe(true);
    expect(isLateTask(task("a"), TODAY)).toBe(false);
  });
});

describe("order", () => {
  it("goes by day, then priority, then as typed, whatever the date format stored", () => {
    expect(ids(sortTasks([
      task("undated"),
      task("second", { due_on: TODAY, created_at: "2026-12-01T10:00:00.002+00:00" }),
      task("first", { due_on: TODAY, created_at: "2026-12-01T10:00:00.001Z" }),
      task("low", { due_on: TODAY, priority: "low", created_at: "2026-01-01T10:00:00Z" }),
      task("high", { due_on: TODAY, priority: "high" }),
      task("before", { due_on: "2027-03-01" }),
    ]))).toEqual(["before", "high", "first", "second", "low", "undated"]);
  });

  it("groups by month, across years, then no date", () => {
    const groups = tasksByMonth([task("n"), task("b", { due_on: "2028-03-01" }), task("a", { due_on: "2027-03-31" }), task("c", { due_on: "2027-03-02" })]);
    expect(groups.map((g) => [g.month, ids(g.tasks)])).toEqual([["2027-03", ["c", "a"]], ["2028-03", ["b"]], [null, ["n"]]]);
    expect(tasksByMonth([])).toEqual([]);
  });
});

describe("nextTasks", () => {
  it("keeps late, due within a week, and high priority without a date", () => {
    expect(ids(nextTasks([
      task("undated"),
      task("urgent", { priority: "high" }),
      task("far, high", { due_on: "2027-03-18", priority: "high" }),
      task("in a week", { due_on: "2027-03-17" }),
      task("late", { due_on: "2026-12-31" }),
      task("done", { due_on: TODAY, status: "done" }),
    ], TODAY))).toEqual(["late", "in a week", "urgent"]);
  });

  it("counts the week over the end of a year", () => {
    const later = ["1", "2", "3"].map((id) => task(id, { due_on: "2028-01-05" }));
    expect(ids(nextTasks([...later, task("b", { due_on: "2028-01-06" })], "2027-12-29"))).toEqual(["1", "2", "3"]);
  });

  it("adds the following ones when few press: nearest day, then by priority", () => {
    expect(ids(nextTasks([task("low", { priority: "low" }), task("plain"), task("far", { due_on: "2027-09-01" }), task("near", { due_on: "2027-05-01" }), task("late", { due_on: "2027-01-01" })], TODAY)))
      .toEqual(["late", "near", "far"]);
    expect(ids(nextTasks([task("low", { priority: "low" }), task("plain"), task("high", { priority: "high" })], TODAY))).toEqual(["high", "plain", "low"]);
    expect(nextTasks([task("a", { status: "done" })], TODAY)).toEqual([]);
  });
});

describe("names", () => {
  it("are listed once, in their first spelling", () => {
    expect(uniqueNames(["Maya", null, " maya ", "", "Leo", undefined])).toEqual(["Maya", "Leo"]);
  });
  it("take the spelling already in use, or none when empty", () => {
    expect(knownName(" leo", ["Leo"])).toBe("Leo");
    expect(knownName(" Ana ", ["Leo"])).toBe("Ana");
    expect(knownName("  ", ["Leo"])).toBeNull();
  });
  it("match a task's owner whatever the capitals; null is nobody", () => {
    expect(isOwnedBy(task("a", { owner_name: "leo" }), "Leo")).toBe(true);
    expect(isOwnedBy(task("a"), "Leo")).toBe(false);
    expect(isOwnedBy(task("a"), null)).toBe(true);
    expect(isOwnedBy(task("a", { owner_name: "Leo" }), null)).toBe(false);
  });
});

describe("suggestNames", () => {
  const known = ["Maya", "Élodie", "Uncle Leo", "Anne-Laure"];
  it("offers everyone when nothing is typed, or when a name in use is set", () => {
    expect(suggestNames(" ", known)).toEqual({ offered: known, current: null });
    expect(suggestNames("maya", known)).toEqual({ offered: known, current: "Maya" });
  });
  it("offers names by the first letters of any word, accents aside", () => {
    expect(suggestNames("el", known).offered).toEqual(["Élodie"]);
    expect(suggestNames("L", known).offered).toEqual(["Uncle Leo", "Anne-Laure"]);
    expect(suggestNames("uncle l", known).offered).toEqual(["Uncle Leo"]);
    expect(suggestNames("aya", known).offered).toEqual([]);
  });
});

describe("parseTaskLines", () => {
  it("makes one task per line, without list marks", () => {
    expect(parseTaskLines("- One\r\n• Two\n\n3. Three\n[ ] Four\n- [x] Five\n☐ Six\n   ").map((l) => l.title)).toEqual(["One", "Two", "Three", "Four", "Five", "Six"]);
  });
  it("leaves what only looks like a mark", () => {
    expect(parseTaskLines("3 tables à louer\n10.30 call\n-5 °C plan?").map((l) => l.title)).toEqual(["3 tables à louer", "10.30 call", "-5 °C plan?"]);
  });
  it("keeps a line too long for a title whole, in the note", () => {
    const long = "word ".repeat(60).trim();
    const [line] = parseTaskLines(long);
    expect(line.title.length).toBeLessThanOrEqual(200);
    expect(line.title.endsWith("…")).toBe(true);
    expect(line.note).toBe(long);
  });
});

describe("dates shown", () => {
  it("names a month in the reader's language", () => {
    expect(monthLabel("2027-02", "fr")).toBe("Février 2027");
    expect(monthLabel("2027-12-31", "en")).toBe("December 2027");
  });
  it("gives today where the device is", () => {
    expect(localDay(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  });
});
