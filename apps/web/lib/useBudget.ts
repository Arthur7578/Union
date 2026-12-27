"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  findSupplier,
  isPaid,
  lineSupply,
  rivalChoices,
  type Budget,
  type BudgetCategory,
  type BudgetLine,
  type BudgetPayment,
  type BudgetQuote,
  type BudgetSupplier,
  type Progress,
  type Supply,
  type SupplierDeal,
  type SupplyStatus,
  type VendorContact,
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

export type LineDraft = Pick<BudgetLine, "name" | "category" | "service" | "quantity" | "planned_amount" | "moment_ids" | "handled_by">;
export type QuoteDraft = Pick<
  BudgetQuote,
  "name" | "unit_price" | "is_flat" | "to_confirm" | "note" | "included" | "options" | "line_ids"
> & {
  /** Null when the couple makes it; `made_by` then says who. */
  supplier: string | null; delivery_fee: number | null; made_by?: string | null;
  sourcing?: BudgetQuote["sourcing"];
  /** As typed, when that was without tax; `unit_price` is then with it. */
  price_excl_tax?: number | null; tax_rate?: number | null;
};
export type SupplierDraft = Pick<BudgetSupplier, "name" | "delivery_fee" | "services" | "place" | "website" | "note">;
export type ContactDraft = Omit<VendorContact, "id" | "supplier_id">;
export type PaymentDraft = Omit<BudgetPayment, "id" | "created_at">;

const patchQuotes = (budget: Budget, ids: readonly string[], patch: Partial<BudgetQuote>): Budget => ({
  ...budget,
  quotes: budget.quotes.map((q) => (ids.includes(q.id) ? { ...q, ...patch } : q)),
});

const patchPayment = (budget: Budget, id: string, patch: Partial<BudgetPayment>): Budget => ({
  ...budget,
  payments: budget.payments.map((p) => (p.id === id ? { ...p, ...patch } : p)),
});

const patchContacts = (budget: Budget, supplierId: string, change: (contacts: VendorContact[]) => VendorContact[]): Budget => ({
  ...budget,
  suppliers: budget.suppliers.map((s) => (s.id === supplierId ? { ...s, contacts: change(s.contacts) } : s)),
});

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The theme already known under this name, whatever its capitals (the
 *  database does the same), and the budget with it if it is new. */
function withCategory(budget: Budget, typed: string | null): { budget: Budget; category: string | null } {
  const name = typed?.trim();
  if (!name) return { budget, category: null };
  const known = budget.categories.find((c) => sameName(c.name, name));
  if (known) return { budget, category: known.name };
  return { budget: { ...budget, categories: [...budget.categories, { name, planned_amount: null, complete: false }] }, category: name };
}

const sameLines = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));

