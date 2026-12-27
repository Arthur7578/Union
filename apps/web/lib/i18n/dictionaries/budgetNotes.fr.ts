import type { BudgetNotesDictionary } from "./budgetNotes.en";

const names = (list: string[]) => (list.length > 3 ? `${list.slice(0, 2).join(", ")} et ${list.length - 2} autres` : list.join(", "));

export const budgetNotes: BudgetNotesDictionary = {
  title: "Ce qu’Union a remarqué",
  start: "Dès vos premiers prix, Union vous signalera ici ce qui s’oublie facilement : une livraison non chiffrée, un poste sans offre, une enveloppe ou votre cible dépassée, des paiements qui ne tombent pas juste.",
  nothing: "Rien à signaler pour l’instant. Union compare vos devis, vos enveloppes et vos paiements à chaque changement.",
  more: (count) => (count > 1 ? `Voir les ${count} autres` : "Voir le dernier point"),
  less: "Voir moins",
  targetOver: (amount) => `Votre cible est dépassée d’au moins ${amount}`,
  targetOverSub: "Même avec les offres les moins chères.",
  envelopeOver: (theme, amount) => `${theme} : enveloppe dépassée d’au moins ${amount}`,
  envelopeOverSub: "Changez l’enveloppe, ou un poste de ce thème.",
  paymentsMissing: (who, amount) => `${who} : ${amount} signés, absents de vos paiements`,
  paymentsMissingSub: "Ajoutez le paiement qui manque.",
  paymentsOver: (who, amount) => `${who} : vos paiements dépassent de ${amount} le montant signé`,
  paymentsOverSub: "Vérifiez les montants, ou le devis.",
  paidUnpriced: (who, what, amount) => `${who}, ${what} : ${amount} payés, mais pas de prix`,
  paidUnpricedSub: "Ajoutez le prix de l’offre pour voir ce qu’il reste à payer.",
  paidUnsigned: (who, what, amount) => `${who}, ${what} : ${amount} payés, mais le devis n’est pas marqué comme signé`,
  paidUnsignedSub: "Choisissez l’offre et marquez le devis comme signé, pour la compter dans l’engagé.",
  uncounted: (amount) => `${amount} de vos paiements ne sont pas dans le prévisionnel`,
  uncountedSub: "Aucun poste du budget n’a de prix pour cette somme.",
  delivery: (who) => `Livraison à demander : ${names(who)}`,
  deliverySub: "Vous l’avez choisi, mais le coût de la livraison n’est pas connu. Mettez 0 s’il n’y en a pas.",
  noOffer: (lines) => `Pas encore d’offre : ${names(lines)}`,
  noOfferSub: "Ajoutez un prestataire, ou prévoyez de le faire vous-mêmes.",
};
