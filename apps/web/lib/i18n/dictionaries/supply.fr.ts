import type { SupplyDictionary } from "./supply.en";

const n = (count: number, mot: string) => `${count} ${mot}${count > 1 ? "s" : ""}`;

export const supply: SupplyDictionary = {
  view: "Ce que vous suivez",
  views: { costs: "Coûts", supply: "Commandes" },
  steps: { find: "À trouver", make: "À faire", order: "À commander", receive: "À recevoir", here: "Sur place" },
  status: { todo: "À commander", ordered: "Commandé", received: "Reçu", returned: "Rendu" },
  sourcing: { rent: "En location", buy: "À l’achat" },
  title: "Commande et réception",
  hint: "C’est vous qui le dites : cela ne change ni la signature ni les paiements.",
  hintPackage: "Pour ce poste seulement : les autres du pack ont le leur.",
  lineStatus: (line, status) => `${line}\u00a0: ${status}`,
  who: "Qui s’en occupe",
  handledBy: (who) => `Géré par ${who}`,
  leftOut: (count) => `${n(count, "poste")} non ${count > 1 ? "affichés : des prestations" : "affiché : une prestation"} sans rien à commander ni à recevoir.`,
  noneHere: "Rien ici.",
  update: "Mettre à jour plusieurs postes",
  updateVendor: "Mettre à jour ce qui est arrivé",
  updated: (count) => `${n(count, "poste")} mis à jour`,
  form: {
    sourcing: "Louer ou acheter (facultatif)",
    sourcingNone: "Non précisé",
    rent: "Louer",
    buy: "Acheter",
    who: "Qui s’en occupe (facultatif)",
    title: "Mettre à jour plusieurs postes",
    mark: "Marquer comme",
    keep: "Ne pas changer",
    assign: "Désormais géré par (facultatif)",
    lines: "Postes",
    all: (group) => `Tout cocher : ${group}`,
    save: (count) => (count ? `Mettre à jour ${n(count, "poste")}` : "Mettre à jour"),
    needChange: "Choisissez ce qui change.",
    none: "Aucun poste à marquer ainsi.",
    returnedHint: "Seul ce qui est noté en location peut être rendu.",
  },
};
