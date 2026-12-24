"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  findSupplier,
  type Budget,
  type BudgetLine,
  type BudgetQuote,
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

export type QuoteDraft = Pick<BudgetQuote, "unit_price" | "is_flat" | "to_confirm" | "note"> & {
  supplier: string;
  delivery_fee: number | null;
};

const patchLines = (budget: Budget, ids: readonly string[], patch: Partial<BudgetLine>): Budget => ({
  ...budget,
  lines: budget.lines.map((l) => (ids.includes(l.id) ? { ...l, ...patch } : l)),
});

export function budgetActions(weddingId: string, store: BudgetStore) {
  const actions = {
    addLine(input: Pick<BudgetLine, "name" | "category" | "quantity">): string {
      const line: BudgetLine = { ...input, id: crypto.randomUUID(), chosen_quote_id: null, signed_at: null, created_at: new Date().toISOString() };
      store.change(`line:${line.id}`, (b) => ({ ...b, lines: [...b.lines, line] }), () => api.insertLine(weddingId, line));
      return line.id;
    },
    editLine(id: string, patch: Partial<Pick<BudgetLine, "name" | "category" | "quantity">>) {
      store.change(`edit:${Object.keys(patch).sort().join()}:${id}`, (b) => patchLines(b, [id], patch), () => api.updateLine(id, patch));
    },
    removeLine(id: string) {
      store.change(
        `remove:${id}`,
        (b) => ({ ...b, lines: b.lines.filter((l) => l.id !== id), quotes: b.quotes.filter((q) => q.line_id !== id) }),
        () => api.deleteLine(id),
      );
    },
    choose(lineId: string, quoteId: string | null) {
      store.change(`choose:${lineId}`, (b) => patchLines(b, [lineId], { chosen_quote_id: quoteId }), () => api.updateLine(lineId, { chosen_quote_id: quoteId }));
    },
    /** Signs every line that chose this supplier and is not signed yet. */
    sign(deal: SupplierDeal) {
      const at = new Date().toISOString();
      const quoteIds = deal.unsigned.flatMap((l) => (l.chosen_quote_id ? [l.chosen_quote_id] : []));
      store.change(`sign:${deal.supplier.id}:${at}`, (b) => patchLines(b, deal.unsigned.map((l) => l.id), { signed_at: at }), () => api.signQuotes(quoteIds, at));
    },
    unsign(lineIds: string[]) {
      store.change(`unsign:${lineIds.join()}`, (b) => patchLines(b, lineIds, { signed_at: null }), () => api.unsignLines(lineIds));
    },
    /** Adds a quote or edits one. Its supplier is found by name, or created;
     *  the delivery fee is the supplier's, so it applies to all their lines. */
    saveQuote(lineId: string, draft: QuoteDraft, existing?: BudgetQuote): string {
      const known = findSupplier(store.getState().budget?.suppliers ?? [], draft.supplier);
      const supplier = { id: known?.id ?? crypto.randomUUID(), name: known?.name ?? draft.supplier.trim(), delivery_fee: draft.delivery_fee };
      const quote: BudgetQuote = {
        id: existing?.id ?? crypto.randomUUID(),
        line_id: lineId,
        supplier_id: supplier.id,
        unit_price: draft.unit_price,
        is_flat: draft.is_flat,
        to_confirm: draft.to_confirm,
        note: draft.note,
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
          await api.upsertQuote(weddingId, quote);
        },
      );
      return quote.id;
    },
    removeQuote(id: string) {
      store.change(
        `unquote:${id}`,
        (b) => ({
          ...b,
          lines: b.lines.map((l) => (l.chosen_quote_id === id ? { ...l, chosen_quote_id: null } : l)),
          quotes: b.quotes.filter((q) => q.id !== id),
        }),
        () => api.deleteQuote(id),
      );
    },
    setDelivery(supplierId: string, delivery_fee: number | null) {
      const supplier = store.getState().budget?.suppliers.find((s) => s.id === supplierId);
      if (!supplier) return;
      const next = { ...supplier, delivery_fee };
      store.change(
        `delivery:${supplierId}`,
        (b) => ({ ...b, suppliers: b.suppliers.map((s) => (s.id === supplierId ? next : s)) }),
        () => api.upsertSupplier(weddingId, next),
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
