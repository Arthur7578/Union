const names = (list: string[]) => (list.length > 3 ? `${list.slice(0, 2).join(", ")} and ${list.length - 2} more` : list.join(", "));

/** What Union points out in the budget (packages/shared/src/budgetNotes.ts). */
export const budgetNotes = {
  title: "What Union noticed",
  start: "Once your first prices are in, Union will point out here what is easy to miss: a delivery nobody priced, a line with no offer, an envelope or your target exceeded, payments that do not add up.",
  nothing: "Nothing to point out for now. Union compares your quotes, envelopes and payments each time you change them.",
  more: (count: number) => `See ${count} more`,
  less: "See fewer",
  targetOver: (amount: string) => `Your target is exceeded by at least ${amount}`,
  targetOverSub: "Even with the cheapest offers.",
  envelopeOver: (theme: string, amount: string) => `${theme}: envelope exceeded by at least ${amount}`,
  envelopeOverSub: "Change the envelope, or a line of this theme.",
  paymentsMissing: (who: string, amount: string) => `${who}: ${amount} signed but not in your payments`,
  paymentsMissingSub: "Add the payment that is missing.",
  paymentsOver: (who: string, amount: string) => `${who}: your payments are ${amount} over what is signed`,
  paymentsOverSub: "Check the amounts, or the quote.",
  paidUnpriced: (who: string, what: string, amount: string) => `${who}, ${what}: ${amount} paid, but no price`,
  paidUnpricedSub: "Add the price of the offer to see what is left to pay.",
  paidUnsigned: (who: string, what: string, amount: string) => `${who}, ${what}: ${amount} paid, but not marked as signed`,
  paidUnsignedSub: "Choose it and mark the quote as signed, to count it as committed.",
  uncounted: (amount: string) => `${amount} in your payments is not in the forecast`,
  uncountedSub: "No line of the budget has a price for it.",
  delivery: (who: string[]) => `Delivery to ask: ${names(who)}`,
  deliverySub: "You chose them, but the cost of delivery is not known. Put 0 if there is none.",
  noOffer: (lines: string[]) => `No offer yet: ${names(lines)}`,
  noOfferSub: "Add a vendor, or plan to make it yourselves.",
};

export type BudgetNotesDictionary = typeof budgetNotes;
