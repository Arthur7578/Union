import { beforeEach, describe, expect, it, vi } from "vitest";
import { supplierDeals, type Budget, type BudgetQuote } from "@union/shared";
import * as api from "./budgetApi";
import { BudgetStore } from "./budgetStore";
import { budgetActions, type QuoteDraft } from "./useBudget";

vi.mock("./budgetApi", async (original) => {
  const stubs = ["insertLine", "updateLine", "deleteLine", "chooseQuote", "unchooseQuote", "signQuotes", "unsignQuotes",
    "upsertSupplier", "deleteSupplier", "saveQuote", "deleteQuote", "fileLines", "saveTarget", "saveCategory", "deleteCategory", "saveProgress"].map((name) => [name, vi.fn(async () => {})]);
  return { ...(await original<typeof api>()), ...Object.fromEntries(stubs) };
});

const quote = (over: Partial<BudgetQuote>): BudgetQuote => ({
  id: "q", line_ids: ["chairs"], supplier_id: "lilac", name: null, unit_price: 2, is_flat: true, to_confirm: false, note: null,
  included: [], options: [], chosen_at: null, signed_at: null, home_made: false, made_by: null, progress: "todo", ...over,
});
const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({
  supplier: "Lilac", name: null, unit_price: 3, is_flat: true, to_confirm: false, note: null, included: [], options: [],
  line_ids: ["chairs"], delivery_fee: 90, ...over,
});
const line = (id: string) => ({ id, name: id, category: null, service: null, quantity: 10, planned_amount: null, moment_ids: [] as string[], created_at: "2026-12-01T10:00:00Z" });
const at = "2026-12-20T10:00:00Z";
const start: Budget = {
  lines: [line("chairs"), line("tables")],
  suppliers: [{ id: "lilac", name: "Lilac", delivery_fee: 90, services: ["rental"] }],
  quotes: [quote({ chosen_at: at }), quote({ id: "set", line_ids: ["chairs", "tables"] })],
  categories: [{ name: "Decor", planned_amount: 500, complete: false }],
  moments: [],
  target: null,
};

async function setup() {
  const store = new BudgetStore(async () => start);
  await store.load();
  const now = () => store.getState().budget!;
  const chosen = () => now().quotes.filter((q) => q.chosen_at).map((q) => q.id);
  return { now, chosen, actions: budgetActions("w", store) };
}
const sent = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => vi.clearAllMocks());

