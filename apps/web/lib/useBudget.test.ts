import { beforeEach, describe, expect, it, vi } from "vitest";
import { supplierDeals, type Budget, type BudgetQuote } from "@union/shared";
import * as api from "./budgetApi";
import { BudgetStore } from "./budgetStore";
import { budgetActions, type QuoteDraft } from "./useBudget";

vi.mock("./budgetApi", async (original) => {
  const stubs = ["insertLine", "updateLine", "deleteLine", "chooseQuote", "unchooseQuote", "signQuotes", "unsignQuotes",
    "upsertSupplier", "deleteSupplier", "saveQuote", "deleteQuote", "fileLines", "saveTarget", "saveCategory", "deleteCategory", "saveProgress",
    "upsertContact", "deleteContact", "insertPayment", "updatePayment", "deletePayment", "saveSupply", "saveHandler"].map((name) => [name, vi.fn(async () => {})]);
  return { ...(await original<typeof api>()), ...Object.fromEntries(stubs) };
});

const quote = (over: Partial<BudgetQuote>): BudgetQuote => ({
  id: "q", line_ids: ["chairs"], supplier_id: "lilac", name: null, unit_price: 2, is_flat: true, to_confirm: false, note: null,
  included: [], options: [], chosen_at: null, signed_at: null, home_made: false, made_by: null, progress: "todo", sourcing: null, price_excl_tax: null, tax_rate: null, supply: {}, ...over,
});
const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({
  supplier: "Lilac", name: null, unit_price: 3, is_flat: true, to_confirm: false, note: null, included: [], options: [],
  line_ids: ["chairs"], delivery_fee: 90, ...over,
});
const line = (id: string) => ({ id, name: id, category: null, service: null, quantity: 10, planned_amount: null, handled_by: null, moment_ids: [] as string[], created_at: "2026-12-01T10:00:00Z" });
const at = "2026-12-20T10:00:00Z";
const payment = { supplier_id: null, quote_id: null, line_id: null, label: "Deposit", amount: 100, due_on: null, status: "due", paid_on: null, payer_name: null, note: null } as const;
const start: Budget = {
  lines: [line("chairs"), line("tables")],
  suppliers: [{ id: "lilac", name: "Lilac", delivery_fee: 90, services: ["rental"], place: "Lyon", website: null, note: "Kind", contacts: [] }],
  quotes: [quote({ chosen_at: at }), quote({ id: "set", line_ids: ["chairs", "tables"] })],
  categories: [{ name: "Decor", planned_amount: 500, complete: false }],
  moments: [],
  target: null,
  payments: [],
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
    const id = actions.addLine({ name: "Cake", category: null, service: "cake", quantity: 1, planned_amount: null, handled_by: null, moment_ids: [] });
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
    expect(now().suppliers[0]).toEqual({ id: "lilac", name: "Lilac", delivery_fee: null, services: ["rental"], place: "Lyon", website: null, note: "Kind", contacts: [] });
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

  it("keeps a price typed without tax beside the one with it, and drops it with the rest", async () => {
    const { now, actions } = await setup();
    const id = actions.saveQuote(draft({ unit_price: 120, price_excl_tax: 100, tax_rate: 20 }));
    const saved = () => now().quotes.find((q) => q.id === id)!;
    const typed = saved();
    expect(typed).toMatchObject({ unit_price: 120, price_excl_tax: 100, tax_rate: 20 });
    actions.saveQuote(draft({ unit_price: 90 }), typed);
    expect(saved()).toMatchObject({ unit_price: 90, price_excl_tax: null, tax_rate: null });
    await sent();
    expect(api.saveQuote).toHaveBeenLastCalledWith("w", expect.objectContaining({ unit_price: 90, price_excl_tax: null, tax_rate: null }));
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
    const about = { place: "Lyon", website: "fern.example", note: "Kind" };
    const id = actions.saveSupplier({ name: "Fern", services: ["flowers"], delivery_fee: null, ...about });
    actions.saveContact(id, { name: "Robin", role: null, phone: "0600000000", email: null });
    actions.saveSupplier({ name: "Fern & Co", services: ["flowers", "decor"], delivery_fee: 0, ...about }, id);
    // Editing the vendor keeps who to call there.
    expect(now().suppliers[1]).toMatchObject({ id, name: "Fern & Co", services: ["flowers", "decor"], delivery_fee: 0, ...about, contacts: [{ name: "Robin", supplier_id: id }] });
    actions.addPayment({ ...payment, supplier_id: "lilac" });
    actions.removeSupplier("lilac");
    expect(now()).toMatchObject({ suppliers: [{ id }], quotes: [], payments: [] });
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
    expect(now().quotes[2]).toMatchObject({ id, supplier_id: null, home_made: true, made_by: "Robin", unit_price: 0, progress: "todo", sourcing: null, price_excl_tax: null, tax_rate: null, supply: {} });
    actions.choose(id);
    actions.setProgress(id, "doing");
    actions.saveQuote(draft({ supplier: null, made_by: null, unit_price: 12, delivery_fee: null }), now().quotes[2]);
    expect(chosen()).toEqual([id]);
    expect(now().quotes[2]).toMatchObject({ made_by: null, unit_price: 12, progress: "doing" });
    await sent();
    expect(api.upsertSupplier).not.toHaveBeenCalled();
  });
});

