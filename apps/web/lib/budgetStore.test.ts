import { describe, expect, it, vi } from "vitest";
import type { Budget } from "@union/shared";
import { BudgetRefusedError, throwIfFailed } from "./budgetApi";
import { BudgetStore } from "./budgetStore";

const empty: Budget = { lines: [], suppliers: [], quotes: [], categories: [], moments: [], target: null, payments: [] };
const named = (name: string): Budget => ({ ...empty, suppliers: [{ id: "s", name, delivery_fee: null, services: [], place: null, website: null, note: null, contacts: [] }] });
const shown = (store: BudgetStore) => store.getState().budget?.suppliers[0]?.name;
const settle = () => new Promise((resolve) => setTimeout(resolve));

/** A request the test answers when it wants to. */
function deferred<T = void>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
}

async function loaded(fetch = vi.fn(async () => named("stored"))) {
  const store = new BudgetStore(fetch);
  await store.load();
  return { store, fetch };
}

describe("BudgetStore", () => {
  it("shows a change at once and reads the stored budget back after it", async () => {
    const { store, fetch } = await loaded();
    const sent = deferred();
    store.change("a", () => named("mine"), () => sent.promise);
    expect(shown(store)).toBe("mine");
    expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockResolvedValue(named("mine, stored"));
    sent.resolve();
    await settle();
    expect(shown(store)).toBe("mine, stored");
  });

  it("sends changes in order, one at a time, and only the last value of the same thing", async () => {
    const { store } = await loaded();
    const first = deferred();
    const log: string[] = [];
    const send = (name: string, wait?: Promise<void>) => async () => {
      log.push(name);
      await wait;
    };
    store.change("quantity", (b) => b, send("1", first.promise));
    store.change("quantity", (b) => b, send("2"));
    store.change("quantity", (b) => b, send("3"));
    store.change("choice", (b) => b, send("chosen"));
    await settle();
    expect(log).toEqual(["1"]);
    first.resolve();
    await settle();
    expect(log).toEqual(["1", "3", "chosen"]);
  });

  it("keeps a change on screen when it cannot be stored, and stores it on retry", async () => {
    const { store, fetch } = await loaded();
    const send = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    store.change("a", () => named("mine"), send);
    await settle();
    expect(store.getState()).toMatchObject({ saveFailed: true, refused: 0 });
    // Opening another page must not bring the old budget back meanwhile.
    await store.load();
    expect(shown(store)).toBe("mine");
    fetch.mockResolvedValue(named("mine"));
    await store.retry();
    expect(send).toHaveBeenCalledTimes(2);
    expect(store.getState().saveFailed).toBe(false);
  });

  it("goes back to the stored budget when the database refuses, dropping what followed", async () => {
    const { store } = await loaded();
    const after = vi.fn(async () => {});
    store.change("a", () => named("mine"), async () => {
      throw new BudgetRefusedError("signed");
    });
    store.change("b", () => named("mine too"), after);
    await settle();
    expect(store.getState()).toMatchObject({ refused: 1, saveFailed: false });
    expect(shown(store)).toBe("stored");
    expect(after).not.toHaveBeenCalled();
  });

  it("ignores a read that started before a change", async () => {
    const slow = deferred<Budget>();
    const { store, fetch } = await loaded();
    fetch.mockReturnValueOnce(slow.promise);
    const reading = store.load();
    const sent = deferred();
    store.change("a", () => named("mine"), () => sent.promise);
    slow.resolve(named("old"));
    await reading;
    expect(shown(store)).toBe("mine");
  });

  it("says when the budget cannot be read, takes no change then, and recovers", async () => {
    const { store, fetch } = await loaded(vi.fn(async () => Promise.reject(new Error("offline"))) as never);
    expect(store.getState()).toMatchObject({ budget: null, loadFailed: true });
    const send = vi.fn(async () => {});
    store.change("a", (b) => b, send);
    expect(send).not.toHaveBeenCalled();
    fetch.mockResolvedValue(named("stored"));
    await store.load();
    expect(store.getState()).toMatchObject({ loadFailed: false });
  });
});

describe("throwIfFailed", () => {
  it("tells a refusal from a failure that may pass", () => {
    expect(() => throwIfFailed(null)).not.toThrow();
    for (const code of ["23514", "23503", "23505", "22003", "42501"]) expect(() => throwIfFailed({ code, message: "x" })).toThrow(BudgetRefusedError);
    for (const code of ["", undefined, "PGRST301", "57014"]) {
      expect(() => throwIfFailed({ code, message: "x" })).toThrow(Error);
      expect(() => throwIfFailed({ code, message: "x" })).not.toThrow(BudgetRefusedError);
    }
  });
});