export function budgetActions(weddingId: string, store: BudgetStore) {
  const now = () => store.getState().budget;
  const suppliesOf = (ids: string[]): Supply[] => (now()?.lines ?? []).filter((l) => ids.includes(l.id)).flatMap((l) => lineSupply(now()!, l) ?? []);
  const actions = {
    addLine(input: LineDraft): string {
      const line: BudgetLine = { ...input, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      store.change(`line:${line.id}`, (b) => {
        const filed = withCategory(b, line.category);
        return { ...filed.budget, lines: [...b.lines, { ...line, category: filed.category }] };
      }, () => api.insertLine(weddingId, line));
      return line.id;
    },
    editLine(id: string, patch: Partial<LineDraft>) {
      store.change(
        `edit:${Object.keys(patch).sort().join()}:${id}`,
        (b) => {
          const filed = withCategory(b, patch.category ?? null);
          const now = "category" in patch ? { ...patch, category: filed.category } : patch;
          return { ...filed.budget, lines: b.lines.map((l) => (l.id === id ? { ...l, ...now } : l)) };
        },
        () => api.updateLine(weddingId, id, patch),
      );
    },
    /** Files lines under a theme (unless undefined) and at moments, which join
     *  those they already have. */
    fileLines(ids: string[], category: string | null | undefined, momentIds: string[]) {
      store.change(
        `file:${ids.join()}:${category}:${momentIds.join()}`,
        (b) => {
          const filed = withCategory(b, category ?? null);
          return {
            ...filed.budget,
            lines: b.lines.map((l) =>
              ids.includes(l.id)
                ? { ...l, category: category === undefined ? l.category : filed.category, moment_ids: [...new Set([...l.moment_ids, ...momentIds])] }
                : l,
            ),
          };
        },
        () => api.fileLines(weddingId, ids, category, momentIds),
      );
    },
    setTarget(target: number | null) {
      store.change("target", (b) => ({ ...b, target }), () => api.saveTarget(weddingId, target));
    },
    /** Adds a theme, or edits the one known as `name`: its lines follow. */
    saveCategory(name: string | null, category: BudgetCategory) {
      store.change(
        `category:${name}:${category.name}`,
        (b) => ({
          ...b,
          categories: name === null ? [...b.categories, category] : b.categories.map((c) => (c.name === name ? category : c)),
          lines: b.lines.map((l) => (name !== null && l.category === name ? { ...l, category: category.name } : l)),
        }),
        () => api.saveCategory(weddingId, name, category),
      );
    },
    /** Its lines stay: in the theme `to`, or to sort. */
    removeCategory(name: string, to: string | null = null) {
      const lines = now()?.lines.filter((l) => l.category === name).map((l) => l.id) ?? [];
      if (to !== null && lines.length) actions.fileLines(lines, to, []);
      store.change(
        `uncategory:${name}`,
        (b) => ({
          ...b,
          categories: b.categories.filter((c) => c.name !== name),
          lines: b.lines.map((l) => (l.category === name ? { ...l, category: null } : l)),
        }),
        () => api.deleteCategory(weddingId, name),
      );
    },
    setProgress(quoteId: string, progress: Progress) {
      store.change(`progress:${quoteId}`, (b) => patchQuotes(b, [quoteId], { progress }), () => api.saveProgress(quoteId, progress));
    },
    /** Marks lines ordered, received… within the offers chosen for them. Gives
     *  the way back. */
    setSupply(ids: string[], status: SupplyStatus): () => void {
      const before = suppliesOf(ids).filter((s) => s.status !== null && s.status !== status);
      if (!before.length) return () => {};
      const lines = before.map((s) => s.line.id);
      const quotes = [...new Set(before.map((s) => s.chosen!.quote.id))];
      const mark = (q: BudgetQuote): BudgetQuote =>
        quotes.includes(q.id)
          ? { ...q, supply: { ...q.supply, ...Object.fromEntries(q.line_ids.filter((id) => lines.includes(id)).map((id) => [id, status])) } }
          : q;
      store.change(`supply:${lines.join()}`, (b) => ({ ...b, quotes: b.quotes.map(mark) }), () => api.saveSupply(quotes, lines, status));
      return () => {
        for (const old of new Set(before.map((s) => s.status!))) actions.setSupply(before.filter((s) => s.status === old).map((s) => s.line.id), old);
      };
    },
    /** Says who handles these lines. When the couple makes one, that is who
     *  makes it: one name, kept the same in both places. Gives the way back. */
    assign(ids: string[], name: string | null): () => void {
      const before = (now()?.lines ?? []).filter((l) => ids.includes(l.id)).map((line) => {
        const quote = now()!.quotes.find((q) => q.chosen_at && q.home_made && q.line_ids.includes(line.id));
        return { id: line.id, quote: quote?.id, owner: quote?.made_by ?? line.handled_by };
      });
      const homes = [...new Set(before.flatMap((b) => b.quote ?? []))];
      store.change(
        `assign:${ids.join()}`,
        (b) => patchQuotes({ ...b, lines: b.lines.map((l) => (ids.includes(l.id) ? { ...l, handled_by: name } : l)) }, homes, { made_by: name }),
        () => api.saveHandler(ids, homes, name),
      );
      return () => {
        for (const old of new Set(before.map((b) => b.owner))) actions.assign(before.filter((b) => b.owner === old).map((b) => b.id), old);
      };
    },
    /** Its own offers go with it; a package stays for its other lines, at a
     *  price to confirm (the database does the same). What was paid for it stays. */
    removeLine(id: string) {
      store.change(
        `remove:${id}`,
        (b) => ({
          ...b,
          lines: b.lines.filter((l) => l.id !== id),
          payments: b.payments.map((p) => {
            const goes = b.quotes.some((q) => q.id === p.quote_id && q.line_ids.length === 1 && q.line_ids[0] === id);
            return { ...p, line_id: p.line_id === id ? null : p.line_id, quote_id: goes ? null : p.quote_id };
          }),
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
      const known = draft.supplier === null ? undefined : findSupplier(now()?.suppliers ?? [], draft.supplier);
      const supplier: BudgetSupplier | null = draft.supplier === null ? null : {
        id: known?.id ?? crypto.randomUUID(),
        name: known?.name ?? draft.supplier.trim(),
        delivery_fee: draft.delivery_fee,
        services: known?.services ?? [],
        place: known?.place ?? null,
        website: known?.website ?? null,
        note: known?.note ?? null,
        contacts: known?.contacts ?? [],
      };
      const { name, unit_price, is_flat, to_confirm, note, included, options, line_ids } = draft;
      // Other lines, or no price any more: it is not what was chosen.
      const holds = !!existing && unit_price !== null && sameLines(existing.line_ids, line_ids);
      const quote: BudgetQuote = {
        id: existing?.id ?? crypto.randomUUID(),
        supplier_id: supplier?.id ?? null,
        home_made: supplier === null,
        made_by: supplier === null ? (draft.made_by ?? null) : null,
        progress: existing?.progress ?? "todo",
        sourcing: supplier === null ? null : (draft.sourcing ?? null),
        price_excl_tax: supplier === null ? null : (draft.price_excl_tax ?? null),
        tax_rate: supplier === null ? null : (draft.tax_rate ?? null),
        // What is ordered or received stays so, for the lines still covered.
        supply: Object.fromEntries(Object.entries(existing?.supply ?? {}).filter(([id]) => draft.line_ids.includes(id))),
        name, unit_price, is_flat, to_confirm, note, included, options, line_ids,
        chosen_at: holds ? existing.chosen_at : null,
        signed_at: holds ? existing.signed_at : null,
      };
      store.change(
        `quote:${quote.id}`,
        (b) => ({
          ...b,
          suppliers: !supplier ? b.suppliers : known ? b.suppliers.map((s) => (s.id === known.id ? supplier : s)) : [...b.suppliers, supplier],
          quotes: existing ? b.quotes.map((q) => (q.id === quote.id ? quote : q)) : [...b.quotes, quote],
          // An offer given to another vendor takes its payments along (the database does the same).
          payments: b.payments.map((p) => (p.quote_id === quote.id ? { ...p, supplier_id: quote.supplier_id } : p)),
        }),
        async () => {
          if (supplier && known?.delivery_fee !== supplier.delivery_fee) await api.upsertSupplier(weddingId, supplier);
          await api.saveQuote(weddingId, quote);
        },
      );
      return quote.id;
    },
    /** What was paid for it stays, with its vendor. */
    removeQuote(id: string) {
      store.change(
        `unquote:${id}`,
        (b) => ({ ...b, quotes: b.quotes.filter((q) => q.id !== id), payments: b.payments.map((p) => (p.quote_id === id ? { ...p, quote_id: null } : p)) }),
        () => api.deleteQuote(id),
      );
    },
    /** Adds a supplier, with or without an offer to come, or edits one. */
    saveSupplier(draft: SupplierDraft, id?: string): string {
      const contacts = now()?.suppliers.find((s) => s.id === id)?.contacts ?? [];
      const supplier: BudgetSupplier = { ...draft, contacts, id: id ?? crypto.randomUUID() };
      store.change(
        `supplier:${supplier.id}`,
        (b) => ({ ...b, suppliers: id ? b.suppliers.map((s) => (s.id === id ? supplier : s)) : [...b.suppliers, supplier] }),
        () => api.upsertSupplier(weddingId, supplier),
      );
      return supplier.id;
    },
    /** With their offers, contacts and planned payments. The database refuses
     *  it once something is paid. */
    removeSupplier(id: string) {
      store.change(
        `unsupplier:${id}`,
        (b) => ({
          ...b,
          suppliers: b.suppliers.filter((s) => s.id !== id),
          quotes: b.quotes.filter((q) => q.supplier_id !== id),
          payments: b.payments.filter((p) => p.supplier_id !== id),
        }),
        () => api.deleteSupplier(id),
      );
    },
    /** Adds someone to call at a vendor, or edits them. */
    saveContact(supplierId: string, draft: ContactDraft, id?: string) {
      const contact: VendorContact = { ...draft, supplier_id: supplierId, id: id ?? crypto.randomUUID() };
      store.change(
        `contact:${contact.id}`,
        (b) => patchContacts(b, supplierId, (all) => (id ? all.map((c) => (c.id === id ? contact : c)) : [...all, contact])),
        () => api.upsertContact(weddingId, contact),
      );
    },
    /** Gives the way back. */
    removeContact(contact: VendorContact): () => void {
      store.change(
        `uncontact:${contact.id}`,
        (b) => patchContacts(b, contact.supplier_id, (all) => all.filter((c) => c.id !== contact.id)),
        () => api.deleteContact(contact.id),
      );
      return () =>
        store.change(
          `contact:${contact.id}`,
          (b) => patchContacts(b, contact.supplier_id, (all) => [...all, contact]),
          () => api.upsertContact(weddingId, contact),
        );
    },
    addPayment(draft: PaymentDraft): string {
      const payment: BudgetPayment = { ...draft, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      store.change(`pay:${payment.id}`, (b) => ({ ...b, payments: [...b.payments, payment] }), () => api.insertPayment(weddingId, payment));
      return payment.id;
    },
    /** Sends only what changed. */
    editPayment(id: string, fields: Partial<PaymentDraft>) {
      const payment = now()?.payments.find((p) => p.id === id);
      if (!payment) return;
      const patch = Object.fromEntries(Object.entries(fields).filter(([k, v]) => payment[k as keyof PaymentDraft] !== v)) as Partial<PaymentDraft>;
      if (!Object.keys(patch).length) return;
      store.change(`pay-edit:${Object.keys(patch).sort().join()}:${id}`, (b) => patchPayment(b, id, patch), () => api.updatePayment(id, patch));
    },
    /** One tap: paid `today`, or to pay again. Gives the way back. */
    togglePaid(id: string, today: string): () => void {
      const payment = now()?.payments.find((p) => p.id === id);
      if (!payment) return () => {};
      const { status, paid_on } = payment;
      actions.editPayment(id, isPaid(payment) ? { status: "due", paid_on: null } : { status: "paid", paid_on: today });
      return () => actions.editPayment(id, { status, paid_on });
    },
    /** Gives the way back. */
    removePayment(id: string): () => void {
      const payment = now()?.payments.find((p) => p.id === id);
      store.change(`unpay:${id}`, (b) => ({ ...b, payments: b.payments.filter((p) => p.id !== id) }), () => api.deletePayment(id));
      return () => {
        if (payment) store.change(`pay:${id}`, (b) => ({ ...b, payments: [...b.payments, payment] }), () => api.insertPayment(weddingId, payment));
      };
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
