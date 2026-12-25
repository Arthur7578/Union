import type { PaymentStatus } from "@union/shared";

const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** What is paid and to pay: /plan/budget/payments, a vendor's page, Today. */
export const payments = {
  title: "Payments",
  lead: "Tick a payment once you have made it. Union pays nobody and sends no reminder.",
  add: "Add a payment",
  empty: "Write down each deposit and balance, with its date and who pays. Here you will see what is paid, what is left and what comes next.",
  emptyVendor: "No payment written down yet.",

  committed: "Committed",
  paid: "Paid",
  left: "Left to pay",
  outside: (amount: string) => `Also paid, outside what is committed: ${amount}.`,
  outsideOnly: (amount: string) => `Paid: ${amount}. Nothing is signed for it, so it is not part of what is committed.`,
  noneCommitted: "Nothing committed yet: what is left to pay will show once a quote is signed.",
  seeAll: "See the payments",
  unsigned: "Nothing is signed with this vendor yet: this is not part of what is committed.",

  gapMissing: (amount: string) => `${amount} of what is signed is not in your payments yet.`,
  gapOver: (amount: string) => `Your payments come to ${amount} more than what is signed.`,
  gapDelivery: "Their delivery is not known, so it is not in what is signed.",

  toPay: "To pay",
  noDate: "No date",
  paidList: "Already paid",
  nothingToPay: "Nothing left to pay in what you wrote down.",
  late: "Late",
  today: "Today",
  tomorrow: "Tomorrow",
  before: (day: string) => `by ${day}`,
  paidOn: (day: string) => `paid on ${day}`,
  payer: (name: string) => `payer: ${name}`,
  toCheck: "To check",
  noVendor: "No vendor",

  byPayer: "Who pays",
  payerNone: "Not said",
  payerPaid: (amount: string) => `${amount} paid`,
  payerToCome: (amount: string) => `${amount} to pay`,

  markPaid: (label: string) => `Mark as paid: ${label}`,
  paidToast: (label: string) => `Paid: ${label}`,
  unpaidToast: (label: string) => `To pay again: ${label}`,
  removedToast: (label: string) => `Deleted: ${label}`,

  todayTitle: (label: string, who: string | null) => (who ? `Pay ${who}: ${label}` : `Pay: ${label}`),
  todayLate: (count: number) => `${n(count, "payment")} late`,
  todayAll: "See the payments",
  tasksAndPayments: "Your tasks and payments",

  form: {
    new: "New payment",
    edit: "Edit the payment",
    to: "Paid to",
    toNone: "No vendor (shop, materials…)",
    line: "For which line of the budget",
    lineNone: "No line in particular",
    lineHint: "A payment does not change the forecast. The price goes on the line.",
    label: "What it is",
    labelPlaceholder: "E.g. Deposit",
    labels: ["Deposit", "Second payment", "Balance"] as string[],
    amount: "Amount (€)",
    fill: (amount: string) => `What is left to plan: ${amount}`,
    due: "To pay by (optional)",
    status: "Where it stands",
    statuses: { due: "To pay", check: "To check", paid: "Paid" } as Record<PaymentStatus, string>,
    checkHint: "Not sure it was paid, or of the amount: it is not counted as paid.",
    paidOn: "Paid on (optional)",
    payer: "Who pays (optional)",
    payerHint: "Anyone, even without a Union account. They get no message.",
    note: "Note (optional)",
    save: "Save",
    add: "Add",
    remove: "Delete this payment",
    needLabel: "Say what the payment is.",
    needAmount: "Give the amount. Example: 350",
  },
};

export type PaymentsDictionary = typeof payments;
