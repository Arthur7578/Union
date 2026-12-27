import type { Sourcing, SupplyStatus, SupplyStep } from "@union/shared";

const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Following what is ordered and received (packages/shared/src/supply.ts). */
export const supply = {
  view: "What to follow",
  views: { costs: "Costs", supply: "Orders" },
  steps: { find: "To find", make: "To make", order: "To order", receive: "To receive", here: "Here" } as Record<SupplyStep, string>,
  status: { todo: "To order", ordered: "Ordered", received: "Received", returned: "Returned" } as Record<SupplyStatus, string>,
  sourcing: { rent: "Rented", buy: "Bought" } as Record<Sourcing, string>,
  title: "Order and delivery",
  hint: "Yours to say: it changes neither the signature nor the payments.",
  hintPackage: "For this line only: the others in the package have their own.",
  lineStatus: (line: string, status: string) => `${line}: ${status}`,
  who: "Who handles it",
  handledBy: (who: string) => `Handled by ${who}`,
  leftOut: (count: number) => `${n(count, "line")} not shown: ${count === 1 ? "a service" : "services"} with nothing to order or receive.`,
  noneHere: "Nothing here.",
  update: "Update several",
  updateVendor: "Update what arrived",
  updated: (count: number) => `${n(count, "line")} updated`,
  form: {
    sourcing: "Rent or buy (optional)",
    sourcingNone: "Not said",
    rent: "Rent",
    buy: "Buy",
    who: "Who handles it (optional)",
    title: "Update several lines",
    mark: "Mark as",
    keep: "Do not change",
    assign: "Now handled by (optional)",
    lines: "Lines",
    all: (group: string) => `All of: ${group}`,
    save: (count: number) => (count ? `Update ${n(count, "line")}` : "Update"),
    needChange: "Choose what to change.",
    none: "No line to mark this way.",
    returnedHint: "Only what is marked as rented can be returned.",
  },
};
export type SupplyDictionary = typeof supply;