describe("budgetActions", () => {
  it("adds a line and gives its id, so its page can open", async () => {
    const { now, actions } = await setup();
    const id = actions.addLine({ name: "Cake", category: null, service: "cake", quantity: 1, planned_amount: null, moment_ids: [] });
    expect(now().lines[2]).toMatchObject({ id, name: "Cake", service: "cake" });
    expect(api.insertLine).toHaveBeenCalledWith("w", expect.objectContaining({ id }));
  });

  it("reuses a supplier known under the same name, and writes them only when their delivery changes", async () => {
    const { now, actions } = await setup();
    actions.saveQuote(draft({ supplier: " lilac " }));
    expect(now().suppliers).toHaveLength(1);
    expect(now().quotes[2]).toMatchObject({ supplier_id: "lilac", unit_price: 3 });
    await sent();
    expect(api.upsertSupplier).not.toHaveBeenCalled();
    actions.saveQuote(draft({ delivery_fee: null }), now().quotes[0]);
    expect(now().suppliers[0]).toEqual({ id: "lilac", name: "Lilac", delivery_fee: null, services: ["rental"] });
    await sent();
    expect(api.upsertSupplier).toHaveBeenCalledTimes(1);
  });

  it("creates a new supplier before the offer that needs them", async () => {
    const { now, actions } = await setup();
    actions.saveQuote(draft({ supplier: "Fern", delivery_fee: null }));
    const supplier = now().suppliers[1];
    expect(supplier).toMatchObject({ name: "Fern", delivery_fee: null, services: [] });
    await sent();
    expect(vi.mocked(api.upsertSupplier).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(api.saveQuote).mock.invocationCallOrder[0]);
    expect(api.saveQuote).toHaveBeenCalledWith("w", expect.objectContaining({ supplier_id: supplier.id }));
  });

  it("chooses a package in place of what shares a line with it, and gives the way back", async () => {
    const { chosen, actions } = await setup();
    const undo = actions.choose("set");
    expect(chosen()).toEqual(["set"]);
    await sent();
    expect(api.chooseQuote).toHaveBeenCalledWith("set");
    undo();
    expect(chosen()).toEqual(["q"]);
    await sent();
    expect(api.unchooseQuote).toHaveBeenCalledWith("set");
    expect(api.chooseQuote).toHaveBeenLastCalledWith("q");
  });

  it("keeps the choice when a price changes, takes it back when the lines do or the price goes", async () => {
    for (const [over, holds] of [[{ unit_price: 9 }, true], [{ line_ids: ["chairs", "tables"] }, false], [{ unit_price: null }, false]] as const) {
      const { now, actions } = await setup();
      actions.saveQuote(draft({ ...over, line_ids: [...("line_ids" in over ? over.line_ids : ["chairs"])] }), now().quotes[0]);
      expect(!!now().quotes[0].chosen_at).toBe(holds);
    }
  });

  it("signs the offers on screen, and takes the signature back", async () => {
    const { now, actions } = await setup();
    const undo = actions.sign(supplierDeals(now())[0]);
    expect(now().quotes.map((q) => !!q.signed_at)).toEqual([true, false]);
    expect(api.signQuotes).toHaveBeenCalledWith(["q"], now().quotes[0].signed_at);
    await sent();
    undo();
    expect(now().quotes[0].signed_at).toBeNull();
    expect(api.unsignQuotes).toHaveBeenCalledWith(["q"]);
  });

  it("drops a deleted line's own offers; a package stays, its price to confirm", async () => {
    const { now, actions } = await setup();
    actions.removeLine("chairs");
    expect(now().quotes).toMatchObject([{ id: "set", line_ids: ["tables"], to_confirm: true }]);
    actions.removeQuote("set");
    expect(now().quotes).toEqual([]);
  });

  it("adds a supplier with no offer, edits them, and deletes them with their offers", async () => {
    const { now, actions } = await setup();
    const id = actions.saveSupplier({ name: "Fern", services: ["flowers"], delivery_fee: null });
    actions.saveSupplier({ name: "Fern & Co", services: ["flowers", "decor"], delivery_fee: 0 }, id);
    expect(now().suppliers[1]).toEqual({ id, name: "Fern & Co", services: ["flowers", "decor"], delivery_fee: 0 });
    actions.removeSupplier("lilac");
    expect(now()).toMatchObject({ suppliers: [{ id }], quotes: [] });
    await sent();
    expect(api.deleteSupplier).toHaveBeenCalledWith("lilac");
  });

  it("changes a quantity", async () => {
    const { now, actions } = await setup();
    actions.editLine("chairs", { quantity: 12 });
    expect(now().lines[0].quantity).toBe(12);
    expect(api.updateLine).toHaveBeenCalledWith("w", "chairs", { quantity: 12 });
  });

  it("files several lines under a theme, known whatever its capitals, or new, and joins the moments they have", async () => {
    const { now, actions } = await setup();
    actions.editLine("chairs", { moment_ids: ["dinner"] });
    actions.fileLines(["chairs", "tables"], "decor", ["dinner", "ceremony"]);
    expect(now().lines.map((l) => [l.category, l.moment_ids])).toEqual([["Decor", ["dinner", "ceremony"]], ["Decor", ["dinner", "ceremony"]]]);
    actions.fileLines(["tables"], "Hire", []);
    expect(now().lines.map((l) => l.category)).toEqual(["Decor", "Hire"]);
    expect(now().categories[1]).toEqual({ name: "Hire", planned_amount: null, complete: false });
    // Moments alone leave the theme; null takes it off.
    actions.fileLines(["tables"], undefined, ["party"]);
    expect(now().lines[1]).toMatchObject({ category: "Hire", moment_ids: ["dinner", "ceremony", "party"] });
    actions.fileLines(["tables"], null, []);
    expect(now().lines[1].category).toBeNull();
    await sent();
    expect(api.fileLines).toHaveBeenCalledWith("w", ["chairs", "tables"], "decor", ["dinner", "ceremony"]);
  });

  it("keeps a line's theme when something else changes", async () => {
    const { now, actions } = await setup();
    actions.editLine("chairs", { category: "Decor" });
    actions.editLine("chairs", { planned_amount: 120 });
    expect(now().lines[0]).toMatchObject({ category: "Decor", planned_amount: 120 });
  });

  it("renames a theme on its lines, and leaves them to sort when it is deleted", async () => {
    const { now, actions } = await setup();
    actions.fileLines(["chairs"], "Decor", []);
    actions.saveCategory("Decor", { name: "Decor and flowers", planned_amount: 900, complete: true });
    expect(now().categories).toEqual([{ name: "Decor and flowers", planned_amount: 900, complete: true }]);
    expect(now().lines.map((l) => l.category)).toEqual(["Decor and flowers", null]);
    actions.saveCategory(null, { name: "Venue", planned_amount: null, complete: false });
    actions.removeCategory("Decor and flowers");
    expect(now().categories.map((c) => c.name)).toEqual(["Venue"]);
    expect(now().lines.map((l) => l.category)).toEqual([null, null]);
  });

  it("moves the lines of a deleted theme to another first", async () => {
    const { now, actions } = await setup();
    actions.fileLines(["chairs"], "Decor", []);
    actions.saveCategory(null, { name: "Hire", planned_amount: 40, complete: false });
    actions.removeCategory("Decor", "Hire");
    expect(now().lines.map((l) => l.category)).toEqual(["Hire", null]);
    expect(now().categories).toEqual([{ name: "Hire", planned_amount: 40, complete: false }]);
    await sent();
    expect(vi.mocked(api.fileLines).mock.lastCall).toEqual(["w", ["chairs"], "Hire", []]);
    expect(vi.mocked(api.fileLines).mock.invocationCallOrder.at(-1)).toBeLessThan(vi.mocked(api.deleteCategory).mock.invocationCallOrder[0]);
  });

  it("sets the target, and takes it off", async () => {
    const { now, actions } = await setup();
    actions.setTarget(20000);
    expect(now().target).toBe(20000);
    actions.setTarget(null);
    expect(now().target).toBeNull();
    await sent();
    expect(api.saveTarget).toHaveBeenLastCalledWith("w", null);
  });

  it("adds a home-made offer without a vendor, chooses it, and keeps how far it is when it changes", async () => {
    const { now, chosen, actions } = await setup();
    const id = actions.saveQuote(draft({ supplier: null, made_by: "Robin", unit_price: 0, delivery_fee: null }));
    expect(now().suppliers).toHaveLength(1);
    expect(now().quotes[2]).toMatchObject({ id, supplier_id: null, home_made: true, made_by: "Robin", unit_price: 0, progress: "todo" });
    actions.choose(id);
    actions.setProgress(id, "doing");
    actions.saveQuote(draft({ supplier: null, made_by: null, unit_price: 12, delivery_fee: null }), now().quotes[2]);
    expect(chosen()).toEqual([id]);
    expect(now().quotes[2]).toMatchObject({ made_by: null, unit_price: 12, progress: "doing" });
    await sent();
    expect(api.upsertSupplier).not.toHaveBeenCalled();
  });
});
