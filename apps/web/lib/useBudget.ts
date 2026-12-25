"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  findSupplier,
  rivalChoices,
  type Budget,
  type BudgetLine,
  type BudgetQuote,
  type BudgetSupplier,
  type SupplierDeal,
} from "@union/shared";
import * as api from "./budgetApi";
import { BudgetStore, type BudgetState } from "./budgetStore";

const EMPTY: BudgetState = { budget: null, loadFailed: false, saveFailed: false, refused: 0 };
const stores = new Map<string, BudgetStore>();

function storeFor(weddingId: string): BudgetStore {
  let store = stores.get(weddingId);
  if (!store) stores.set(weddingId, (store = new BudgetStore(() => api.fetchBudget(weddingId))));
  return store;
}

export type LineDraft = Pick<BudgetLine, "name" | "category" | "service" | "quantity">;
export type QuoteDraft = Pick<
  BudgetQuote,
  "name" | "unit_price" | "is_flat" | "to_confirm" | "note" | "included" | "options" | "line_ids"
> & { supplier: string; delivery_fee: number | null };
export type SupplierDraft = Pick<BudgetSupplier, "name" | "delivery_fee" | "services">;

const patchQuotes = (budget: Budget, ids: readonly string[], patch: Partial<BudgetQuote>): Budget => ({
  ...budget,
  quotes: budget.quotes.map((q) => (ids.includes(q.id) ? { ...q, ...patch } : q)),
});

const sameLines = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));

export function budgetActions(weddingId: string, store: BudgetStore) {
  const now = () => store.getState().budget;
  const actions = {
    addLine(input: LineDraft): string {
      const line: BudgetLine = { ...input, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      store.change(`line:${line.id}`, (b) => ({ ...b, lines: [...b.lines, line] }), () => api.insertLine(weddingId, line));
      return line.id;
    },
    editLine(id: string, patch: Partial<LineDraft>) {
      store.change(
        `edit:${Object.keys(patch).sort().join()}:${id}`,
        (b) => ({ ...b, lines: b.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }),
        () => api.updateLine(id, patch),
      );
    },
    /** Its own offers go with it; a package stays for its other lines, at a
     *  price to confirm (the database does the same). */
    removeLine(id: string) {
      store.change(
        `remove:${id}`,
        (b) => ({
          ...b,
          lines: b.lines.filter((l) => l.id !== id),
          quotes: b.quotes.flatMap((q) => {
            if (!q.line_ids.includes(id)) return [q];
            const line_ids = q.line_ids.filter((l) => l !== id);
            return line_ids.length ? [{ ...q, line_ids, to_confirm: true }] : [];
          }),
        }),
        () => api.deleteLine(id),
      );
    },
    /** Chooses an offer in place of those chosen for the same lines. Gives the
     *  way back: this one out, the others in again. */
    choose(quoteId: string): () => void {
      const quote = now()?.quotes.find((q) => q.id === quoteId);
      const replaced = quote ? rivalChoices(now()!, quote).map((o) => o.quote.id) : [];
      const at = new Date().toISOString();
      store.change(
        `choose:${quoteId}`,
        (b) => patchQuotes(patchQuotes(b, replaced, { chosen_at: null }), [quoteId], { chosen_at: at }),
        () => api.chooseQuote(quoteId),
      );
      return () => {
        actions.unchoose(quoteId);
        for (const id of replaced) actions.choose(id);
      };
    },
    unchoose(quoteId: string) {
      store.change(`choose:${quoteId}`, (b) => patchQuotes(b, [quoteId], { chosen_at: null }), () => api.unchooseQuote(quoteId));
    },
    /** Signs everything chosen from this supplier and not signed yet. Gives
     *  the way back. */
    sign(deal: SupplierDeal): () => void {
      const at = new Date().toISOString();
      const ids = deal.unsigned.map((o) => o.quote.id);
      store.change(`sign:${deal.supplier.id}:${at}`, (b) => patchQuotes(b, ids, { signed_at: at }), () => api.signQuotes(ids, at));
      return () => actions.unsign(ids);
    },
    unsign(quoteIds: string[]) {
      store.change(`unsign:${quoteIds.join()}`, (b) => patchQuotes(b, quoteIds, { signed_at: null }), () => api.unsignQuotes(quoteIds));
    },
    /** Adds an offer or edits one. Its supplier is found by name, or created;
     *  the delivery fee is the supplier's, so it applies to all their lines. */
    saveQuote(draft: QuoteDraft, existing?: BudgetQuote): string {
      const known = findSupplier(now()?.suppliers ?? [], draft.supplier);
      const supplier: BudgetSupplier = {
        id: known?.id ?? crypto.randomUUID(),
        name: known?.name ?? draft.supplier.trim(),
        delivery_fee: draft.delivery_fee,
        services: known?.services ?? [],
      };
      const { name, unit_price, is_flat, to_confirm, note, included, options, line_ids } = draft;
      // Other lines, or no price any more: it is not what was chosen.
      const holds = !!existing && unit_price !== null && sameLines(existing.line_ids, line_ids);
      const quote: BudgetQuote = {
        id: existing?.id ?? crypto.randomUUID(),
        supplier_id: supplier.id,
        name, unit_price, is_flat, to_confirm, note, included, options, line_ids,
        chosen_at: holds ? existing.chosen_at : null,
        signed_at: holds ? existing.signed_at : null,
      };
      store.change(
        `quote:${quote.id}`,
        (b) => ({
          ...b,
          suppliers: known ? b.suppliers.map((s) => (s.id === known.id ? supplier : s)) : [...b.suppliers, supplier],
          quotes: existing ? b.quotes.map((q) => (q.id === quote.id ? quote : q)) : [...b.quotes, quote],
        }),
        async () => {
          if (!known || known.delivery_fee !== supplier.delivery_fee) await api.upsertSupplier(weddingId, supplier);
          await api.saveQuote(weddingId, quote);
        },
      );
      return quote.id;
    },
    removeQuote(id: string) {
      store.change(`unquote:${id}`, (b) => ({ ...b, quotes: b.quotes.filter((q) => q.id !== id) }), () => api.deleteQuote(id));
    },
    /** Adds a supplier, with or without an offer to come, or edits one. */
    saveSupplier(draft: SupplierDraft, id?: string): string {
      const supplier: BudgetSupplier = { ...draft, id: id ?? crypto.randomUUID() };
      store.change(
        `supplier:${supplier.id}`,
        (b) => ({ ...b, suppliers: id ? b.suppliers.map((s) => (s.id === id ? supplier : s)) : [...b.suppliers, supplier] }),
        () => api.upsertSupplier(weddingId, supplier),
      );
      return supplier.id;
    },
    removeSupplier(id: string) {
      store.change(
        `unsupplier:${id}`,
        (b) => ({ ...b, suppliers: b.suppliers.filter((s) => s.id !== id), quotes: b.quotes.filter((q) => q.supplier_id !== id) }),
        () => api.deleteSupplier(id),
      );
    },
  };
  return actions;
}

const never = () => () => {};

/** The wedding's budget and what can be done to it (lib/budgetStore.ts). */
export function useBudget(weddingId: string | undefined) {
  const store = weddingId ? storeFor(weddingId) : null;
  const state = useSyncExternalStore(store?.subscribe ?? never, store?.getState ?? (() => EMPTY), () => EMPTY);
  useEffect(() => {
    void store?.load();
  }, [store]);
  const actions = useMemo(() => (weddingId && store ? budgetActions(weddingId, store) : null), [weddingId, store]);
  return { ...state, actions, reload: store?.load, retry: store?.retry };
}
