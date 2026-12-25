import type { BedKind } from "@union/shared";
import type { StayRoomsDictionary } from "./stayRooms.en";

const s = (n: number) => (n > 1 ? "s" : "");
const people = (n: number) => `${n} personne${s(n)}`;
const beds: Record<BedKind, [one: string, many: string]> = {
  double: ["Lit double", "lits doubles"],
  single: ["Lit simple", "lits simples"],
  bunk: ["Lits superposés", "lits superposés"],
  sofa_bed: ["Canapé-lit", "canapés-lits"],
  cot: ["Lit bébé", "lits bébé"],
  other: ["Autre couchage", "autres couchages"],
};

export const stayRooms: StayRoomsDictionary = {
  title: (n) => (n ? `Chambres (${n})` : "Chambres et lits"),
  lead: "Facultatif. Décrivez les chambres d’une maison pour dire qui dort dans quel lit. Pour un hôtel, le nombre de personnes suffit.",
  add: "Ajouter des chambres",
  addTitle: "Nouvelle chambre",
  numbered: (n) => `Chambre ${n}`,
  edit: "Modifier",
  editNamed: (room) => `Modifier ${room}`,
  bed: (kind, n) => (n == null ? beds[kind][0] : `${beds[kind][0]} ${n}`),
  bedCount: (kind, n) => (n === 1 ? (kind === "bunk" ? "lits superposés" : `1 ${beds[kind][0].toLowerCase()}`) : `${n} ${beds[kind][1]}`),
  couple: "Les mariés",
  missing: (n) => (n === 1 ? "Il manque 1 place" : `Il manque ${n} places`),
  noBeds: "Lits non renseignés",
  bedOver: (bed, n) => `${bed} : ${n} de trop`,
  atLeast: (n, capacity) => `${people(n)}, au moins ${capacity} place${s(capacity)}`,
  atLeastFree: (capacity) => `Au moins ${capacity} place${s(capacity)}`,
  cardLine: (rooms, without) => `${rooms} chambre${s(rooms)}${without ? `, ${people(without)} encore sans chambre` : ""}`,
  noRoom: (n) => `Sans chambre (${n})`,
  noRoomAny: "sans chambre",
  inRoom: (names, room) => `${names} : ${room}`,
  noRoomLead: "Ces personnes dorment dans ce lieu. Touchez un nom pour choisir une chambre.",
  noRoomOption: "Pas encore de chambre",
  noRoomOptionSub: "Reste dans ce lieu",
  put: "Installer des personnes",
  putIn: (room) => `Installer des personnes : ${room}`,
  putTitle: (room) => `Qui dort ici : ${room}`,
  alreadyHere: "Déjà dans ce lieu",
  nobodyLeft: "Tout le monde a déjà une chambre ou son propre lit.",
  room: "Chambre",
  bedPick: "Lit",
  anyBed: "Lit non choisi",
  otherPlace: "Ailleurs",
  settled: (who, where) => `Enregistré : ${who}, ${where}.`,
  bedsFor: (n, total) =>
    total == null ? `Lits décrits pour ${people(n)}`
    : n > total ? `Lits décrits pour ${people(n)}, ${n - total} de plus que votre total de ${total}`
    : `Lits décrits pour ${people(n)} sur ${total}`,
  extraLead: "C’est votre total qui compte. Si les lits sont justes, changez-le.",
  useBeds: (n) => `Passer le total à ${n}`,
  capacityPartial: (rooms) => `${rooms} chambre${s(rooms)} n’${rooms > 1 ? "ont" : "a"} pas encore de lit : c’est un minimum.`,
  form: {
    name: "Nom de la chambre",
    beds: "Lits",
    bedsHint: "Touchez un lit pour l’ajouter.",
    addBed: (bed) => `Ajouter : ${bed.toLowerCase()}`,
    sleeps: (bed) => `Personnes, ${bed.toLowerCase()}`,
    removeBed: (bed) => `Retirer : ${bed.toLowerCase()}`,
    doubleHint: "Un lit double compte 2 places. Mettez 1 si une personne y dort seule.",
    total: (n) => `Pour ${people(n)}`,
    alike: "Chambres identiques",
    alikeNames: (first, last) => `De ${first} à ${last}`,
    note: "Note privée",
    notePlaceholder: "Rez-de-chaussée, salle de bain partagée",
    noteHint: "Visible par vous et votre équipe seulement.",
    addNext: "Ajouter, puis suivante",
    addClose: "Ajouter et fermer",
    save: "Enregistrer",
    added: (names) => (names.length === 1 ? `${names[0]} : ajoutée.` : `${names.length} chambres ajoutées.`),
  },
  remove: "Supprimer cette chambre",
  removeTitle: (room) => `Supprimer ${room} ?`,
  removeBody: (n) =>
    `${n === 0 ? "Personne n’y dort." : n === 1 ? "La personne qui y dort reste dans ce lieu, sans chambre." : `Les ${n} personnes qui y dorment restent dans ce lieu, sans chambre.`} Ses lits disparaissent aussi. C’est définitif.`,
};
