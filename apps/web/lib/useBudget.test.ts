import { beforeEach, describe, expect, it, vi } from "vitest";
import { supplierDeals, type Budget } from "@union/shared";
import * as api from "./budgetApi";
import { BudgetStore } from "./budgetStore";
import { budgetActions, type QuoteDraft } from "./useBudget";

vi.mock("./budgetApi", async (original) => ({
  ...(await original<typeof api>()),
  insertLine: vi.fn(async () => {}), updateLine: vi.fn(async () => {}), deleteLine: vi.fn(async () => {}),
  signQuotes: vi.fn(async () => {}), unsignLines: vi.fn(async () => {}),
  upsertSupplier: vi.fn(async () => {}), upsertQuote: vi.fn(async () => {}), deleteQuote: vi.fn(async () => {}),
}));

const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({ supplier: "Lilac", unit_price: 3, is_flat: false, to_confirm: false, note: null, delivery_fee: 90, ...over });
const start: Budget = {
  lines: [{ id: "chairs", name: "Chairs", category: null, quantity: 10, chosen_quote_id: "q", signed_at: null, created_at: "2026-12-01T10:00:00Z" }],
  suppliers: [{ id: "lilac", name: "Lilac", delivery_fee: 90 }],
  quotes: [{ id: "q", line_id: "chairs", supplier_id: "lilac", unit_price: 2, is_flat: false, to_confirm: false, note: null }],
};

async function setup() {
  const store = new BudgetStore(async () => start);
  await store.load();
  const now = () => store.getState().budget!;
  return { now, actions: budgetActions("w", store) };
}
const sent = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => vi.clearAllMocks());

describe("budgetActions", () => {
  it("adds a line and gives its id, so its page can open", async () => {
    const { now, actions } = await setup();
    const id = actions.addLine({ name: "Cake", category: null, quantity: 1 });
    expect(now().lines[1]).toMatchObject({ id, name: "Cake", chosen_quote_id: null, signed_at: null });
    expect(api.insertLine).toHaveBeenCalledWith("w", expect.objectContaining({ id }));
  });

  it("reuses a supplier known under the same name, and writes them only when their delivery changes", async () => {
    const { now, actions } = await setup();
    actions.saveQuote("chairs", draft({ supplier: " lilac " }));
    expect(now().suppliers).toHaveLength(1);
    expect(now().quotes[1]).toMatchObject({ supplier_id: "lilac", unit_price: 3 });
    await sent();
    expect(api.upsertSupplier).not.toHaveBeenCalled();
    actions.saveQuote("chairs", draft({ delivery_fee: null }), now().quotes[0]);
    expect(now().suppliers[0]).toEqual({ id: "lilac", name: "Lilac", delivery_fee: null });
    await sent();
    expect(api.upsertSupplier).toHaveBeenCalledTimes(1);
  });

  it("creates a new supplier before the quote that needs them", async () => {
    const { now, actions } = await setup();
    actions.saveQuote("chairs", draft({ supplier: "Fern", delivery_fee: null }));
    const supplier = now().suppliers[1];
    expect(supplier).toMatchObject({ name: "Fern", delivery_fee: null });
    await sent();
    expect(vi.mocked(api.upsertSupplier).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(api.upsertQuote).mock.invocationCallOrder[0]);
    expect(api.upsertQuote).toHaveBeenCalledWith("w", expect.objectContaining({ supplier_id: supplier.id }));
  });

  it("signs the quotes on screen, and takes the signature back", async () => {
    const { now, actions } = await setup();
    actions.sign(supplierDeals(now())[0]);
    expect(now().lines[0].signed_at).toBeTruthy();
    expect(api.signQuotes).toHaveBeenCalledWith(["q"], now().lines[0].signed_at);
    await sent();
    actions.unsign(["chairs"]);
    expect(now().lines[0].signed_at).toBeNull();
    expect(api.unsignLines).toHaveBeenCalledWith(["chairs"]);
  });

  it("frees the line whose chosen quote is deleted, and drops a deleted line's quotes", async () => {
    const { now, actions } = await setup();
    actions.removeQuote("q");
    expect(now()).toMatchObject({ quotes: [], lines: [{ chosen_quote_id: null }] });
    const again = await setup();
    again.actions.removeLine("chairs");
    expect(again.now()).toMatchObject({ lines: [], quotes: [] });
  });

  it("changes a choice, a quantity and a delivery fee", async () => {
    const { now, actions } = await setup();
    actions.choose("chairs", null);
    actions.editLine("chairs", { quantity: 12 });
    actions.setDelivery("lilac", 0);
    actions.setDelivery("nobody", 5);
    expect(now()).toMatchObject({ lines: [{ chosen_quote_id: null, quantity: 12 }], suppliers: [{ delivery_fee: 0 }] });
    await sent();
    expect(api.updateLine).toHaveBeenNthCalledWith(2, "chairs", { quantity: 12 });
    expect(api.upsertSupplier).toHaveBeenCalledTimes(1);
  });
});
