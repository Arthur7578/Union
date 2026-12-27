import type { guestSetupEn } from "./guestSetup.en";

export const guestSetupFr: typeof guestSetupEn = {
  subtitle: "Choisissez une allure, remplissez la page, puis relisez-la comme un invité.",
  stepLook: "1. Choisissez l'allure",
  lookLead: "Elle décide de ce que vos invités voient. Changez-en quand vous voulez : rien de ce que vous avez écrit n'est effacé.",
  notShown: (parts) => `Ne montre pas : ${parts}`,
  lookHides: (look, parts) => `${look} masque : ${parts}. Votre contenu est gardé.`,
  papers: "Comparer les papiers de l'allure Faire-part (à l'essai)",
  stepContent: "2. Remplissez votre page",
  contentLead: (look) => `Ce que vos invités lisent avec l'allure ${look}, dans l'ordre. Ouvrez une partie pour l'écrire, ou éteignez-la.`,
  contentLeadPlain: "Ce que vos invités lisent, dans l'ordre. Ouvrez une partie pour l'écrire, ou éteignez-la.",
  list: "Votre page, partie par partie",
  progress: (ready, total, missing) =>
    missing ? `${ready} ${ready > 1 ? "parties prêtes" : "partie prête"} sur ${total}. Reste à écrire : ${missing}.` : "Toutes les parties sont prêtes.",
  continueWith: (part) => `Continuer : ${part}`,
  everything: "Tout modifier sur une seule page",
  hiddenWith: (look) => `Masqué avec l'allure ${look}`,
  keptText: "Votre contenu est gardé.",
  hiddenLong: (look, looks) =>
    `Masqué avec l'allure ${look} : vos invités ne le voient pas. Ce que vous écrivez ici est gardé, et s'affiche avec ${looks}.`,
  showAnyway: "Voir et modifier quand même",
  optional: "Facultatif · rien d'ajouté pour l'instant",
  stepCheck: "3. Relisez comme un invité",
  checkLead: "Votre page telle que vos invités la découvriront. Y essayer une réponse n'enregistre rien.",
  send: "Envoyer l'invitation",
  sendSub: "Le lien de groupe, ou un message à chaque invité",
  blocks: {
    card: { label: "Le faire-part dans son enveloppe", sub: "Le carton que vos invités ouvrent en premier, avec un texte déjà prêt" },
    details: { label: "Photos et détails", sub: "Votre photo, le lieu en quelques mots, des idées de tenue" },
  },
  currentLook: (look) => `Allure : ${look}`,
  changeLook: "Changer",
  next: (part) => `Suivant : ${part}`,
  backToPage: "Retour à votre page invité",
  unsaved: "Des modifications ne sont pas enregistrées.",
  leaveAnyway: "Continuer sans enregistrer",
};