describe("contacts and payments", () => {
  it("edits a contact, deletes it, and gives it back", async () => {
    const { now, actions } = await setup();
    actions.saveContact("lilac", { name: "Robin", role: null, phone: null, email: null });
    const { id } = now().suppliers[0].contacts[0];
    actions.saveContact("lilac", { name: "Robin", role: "Florist", phone: null, email: null }, id);
    const contact = now().suppliers[0].contacts[0];
    expect(contact).toEqual({ id, supplier_id: "lilac", name: "Robin", role: "Florist", phone: null, email: null });
    const undo = actions.removeContact(contact);
    expect(now().suppliers[0].contacts).toEqual([]);
    undo();
    expect(now().suppliers[0].contacts).toEqual([contact]);
    await sent();
    expect(api.deleteContact).toHaveBeenCalledWith(id);
    expect(api.upsertContact).toHaveBeenLastCalledWith("w", contact);
  });

  it("marks a payment paid in one go, and undo puts back exactly what it was", async () => {
    const { now, actions } = await setup();
    const id = actions.addPayment({ ...payment, status: "check" });
    const undo = actions.togglePaid(id, "2027-01-05");
    expect(now().payments[0]).toMatchObject({ status: "paid", paid_on: "2027-01-05" });
    undo();
    expect(now().payments[0]).toMatchObject({ status: "check", paid_on: null });
    actions.editPayment(id, { status: "paid", paid_on: "2027-01-02" });
    const back = actions.togglePaid(id, "2027-02-01");
    expect(now().payments[0]).toMatchObject({ status: "due", paid_on: null });
    back();
    expect(now().payments[0]).toMatchObject({ status: "paid", paid_on: "2027-01-02" });
    expect(actions.togglePaid("nowhere", "2027-01-05")).not.toThrow();
  });

  it("sends only what changed in a payment, and nothing when nothing did", async () => {
    const { actions } = await setup();
    const id = actions.addPayment(payment);
    actions.editPayment(id, payment);
    actions.editPayment("nowhere", { amount: 5 });
    actions.editPayment(id, { ...payment, amount: 120 });
    await sent();
    expect(vi.mocked(api.updatePayment).mock.calls).toEqual([[id, { amount: 120 }]]);
  });

  it("deletes a payment and gives it back, and keeps one whose line is deleted", async () => {
    const { now, actions } = await setup();
    const id = actions.addPayment({ ...payment, line_id: "chairs" });
    const undo = actions.removePayment(id);
    expect(now().payments).toEqual([]);
    undo();
    expect(now().payments).toMatchObject([{ id, line_id: "chairs" }]);
    actions.removeLine("chairs");
    expect(now().payments).toMatchObject([{ id, line_id: null, amount: 100 }]);
  });

  it("keeps what was paid for an offer that is deleted or moved to another vendor", async () => {
    const { now, actions } = await setup();
    actions.addPayment({ ...payment, supplier_id: "lilac", quote_id: "q" });
    actions.saveQuote(draft({ supplier: "Fern" }), now().quotes[0]);
    expect(now().payments).toMatchObject([{ quote_id: "q", supplier_id: now().suppliers[1].id }]);
    actions.removeQuote("q");
    expect(now().payments).toMatchObject([{ quote_id: null, supplier_id: now().suppliers[1].id, amount: 100 }]);
    actions.editPayment(now().payments[0].id, { supplier_id: "lilac", quote_id: "set" });
    // The package outlives one of its lines; an offer for that line alone does not.
    actions.removeLine("chairs");
    expect(now().payments[0].quote_id).toBe("set");
    actions.removeLine("tables");
    expect(now().payments[0].quote_id).toBeNull();
  });
});

describe("ordered, received and who handles it", () => {
  it("marks a line within the offer chosen for it, and gives the way back", async () => {
    const { now, actions } = await setup();
    const chosen = () => now().quotes.find((q) => q.id === "q")!;
    const undo = actions.setSupply(["chairs", "tables"], "received");
    expect(chosen().supply).toEqual({ chairs: "received" });
    // Not the offer left aside, nor the tables nothing was chosen for.
    expect(now().quotes.find((q) => q.id === "set")!.supply).toEqual({});
    await vi.waitFor(() => expect(api.saveSupply).toHaveBeenCalledWith(["q"], ["chairs"], "received"));
    undo();
    expect(chosen().supply).toEqual({ chairs: "todo" });
    vi.mocked(api.saveSupply).mockClear();
    actions.setSupply(["tables"], "received")();
    expect(api.saveSupply).not.toHaveBeenCalled();
  });

  it("keeps what is received when an offer covers other lines", async () => {
    const { now, actions } = await setup();
    actions.choose("set");
    actions.setSupply(["chairs", "tables"], "ordered");
    const set = now().quotes.find((q) => q.id === "set")!;
    actions.saveQuote(draft({ line_ids: ["chairs"], sourcing: "rent" }), set);
    expect(now().quotes.find((q) => q.id === "set")).toMatchObject({ supply: { chairs: "ordered" }, sourcing: "rent" });
  });

  it("gives a home-made line's name to its maker too, and puts each name back", async () => {
    const { now, actions } = await setup();
    const id = actions.saveQuote(draft({ supplier: null, made_by: "Robin", sourcing: "buy", line_ids: ["tables"] }));
    expect(now().quotes.find((q) => q.id === id)!.sourcing).toBeNull();
    actions.choose(id);
    const undo = actions.assign(["chairs", "tables"], "Camille");
    expect(now().lines.map((l) => l.handled_by)).toEqual(["Camille", "Camille"]);
    expect(now().quotes.find((q) => q.id === id)!.made_by).toBe("Camille");
    // Before the store reads the stored data again: here, that is always `start`.
    undo();
    expect(now().lines.map((l) => l.handled_by)).toEqual([null, "Robin"]);
    expect(now().quotes.find((q) => q.id === id)!.made_by).toBe("Robin");
    await vi.waitFor(() => expect(api.saveHandler).toHaveBeenCalledWith(["chairs", "tables"], [id], "Camille"));
    await vi.waitFor(() => expect(api.saveHandler).toHaveBeenLastCalledWith(["tables"], [id], "Robin"));
  });
});
