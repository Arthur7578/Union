import type { Budget } from "@union/shared";
import { BudgetRefusedError } from "./budgetApi";

export type BudgetState = {
  budget: Budget | null;
  loadFailed: boolean;
  /** A change is shown but not stored: the couple can try again. */
  saveFailed: boolean;
  /** Counts the changes the database turned down; each reloads the budget. */
  refused: number;
};

type Write = { key: string; send: () => Promise<void> };

/**
 * One wedding's budget, shared by every page that shows it, so a choice made
 * on a line is there on the list however quickly the couple goes back.
 *
 * A change shows at once and is stored behind, one at a time and in order. If
 * storing fails, the change stays on screen and waits for "try again"; if the
 * database refuses it, the stored budget comes back.
 */
export class BudgetStore {
  private state: BudgetState = { budget: null, loadFailed: false, saveFailed: false, refused: 0 };
  private listeners = new Set<() => void>();
  private queue: Write[] = [];
  private sending = false;
  private changes = 0;

  constructor(private readonly fetch: () => Promise<Budget>) {}

  getState = (): BudgetState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<BudgetState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  /** Reads the stored budget, unless a change is still on its way: the answer
   *  would show the couple the budget from before it. */
  load = async (): Promise<void> => {
    const before = this.changes;
    if (this.queue.length) return;
    this.set({ loadFailed: false });
    try {
      const budget = await this.fetch();
      if (before === this.changes) this.set({ budget });
    } catch {
      if (before === this.changes) this.set({ loadFailed: true });
    }
  };

  /** `key` names what is being set: a newer value replaces one still waiting. */
  change(key: string, apply: (budget: Budget) => Budget, send: () => Promise<void>): void {
    if (!this.state.budget) return;
    this.changes += 1;
    this.set({ budget: apply(this.state.budget) });
    const waiting = this.sending ? 1 : 0;
    const last = this.queue.length - 1;
    if (last >= waiting && this.queue[last].key === key) this.queue[last] = { key, send };
    else this.queue.push({ key, send });
    void this.flush();
  }

  retry = (): Promise<void> => this.flush();

  private async flush(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    try {
      while (this.queue.length) {
        await this.queue[0].send();
        this.queue.shift();
        if (this.state.saveFailed) this.set({ saveFailed: false });
      }
    } catch (error) {
      if (!(error instanceof BudgetRefusedError)) {
        this.set({ saveFailed: true });
        return;
      }
      this.queue = [];
      this.changes += 1;
      this.set({ saveFailed: false, refused: this.state.refused + 1 });
    } finally {
      this.sending = false;
    }
    await this.load();
  }
}
