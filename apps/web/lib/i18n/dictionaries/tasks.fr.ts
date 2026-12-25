import type { TasksDictionary } from "./tasks.en";

const n = (count: number, mot: string) => `${count} ${mot}${count > 1 ? "s" : ""}`;

export const tasks: TasksDictionary = {
  loading: "Chargement de vos tâches",
  loadFailed: "Vos tâches n’ont pas pu être chargées.",
  saveFailed: { strong: "Pas encore enregistré.", rest: "Votre changement reste affiché ici. Vérifiez votre connexion." },
  refused: "Quelqu’un d’autre a modifié les tâches en même temps. Voici la dernière version, vérifiez-la avant de continuer.",
  retry: "Réessayer",
  close: "Fermer",

  open: (count) => `${count} à faire`,
  late: (count) => `${count} en retard`,
  lateTasks: (count) => `${n(count, "tâche")} en retard`,
  noneLate: "Aucune tâche en retard",

  addLabel: "Nouvelle tâche ou point à vérifier",
  addPlaceholder: "Une tâche, un point à vérifier…",
  add: "Ajouter",
  addMore: "Préciser une date ou une personne",
  addMoreHint: "Gardées pour les tâches suivantes, jusqu’à ce que vous les changiez.",
  added: (title) => `Ajouté : ${title}`,
  addedMany: (count) => `${count} tâches ajoutées, une par ligne.`,

  emptyTitle: "Que reste-t-il à faire ?",
  emptyBody:
    "Une ligne suffit : « Réserver le DJ », ou un point à vérifier comme « Y a-t-il un parking ? ». Vous pouvez aussi coller toute une liste, une tâche par ligne.",

  show: "Quelles tâches",
  showOpen: "À faire",
  showDone: "Faites",
  who: "Les tâches de qui",
  everyone: "Tout le monde",
  nobody: "Personne encore",
  noOpen: "Plus rien à faire ici.",
  noDone: "Rien de fait ici pour l’instant.",
  noDate: "Sans date",

  markDone: (title) => `Marquer « ${title} » comme faite`,
  doneToast: (title) => `Fait : ${title}`,
  reopenedToast: (title) => `De nouveau à faire : ${title}`,
  removedToast: (title) => `Supprimé : ${title}`,
  lateBadge: "En retard",
  today: "Aujourd’hui",
  tomorrow: "Demain",
  high: "Priorité haute",

  editTitle: "La tâche",
  title: "Tâche",
  needTitle: "Écrivez ce qu’il y a à faire.",
  dueOn: "Date",
  owner: "Qui s’en occupe",
  ownerHint: "Toute personne qui aide, même sans compte Union. Elle ne reçoit aucun message.",
  status: "Où elle en est",
  statuses: { todo: "À faire", doing: "En cours", waiting: "En attente", done: "Faite" },
  priority: "Priorité",
  priorities: { high: "Haute", normal: "Normale", low: "Basse" },
  category: "Catégorie",
  clear: (field) => `Effacer : ${field}`,
  choices: (field) => `${field} : noms déjà utilisés`,
  note: "Note",
  save: "Enregistrer",
  remove: "Supprimer cette tâche",

  unionLater:
    "Ce qu’Union fera de son côté, comme relancer un contrat ou comparer des photographes, s’affichera ici le moment venu. Pour l’instant, cette liste ne contient que vos propres tâches.",

  yours: "Vos tâches",
  noneSoon: "Aucune tâche en retard ni prévue dans les 7 prochains jours.",
  allDone: "Tout ce que vous avez noté est fait.",
  startTitle: "Ici, ce qui compte en ce moment",
  startBody:
    "Union n’a encore aucune tâche de votre part, et ne peut donc pas dire où vous en êtes. Ajoutez-en, avec une date quand il y en a une : Union signalera ici ce qui est en retard et ce qui arrive cette semaine.",
  seeAll: (count) => `Voir toutes les tâches (${count})`,
  addFirst: "Ajouter vos tâches",
};
