import { describe, expect, it } from "vitest";
import { TASK_IDEAS, taskIdeas, type Budget, type IdeaGuest, type Task } from "@union/shared";
import { dictionaries } from "./i18n";

const none: Budget = { lines: [], suppliers: [], quotes: [], categories: [], moments: [], target: null, payments: [] };
const task = (title: string, status: Task["status"] = "todo"): Task => ({
  id: title, title, status, due_on: null, owner_name: null, priority: "normal", category: null, note: null, created_at: "2026-12-01T10:00:00Z",
});
const guest = (over: Partial<IdeaGuest> = {}): IdeaGuest => ({
  age_years: 30, role: null, room_block_id: null, own_lodging: false, seating_table_id: null, rsvps: null, ...over,
});
const ideas = (over: Partial<Parameters<typeof taskIdeas>[0]> = {}) =>
  taskIdeas({ tasks: [], budget: none, guests: [], venue: null, days: null, answered: [], ...over });
const keys = (over?: Parameters<typeof ideas>[0]) => ideas(over).map((i) => i.key);

describe("taskIdeas", () => {
  it("starts with what is usually planned first, and suggests nothing that needs data it lacks", () => {
    const all = keys();
    expect(all.slice(0, 2)).toEqual(["guest_list", "venue"]);
    for (const key of ["children", "diets", "thank_you"]) expect(all).not.toContain(key);
  });

  it("keeps to what is near: not too early, not too late", () => {
    const early = keys({ days: 330 });
    expect(early).toContain("photo");
    expect(early).not.toContain("rings");
    const late = keys({ days: 30 });
    expect(late).toContain("seating");
    expect(late).not.toContain("save_the_date");
    expect(late).not.toContain("invitations");
  });

  it("only suggests thanking the guests once the day has passed", () => {
    expect(ideas({ days: -3 })).toEqual([{ key: "thank_you", reason: { kind: "after" } }]);
  });

  it("drops what a task already speaks of, done or not, in either language", () => {
    const left = keys({ tasks: [task("Goûter les GÂTEAUX"), task("Call the florist", "done"), task("Réserver l'hôtel")] });
    for (const key of ["cake", "flowers", "lodging"]) expect(left).not.toContain(key);
    // A word inside another is not a match: "during" is not about the rings.
    expect(keys({ tasks: [task("Who feeds the dog during the day?")] })).toContain("rings");
  });

  it("drops what the wedding shows is handled", () => {
    const left = keys({
      venue: "The barn",
      guests: [guest({ room_block_id: "r", seating_table_id: "t", role: "Témoin", rsvps: { status: "attending", dietary_notes: null } })],
    });
    for (const key of ["venue", "guest_list", "lodging", "seating", "witnesses", "invitations"]) expect(left).not.toContain(key);
  });

  it("speaks of children and diets from the guests who may come", () => {
    const found = ideas({
      guests: [
        guest({ age_years: 5 }),
        guest({ age_years: 8, rsvps: { status: "declined", dietary_notes: "Vegan" } }),
        guest({ rsvps: { status: "attending", dietary_notes: "No nuts" } }),
        guest({ rsvps: { status: "attending", dietary_notes: " " } }),
      ],
    });
    expect(found).toContainEqual({ key: "children", reason: { kind: "children", count: 1 } });
    expect(found).toContainEqual({ key: "diets", reason: { kind: "diets", count: 1 } });
  });

  it("points to a budget line with nothing chosen, and drops it once chosen", () => {
    const line = { id: "l", name: "Photos", category: null, service: "photo", quantity: 1, planned_amount: null, handled_by: null, moment_ids: [], created_at: "2026-12-01T10:00:00Z" };
    const quote = {
      id: "q", supplier_id: "s", line_ids: ["l"], name: null, unit_price: 10, is_flat: true, to_confirm: false, note: null,
      included: [], options: [], chosen_at: null as string | null, signed_at: null, home_made: false, made_by: null, progress: "todo" as const, sourcing: null, price_excl_tax: null, tax_rate: null, supply: {},
    };
    const budget: Budget = { ...none, lines: [line], suppliers: [{ id: "s", name: "S", delivery_fee: null, services: [], place: null, website: null, note: null, contacts: [] }], quotes: [quote] };
    expect(ideas({ budget })).toContainEqual({ key: "photo", reason: { kind: "budget" } });
    expect(keys({ budget: { ...budget, quotes: [{ ...quote, chosen_at: "2026-12-02T10:00:00Z" }] } })).not.toContain("photo");
  });

  it("never sends the couple looking for a vendor for what they make themselves", () => {
    const line = { id: "l", name: "Dessert table", category: null, service: "cake", quantity: 1, planned_amount: null, handled_by: null, moment_ids: [], created_at: "2026-12-01T10:00:00Z" };
    const home = {
      id: "h", supplier_id: null, line_ids: ["l"], name: null, unit_price: 0, is_flat: true, to_confirm: false, note: null,
      included: [], options: [], chosen_at: "2026-12-02T10:00:00Z" as string | null, signed_at: null, home_made: true, made_by: "Robin", progress: "todo" as const, sourcing: null, price_excl_tax: null, tax_rate: null, supply: {},
    };
    // Covered from the choice on, before it is ready, at no cost too.
    expect(keys({ budget: { ...none, lines: [line], quotes: [home] } })).not.toContain("cake");
    // Only weighed against a vendor, it is still open.
    expect(ideas({ budget: { ...none, lines: [line], quotes: [{ ...home, chosen_at: null }] } })).toContainEqual({ key: "cake", reason: { kind: "budget" } });
  });

  it("gives a time only where planning guides do", () => {
    const reasons = new Map(ideas().map((i) => [i.key, i.reason]));
    expect(reasons.get("beauty")).toEqual({ kind: "usual", months: 6 });
    expect(reasons.get("rain_plan")).toEqual({ kind: "tip" });
    expect(reasons.get("day_contact")).toEqual({ kind: "tip" });
  });

  it("never repeats what was answered", () => {
    expect(ideas({ answered: [...TASK_IDEAS] })).toEqual([]);
  });

  it("once added, its own title makes it go, in both languages", () => {
    for (const { tasks: t } of Object.values(dictionaries)) {
      for (const key of TASK_IDEAS) {
        const days = key === "thank_you" ? -1 : null;
        const guests = [guest({ age_years: 5, rsvps: { status: "pending", dietary_notes: "x" } })];
        const list = key === "guest_list" ? [] : guests;
        expect(keys({ days, guests: list }), key).toContain(key);
        expect(keys({ days, guests: list, tasks: [task(t.ideas[key])] }), t.ideas[key]).not.toContain(key);
      }
    }
  });
});
