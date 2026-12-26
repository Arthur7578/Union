import type { Budget } from "@union/shared";
import { OptimisticStore, type OptimisticState } from "./optimisticStore";

export type BudgetState = OptimisticState<"budget", Budget>;

/** One wedding's budget (lib/optimisticStore.ts says how it is saved). */
export class BudgetStore extends OptimisticStore<"budget", Budget> {
  constructor(fetch: () => Promise<Budget>) {
    super("budget", fetch);
  }
}
