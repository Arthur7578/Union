/** The database turned a change down: trying again would not help. */
export class RefusedError extends Error {}

export type SaveState = {
  loadFailed: boolean;
  /** A change is shown but not stored: the couple can try again. */
  saveFailed: boolean;
  /** Counts the changes the database turned down; each reloads the data. */
  refused: number;
};

/** The data under its own name ("budget", "tasks"), and how saving goes. */
export type OptimisticState<K extends string, T> = SaveState & Record<K, T | null>;

type Write = { key: string; send: () => Promise<void> };

/**
 * One wedding's data, shared by every page that shows it, so a change made on
 * one is there on the others however quickly the couple goes back.
 *
 * A change shows at once and is stored behind, one at a time and in order. If
 * storing fails, the change stays on screen and waits for "try again"; if the
 * database refuses it, the stored data comes back.
 */
export class OptimisticStore<K extends string, T> {
  private state: OptimisticState<K, T>;
  private listeners = new Set<() => void>();
  private queue: Write[] = [];
  private sending = false;
  private changes = 0;

  constructor(private readonly key: K, private readonly fetch: () => Promise<T>) {
    this.state = { [key]: null, loadFailed: false, saveFailed: false, refused: 0 } as OptimisticState<K, T>;
  }

  getState = (): OptimisticState<K, T> => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<SaveState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  private show(data: T) {
    this.set({ [this.key]: data } as Partial<SaveState>);
  }

  /** Reads the stored data, unless a change is still on its way: the answer
   *  would show the couple the data from before it. */
  load = async (): Promise<void> => {
    const before = this.changes;
    if (this.queue.length) return;
    this.set({ loadFailed: false });
    try {
      const data = await this.fetch();
      if (before === this.changes) this.show(data);
    } catch {
      if (before === this.changes) this.set({ loadFailed: true });
    }
  };

  /** `key` names what is being set: a newer value replaces one still waiting. */
  change(key: string, apply: (data: T) => T, send: () => Promise<void>): void {
    const data = this.state[this.key];
    if (!data) return;
    this.changes += 1;
    this.show(apply(data));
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
      if (!(error instanceof RefusedError)) {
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
