import type { Dictionary } from "./en";

// French translation. Typed against `Dictionary` — the compiler enforces
// that this file exposes exactly the same keys (and function signatures)
// as `en.ts`. If a new English key ships without a French translation,
// `npm run typecheck` fails at CI time, so French can never silently
// drift behind the app.

export const fr: Dictionary = {
  lang: {
    en: "Anglais",
    fr: "Français",
    switchTo: "Langue",
  },

  common: {
    loading: "Chargement…",
    oneMoment: "Un instant…",
    back: "Retour",
    backHome: "← Retour à l'accueil",
    save: "Enregistrer",
    saving: "Enregistrement…",
    cancel: "Annuler",
    retry: "Réessayer",
    edit: "Modifier",
    delete: "Supprimer",
    add: "Ajouter",
    open: "Ouvrir",
    close: "Fermer",
    signOut: "Se déconnecter",
    signIn: "Se connecter",
    signingOut: "Déconnexion…",
    yes: "Oui",
    no: "Non",
    error: "Une erreur est survenue.",
    sample: "Exemple",
    live: "En direct",
    demo: "Données de démonstration",
    demoNotice:
      "Cet écran affiche du contenu d'exemple — pas les vraies données de votre mariage. C'est un aperçu d'une fonctionnalité qui n'est pas encore reliée au backend.",
    handle: "Je m'en charge",
    invite: "Inviter",
    adding: "Ajout…",
    phoneCountry: "Pays",
    phoneChooseCountry: "Choisir un pays",
    phoneCountryMissing:
      "Pays non renseigné. Choisissez-le pour que ce numéro soit reconnu de façon fiable.",
    phoneInvalid: "Vérifiez ce numéro : il semble incomplet.",
  },

  landing: {
    kicker: "L'IA négociatrice de mariage",
    tagline:
      "L'IA qui ne se contente pas de vous aider à organiser le mariage — elle négocie avec les prestataires, conclut les accords, et garde tout sous contrôle en toute sérénité.",
    getStarted: "Commencer",
    signIn: "Se connecter",
    openUnion: "Ouvrir Union →",
    rsvpHint:
      "Ici pour un RSVP ? Utilisez le lien d'invitation personnel que le couple vous a envoyé.",
  },

  signIn: {
    title: "Union",
    subEmail: "Connectez-vous avec votre e-mail — nous vous enverrons un code à 8 chiffres.",
    subCode: (email: string) => `Saisissez le code à 8 chiffres envoyé à ${email}.`,
    emailLabel: "Adresse e-mail",
    emailPlaceholder: "vous@exemple.com",
    codeLabel: "Code à 8 chiffres",
    codePlaceholder: "12345678",
    sending: "Envoi…",
    sendCode: "Recevoir un code par e-mail",
    verifying: "Vérification…",
    submit: "Se connecter",
    useDifferentEmail: "Utiliser une autre adresse",
    resend: "Renvoyer le code",
    errSend: "Impossible d'envoyer le code.",
    errVerify: "Ce code n'a pas fonctionné — réessayez.",
    errSignOut: "Impossible de vous déconnecter.",
    checking: "Vérification de votre connexion…",
    alreadyTitle: "Vous êtes déjà connecté·e",
    alreadySubWithEmail: (email: string) =>
      `Connecté·e en tant que ${email}. Entrez dans Union — ou déconnectez-vous pour utiliser une autre adresse.`,
    alreadySubNoEmail:
      "Vous êtes connecté·e. Entrez dans Union — ou déconnectez-vous pour utiliser une autre adresse.",
    continue: "Entrer dans Union",
    signOutAndSwitch: "Se déconnecter et changer d'adresse",
  },

  onboarding: {
    title: "Préparons votre mariage",
    sub: "Juste les bases — vous pourrez tout modifier plus tard.",
    yourName: "Votre prénom",
    partnerName: "Prénom de votre partenaire",
    weddingDate: "Date du mariage",
    venue: "Lieu (si vous en avez déjà un)",
    saving: "Configuration…",
    submit: "Commencer à planifier",
    errSave: "Enregistrement impossible. Réessayez.",
    yourNamePlaceholder: "Maya",
    partnerNamePlaceholder: "Daniel",
    venuePlaceholder: "Domaine des Fleurs Sauvages",
  },

  weddingPicker: {
    title: "Quel mariage organisez-vous ?",
    sub: "Choisissez le mariage à ouvrir. Vous pourrez en changer depuis Compte.",
    loading: "Recherche de vos mariages…",
    untitled: "Mariage",
    owner: "Votre mariage",
    coOrganiser: "Co-organisateur·rice",
    differentAccount: "Se déconnecter et changer de compte",
    invitedUnavailable:
      "Cette invitation ne peut pas encore être ouverte. Ce mariage n'est pas disponible pour ce compte ; Union ne vous a donc pas redirigé vers un autre mariage.",
  },

  invitation: {
    loading: "Ouverture de votre invitation…",
    kicker: "Invitation à organiser",
    title: (couple: string) =>
      `Vous êtes invité·e à organiser le mariage de ${couple}`,
    sub: "Rejoignez les organisateurs dans Union pour préparer ce mariage ensemble.",
    invitedWedding: "Votre invitation",
    openInvited: "Commencer à organiser ce mariage",
    otherTitle: "Vos autres mariages",
    otherSub:
      "Vous pouvez ouvrir un autre mariage. Votre invitation restera disponible jusqu'à votre choix.",
    openOther: "Ouvrir ce mariage",
    unavailableTitle: "Cette invitation n'est pas encore disponible",
    unavailableBody:
      "Union ne peut pas ouvrir le mariage invité avec ce compte. Vous pouvez choisir un autre mariage disponible ou vous connecter avec un autre compte.",
    signedInAs: (email: string) => `Connecté·e en tant que ${email}`,
    differentAccount: "Se déconnecter et changer de compte",
  },

  today: {
    goodMorning: (name: string) => `Bonjour, ${name}.`,
    onTrack: "Tout roule",
    daysToGo: "jours restants",
    setYourDate: "définir la date",
    dateTBD: "Date à définir",
    handlingLead: {
      before: "Union s'occupe de",
      strong: "trois choses",
      after:
        " pour vous en ce moment. Rien à craindre aujourd'hui — sauf une jolie décision à prendre.",
    },
    guestTasks: "Sur vos invités",
    needsYou: "À valider aujourd'hui",
    approveFlorist: "Valider le devis final du fleuriste",
    floristBody: {
      before: "Union a négocié The Wild Stem à",
      priceHighlight: "3 300 $",
      middle: " — ",
      savings: "540 $ de moins",
      end: " que votre budget floral, mêmes compositions style jardin que vous aviez adorées.",
    },
    approve: "Valider",
    review: "Voir le détail",
    yourGuests: "Vos invités",
    guestStatsComing: "Viennent",
    guestStatsMaybe: "Peut-être",
    guestStatsWaiting: "En attente",
    guestStatsCant: "Absents",
    guestStatsSummary: (parties: number, invited: number) =>
      `${parties} foyers · ${invited} invités`,
    guestStatsSummaryRange: (parties: number, firm: number, ceiling: number) =>
      `${parties} foyers · ${firm}–${ceiling} attendus`,
    openGuests: "Ouvrir les invités →",
    unionHandling: "Union s'en occupe",
    activity: "Activité",
    justClosed: "Fraîchement bouclé",
    venueDepositPaid: "Acompte du lieu payé — il est à vous",
    venueDepositMeta: (venue: string, name: string) =>
      `${venue} · validé par ${name} · il y a 2 jours`,
    openingUnion: "Ouverture d'Union…",
  },

  nav: {
    label: "Navigation principale",
    plan: "Planning",
    budget: "Budget",
    union: "Union",
    guests: "Invités",
    you: "Vous",
  },

  sections: {
    label: "Sections",
    today: "Aujourd'hui",
    comingUp: "À venir",
    weekend: "Le week-end",
    budgetLines: "Par poste",
    vendors: "Prestataires",
  },

  guests: {
    title: "Invités",
    kicker: "invités",
    kickerFallback: "Liste des invités",
    add: "Ajouter un invité",
    addShort: "Ajouter",
    empty: "Aucun invité pour l'instant — ajoutez votre première invitation.",
    noGuestsTitle: "Aucun invité pour l'instant",
    noGuestsBody: "Ajoutez la première personne que vous invitez pour commencer.",
    noMatches: "Aucun invité ne correspond.",
    searchPlaceholder: "Rechercher par nom, e-mail, groupe…",
    filterAll: "Tous",
    filterComing: "Viennent",
    filterMaybe: "Peut-être",
    filterWaiting: "En attente",
    filterCant: "Absents",
    headcountRange: (firm: number, ceiling: number) =>
      `Prévoyez ${firm}–${ceiling} : ${firm} confirmés, jusqu'à ${ceiling} si tous les peut-être viennent.`,
    loadingList: "Chargement de vos invités…",
    planningTools: "Outils de planification",
    tools: {
      groupsLabel: "Groupes & rôles",
      groupsSub: "Codez votre liste par couleur",
      seatingLabel: "Plan de table & cérémonie",
      seatingSub: "Qui s'assoit où, à la cérémonie et au repas",
      staysLabel: "Hébergements & voyages",
      staysSub: "Où dorment vos invités, nuit par nuit",
      cateringLabel: "Traiteur & export",
      cateringSub: "Effectif, enfants et régimes ; la liste en tableur",
      formsLabel: "Formulaires",
      formsSub: "RSVP, et vos formulaires ajoutés",
      smsTemplateLabel: "Modèle SMS",
      fairePartLabel: "Carton d'invitation",
      fairePartSub: "Le texte du carton",
      smsTemplateSub: "Expéditeur + texte d'invitation",
      groupLinkLabel: "Lien de groupe",
      groupLinkSub: "Un seul lien pour un groupe WhatsApp",
      modulesLabel: "Modules de l'invitation",
      modulesSub: "Les sections affichées, activées ou non",
      pageContentLabel: "Contenu de la page invité",
      pageContentSub: "Mot, week-end, questions",
      duplicatesLabel: "Doublons",
      duplicatesSub: "Fusionner les enfants de co-parents",
      permissionsLabel: "+1 & enfants",
      permissionsSub: "Ce que les invités peuvent ajouter",
    },
    record: {
      notFound: "Invité introuvable",
      back: "Retour à la liste",
      status: { attending: "Vient", maybe: "Pas encore sûr", declined: "Ne vient pas", pending: "En attente de réponse" },
      age: {
        label: "Âge",
        yearsOld: (n: number) => (n <= 1 ? `${n} an` : `${n} ans`),
        edit: "Modifier l'âge",
        add: "+ Ajouter l'âge (seulement s'il compte pour le repas ou le couchage)",
        saveError: "Impossible d'enregistrer l'âge.",
      },
      invite: {
        title: "Lien d'invitation",
        copy: "Copier le lien",
        copied: "Copié !",
        email: "Inviter par e-mail",
        sms: "Inviter par SMS",
        noPhone: "Pour inviter par SMS, ajoutez un numéro de téléphone à cet invité dans les coordonnées plus bas.",
        noSender: "Pour inviter par SMS, configurez d'abord votre numéro d'envoi dans les réglages du modèle de SMS.",
        openSms: "Ouvrir les réglages du modèle de SMS",
        smsSent: (to: string) => `SMS envoyé au ${to}.`,
        signedOut: "Vous êtes déconnecté.",
        smsError: "Impossible d'envoyer le SMS.",
        lastReminder: (date: string) => `Dernière relance le ${date}`,
        emailSubject: (couple: string) => `Vous êtes invité — répondez à ${couple}`,
        emailBody: (first: string, url: string, couple: string) =>
          `Bonjour ${first},\n\nNous serions ravis de fêter ce jour avec vous. Votre lien pour répondre :\n${url}\n\nAvec toute notre affection,\n${couple}`,
        us: "nous",
      },
      sms: {
        title: "Inviter par SMS",
        lead: "Relisez et ajustez le message. Ces modifications ne changent pas votre modèle : elles ne valent que pour cet envoi.",
        to: "À",
        from: "De",
        message: "Message",
        chars: (n: number) => (n <= 1 ? `${n} caractère` : `${n} caractères`),
        segments: (n: number, encoding: string) => `${n} SMS · ${encoding}`,
        cancel: "Annuler",
        send: "Confirmer l'envoi",
        sending: "Envoi…",
      },
      rsvp: {
        title: "Réponse",
        lead: (name: string) => `Notez ce que ${name} vous a dit : c'est compté tout de suite dans votre effectif.`,
        reconfirmation: "Réponses à la reconfirmation",
        noAnswer: "Pas de réponse",
        answeredFor: "Répondu pour",
        aRelative: "un proche",
        legacyDiet: "Régime alimentaire ou allergies",
        legacyNote: "Un mot de leur part",
        record: "Enregistrer la réponse",
        saving: "Enregistrement…",
        clear: "Effacer",
        recorded: "Réponse enregistrée.",
        cleared: "Réponse effacée.",
        recordError: "Impossible d'enregistrer la réponse.",
        clearError: "Impossible d'effacer la réponse.",
      },
      forms: {
        title: "Réponses aux formulaires",
        loading: "Chargement des réponses…",
        none: "Pas encore d'autre formulaire.",
        yourForms: "Vos formulaires",
        loadError: "Impossible de charger les réponses aux formulaires.",
        status: { live: "En ligne", scheduled: "Programmé", closed: "Fermé", draft: "Brouillon" },
        answered: (n: number, total: number) => `${n} sur ${total} ${n <= 1 ? "répondue" : "répondues"}`,
        notSent: "Pas encore envoyé",
        noAnswerYet: "Pas encore de réponse",
        perPerson: "posé à chaque personne",
        noQuestions: "Ils ont répondu, mais ce formulaire n'a pas de question.",
        leftBlank: "Laissé vide",
        notAnswered: (name: string) => `${name} n'a pas encore répondu à celui-ci.`,
        closedNoAnswer: "Ce formulaire s'est fermé sans réponse de leur part.",
        hidden: "Les invités ne voient pas encore ce formulaire.",
      },
      links: {
        title: "Liens de parenté",
        none: "Aucun invité lié pour l'instant.",
        partner: "Partenaire",
        child: "Enfant",
        parent: "Parent",
        removeLink: (name: string) => `Retirer le lien avec ${name}`,
        hasPartner: "Cet invité a déjà un partenaire. Retirez ce lien avant d'en ajouter un autre.",
        addPartner: "Ajouter un partenaire",
        addChild: "Ajouter un enfant",
        addParent: "Ajouter un parent",
        searchPartner: "Tapez un nom pour chercher ou ajouter un partenaire…",
        searchChild: "Tapez un nom pour chercher ou ajouter un enfant…",
        searchParent: "Tapez un nom pour chercher ou ajouter un parent…",
        savePartner: "Ajouter le partenaire",
        saveChild: "Ajouter l'enfant",
        saveParent: "Ajouter le parent",
        childAge: "Âge (facultatif, utile pour le repas et le couchage)",
        adding: "Ajout…",
        cancel: "Annuler",
        loadError: "Impossible de charger les liens.",
        linkError: "Impossible de les lier.",
        addError: "Impossible de l'ajouter.",
        removeError: "Impossible de retirer le lien.",
      },
      details: {
        title: "Coordonnées",
        firstName: "Prénom",
        lastName: "Nom",
        email: "E-mail",
        phone: "Téléphone",
        canAddPartner: "Peut ajouter un partenaire depuis sa réponse",
        canAddKids: "Peut ajouter des enfants depuis sa réponse",
        inherit: "Réglage du mariage",
        yes: "Oui",
        no: "Non",
        groups: "Groupes",
        role: "Rôle dans le mariage",
        rolePlaceholder: "Témoin, officiant…",
        language: "Langue imposée",
        languageNone: (lang: string) => `— Aucune · celle du navigateur, sinon ${lang} —`,
        languageHint: (lang: string) =>
          `Seulement pour un invité dont vous connaissez la langue mieux que son appareil. Sans langue imposée, son invitation s'ouvre dans la langue de son navigateur, sinon en ${lang}, la langue de votre mariage (modifiable dans Votre mariage).`,
        guestChose: (name: string, lang: string) =>
          `${name} est passé en ${lang} dans son invitation. C'est ce qu'il voit, quoi que vous choisissiez ici.`,
        room: "Hébergement",
        none: "— Aucun —",
        table: "Table",
        unassigned: "— Non placé —",
        notes: "Notes (privées)",
        notesPlaceholder: "+1 confirmé au téléphone, allergique aux fruits de mer…",
        save: "Enregistrer",
        saving: "Enregistrement…",
        saved: "Enregistré.",
        saveError: "Impossible d'enregistrer.",
        remove: "Retirer l'invité",
        removeConfirm: (name: string) => `Retirer ${name} de votre liste d'invités ?`,
        removeError: "Impossible de le retirer.",
      },
    },
    importList: {
      title: "Importer des invités",
      back: "Retour à la liste",
      lead: "Collez votre liste ou choisissez un fichier CSV. Union lit les noms, e-mails et téléphones ; rien n'est ajouté avant que vous ayez vérifié et confirmé.",
      pasteLabel: "Collez votre liste",
      pasteHint: "Un invité par ligne : son nom, puis un e-mail et un téléphone si vous les avez. Depuis Notes, WhatsApp ou un tableur.",
      pastePlaceholder: "Léa Martin, lea@exemple.fr\nHugo Roy, 06 12 34 56 78\nInès Petit",
      fileLabel: "Ou choisissez un fichier CSV",
      fileHint: "Depuis Excel, Numbers ou Google Sheets : enregistrez ou téléchargez la feuille en CSV. Une première ligne qui nomme les colonnes (Prénom, Nom, E-mail, Téléphone, Groupe) aide.",
      fileError: "Impossible de lire ce fichier. Enregistrez-le en CSV et réessayez.",
      previewTitle: (n: number): string => (n <= 1 ? `${n} invité trouvé` : `${n} invités trouvés`),
      alreadyListed: "Déjà dans votre liste ?",
      include: (name: string) => `Ajouter ${name}`,
      skippedTitle: (n: number): string =>
        n <= 1 ? `${n} ligne ignorée : aucun nom trouvé` : `${n} lignes ignorées : aucun nom trouvé`,
      line: (n: number) => `Ligne ${n}`,
      add: (n: number): string => (n <= 1 ? `Ajouter ${n} invité` : `Ajouter ${n} invités`),
      adding: (done: number, total: number) => `Ajout de ${done} sur ${total}…`,
      added: (n: number): string => (n <= 1 ? `${n} invité ajouté.` : `${n} invités ajoutés.`),
      failed: (n: number): string =>
        n <= 1
          ? `${n} invité n'a pas pu être ajouté. Il est resté dans la zone : vérifiez la ligne et réessayez.`
          : `${n} invités n'ont pas pu être ajoutés. Ils sont restés dans la zone : vérifiez les lignes et réessayez.`,
      seeList: "Voir la liste",
      fromNew: "Beaucoup d'invités ? Importez une liste",
      emptyCta: "Importer une liste",
    },
    catering: {
      title: "Traiteur & export",
      back: "Retour à Accueil",
      lead: "Ce que demande votre traiteur, d'après les réponses de vos invités à ce jour.",
      headcountTitle: "Effectif",
      coming: "Viennent",
      maybe: "Peut-être",
      children: "Enfants de moins de 18 ans",
      ageUnknown: (n: number): string =>
        n === 1
          ? "1 invité qui vient n'a pas d'âge renseigné : il n'est compté ni enfant ni adulte."
          : `${n} invités qui viennent n'ont pas d'âge renseigné : ils ne sont comptés ni enfants ni adultes.`,
      dietsTitle: "Régimes alimentaires",
      dietsEmpty: "Aucun invité qui vient n'a encore signalé de régime.",
      dietsCount: (n: number): string => (n === 1 ? "1 invité" : `${n} invités`),
      maybeTag: "Peut-être",
      exportTitle: "La liste des invités en tableur",
      exportBody: "Chaque invité avec ses coordonnées, ses groupes, sa réponse, sa table et son régime. S'ouvre dans Excel, Numbers ou Google Sheets.",
      exportButton: "Télécharger la liste (CSV)",
      fileName: "liste-invites",
      loadError: "Impossible de charger les réponses. Réessayez.",
      csv: {
        firstName: "Prénom",
        lastName: "Nom",
        email: "E-mail",
        phone: "Téléphone",
        groups: "Groupes",
        role: "Rôle",
        reply: "Réponse",
        age: "Âge",
        table: "Table",
        diet: "Régime alimentaire",
      },
    },
    hub: {
      replyBar: "Réponses à ce jour",
      find: "Trouver un invité",
      findPlaceholder: "Chercher par nom, e-mail, groupe",
      stageSending: "L'envoi",
      replied: { attending: "Vient", maybe: "Peut-être", declined: "Ne vient pas", pending: "En attente" },
      listTitle: "Liste des invités",
      shareLink: "Partager le lien de groupe",
      segList: "Liste",
      segInvitation: "Invitation",
      segHosting: "Accueil",
      segHostingTitle: "Où ils s'assoient et où ils dorment",
      whatGuestsSee: "Ce que voient vos invités",
      headcountLine: (invited: number, coming: number) =>
        `${invited} ${invited <= 1 ? "invité" : "invités"} · ${coming} ${coming <= 1 ? "vient" : "viennent"}`,
      manageGroups: "Gérer les groupes & rôles",
      nudgeTitle: (n: number) =>
        n === 1 ? "1 invité n'a pas encore répondu" : `${n} invités n'ont pas encore répondu`,
      nudgeBody: (n: number) =>
        n === 1
          ? "Écrivez-lui : votre messagerie s'ouvre avec son adresse en Cci."
          : `Écrivez aux ${n} qui ont un e-mail : votre messagerie s'ouvre avec eux en Cci.`,
      nudgeRecent: (days: number) =>
        days === 0
          ? "Vous les avez relancés aujourd'hui. Laissez-leur quelques jours."
          : `Vous les avez relancés ${days === 1 ? "hier" : `il y a ${days} jours`}. Laissez-leur quelques jours.`,
      nudgeButton: (n: number) => `Relancer ${n}`,
      nudgeAgain: "Relancer quand même",
      nudgeConfirm: "C'est envoyé ? Notez-les comme relancés, pour savoir qui vous avez déjà relancé.",
      nudgeConfirmYes: "Noter comme relancés",
      nudgeConfirmNo: "Pas maintenant",
      nudgeNoted: (n: number) =>
        n === 1 ? "C'est noté : 1 invité relancé aujourd'hui." : `C'est noté : ${n} invités relancés aujourd'hui.`,
      noEmailTitle: (n: number) =>
        n === 1 ? "1 invité en attente n'a pas d'e-mail" : `${n} invités en attente n'ont pas d'e-mail`,
      noEmailBody: (n: number) =>
        n === 1
          ? "Envoyez-lui son lien par SMS ou WhatsApp depuis sa fiche."
          : "Envoyez-leur leur lien par SMS ou WhatsApp depuis leur fiche.",
      duplicatesTitle: (n: number) => (n === 1 ? "1 doublon possible" : `${n} doublons possibles`),
      duplicatesBody: "Deux fiches désignent peut-être la même personne. Vérifiez avant d'envoyer les invitations.",
      unseatedTitle: (n: number) =>
        n === 1 ? "1 invité qui vient n'a pas de place" : `${n} invités qui viennent n'ont pas de place`,
      unseatedBody: "Placez-les sur le plan de table.",
      maybeTitle: (n: number) => (n === 1 ? "1 invité hésite encore" : `${n} invités hésitent encore`),
      seeThem: "Les voir",
      review: "Vérifier",
      openSeating: "Ouvrir le plan de table",
      noEmail: "Pas d'e-mail : envoyez son lien",
      noEmailFilter: "Sans e-mail",
      clearFilter: "retirer le filtre",
      groupFilter: "Afficher un groupe",
      allGroups: "Tous les groupes",
      openedNoReply: "A ouvert l'invitation, pas encore répondu",
      openedSplit: (opened: number, notOpened: number): string =>
        `${opened} ${opened > 1 ? "ont ouvert leur" : "a ouvert son"} invitation · ${notOpened} pas encore`,
      nudgedAgo: (days: number) =>
        days === 0 ? "Relancé aujourd'hui" : days === 1 ? "Relancé hier" : `Relancé il y a ${days} j`,
      unseatedMeta: (n: number) => (n === 1 ? "1 sans place" : `${n} sans place`),
    },
    modules: {
      title: "Modules de l'invitation",
      subtitle:
        "Choisissez les sections que vos invités voient en ouvrant leur invitation. En désactiver une la masque pour tous les invités — rien de ce qu'ils vous ont déjà envoyé n'est supprimé.",
      sectionLabel: "Sections de l'invitation",
      formsLabel: "Mes formulaires",
      formsSub:
        "Leur RSVP et les formulaires que vous publiez. Sans cette section, vos invités n'ont plus aucun moyen de répondre depuis leur invitation.",
      travelLabel: "Voyage & covoit",
      travelSub: "Covoiturage et compagnons de voyage entre invités.",
      logisticsLabel: "Infos & lieux",
      logisticsSub: "Détails du lieu et hébergements recommandés.",
      faqLabel: "FAQ",
      faqSub: "Dress code, enfants, stationnement, et le reste.",
      activated: "Activé",
      deactivated: "Désactivé",
      lastOneError:
        "Gardez au moins une section active — une invitation vide est un lien mort pour vos invités.",
      saveError: "Impossible d'enregistrer vos modules.",
      save: "Enregistrer les modules",
      saving: "Enregistrement…",
      saved: "Enregistré",
      previewNote:
        "Vos invités voient les sections activées, dans cet ordre. La première activée est l'onglet sur lequel leur invitation s'ouvre.",
    },
    pageContent: {
      title: "Contenu de la page invité",
      subtitle:
        "Ce que vous écrivez pour vos invités : votre mot, le week-end, comment venir, la tenue et vos questions. Enregistrer le montre tout de suite à vos invités.",
      writingIn: "Vous écrivez en",
      fromSettingsTitle: "Déjà connu, rien à saisir",
      fromSettingsLead: "Vos invités voient ces infos depuis l'endroit où elles vivent déjà. Changez-les là, elles changent partout.",
      fromWedding: "réglages du mariage",
      fromStays: "Hébergements",
      fromRsvp: "formulaire RSVP",
      names: "Vos prénoms",
      date: "Date",
      venue: "Lieu",
      address: "Adresse",
      deadline: "Répondre avant le",
      stays: "Où dormir",
      notSet: "Pas encore renseigné",
      noDeadline: "Pas de date limite",
      staysCount: (n: number) => (n === 1 ? "1 lieu" : `${n} lieux`),
      edit: "Modifier",
      welcomeTitle: "Le mot",
      welcomeLead: "Pourquoi ce mariage, qui vous êtes. Laissez une ligne vide entre deux paragraphes. Signé de vos prénoms.",
      welcomeLabel: "Votre mot à vos invités",
      welcomePlaceholder: "Il y a huit ans, on s'est rencontrés autour d'une table trop petite pour tout le monde…",
      laterNote: "S'affiche dans la page du mariage, la prochaine étape.",
      weekendTitle: "Le week-end",
      weekendLead: "Chaque moment se place la veille, le jour J ou le lendemain : la date suit celle de votre mariage.",
      dayLabel: "Jour",
      dayBefore: (n: number) => (n === 1 ? "La veille" : `${n} jours avant`),
      dayOf: "Le jour J",
      dayAfter: (n: number) => (n === 1 ? "Le lendemain" : `${n} jours après`),
      timeLabel: "Heure",
      momentTitleLabel: "Quoi",
      momentTitlePlaceholder: "La cérémonie",
      placeLabel: "Où",
      placePlaceholder: "Sous les oliviers",
      noteLabel: "Détail",
      notePlaceholder: "Chaussures plates conseillées",
      addMoment: "+ Ajouter un moment",
      removeMoment: "Supprimer ce moment",
      noMoments: "Pas encore de moment. Vos invités voient le lieu et les hébergements.",
      momentTitleMissing: "Chaque moment a besoin d'un titre.",
      travelTitle: "Venir",
      travelLead: "Une ou deux lignes par moyen de venir. Laissez vide ce qui ne vous concerne pas.",
      train: "En train",
      trainPlaceholder: "Gare d'Avignon TGV, puis 45 min en voiture.",
      plane: "En avion",
      planePlaceholder: "Marseille Provence, à 1 h 10.",
      car: "En voiture",
      carPlaceholder: "Parking sur place, gratuit.",
      shuttle: "La navette",
      shuttleHint: "Visible seulement par les invités qui ont dit oui.",
      shuttlePlaceholder: "Départ de la gare d'Avignon TGV à 15 h, retour vers les hôtels dès 1 h.",
      dressTitle: "La tenue",
      dressLead: "Ce que vous mettez, et vos couleurs.",
      dressCode: "Dress code",
      dressCodePlaceholder: "Chic champêtre",
      dressText: "En quelques mots",
      dressTextPlaceholder: "Lin, couleurs douces, chaussures qui aiment l'herbe.",
      dressNote: "Une dernière ligne",
      dressNotePlaceholder: "Le blanc, on le laisse à la mariée.",
      palette: "Palette",
      paletteHint: (max: number) => `Jusqu'à ${max} couleurs. S'affiche dans la page du mariage, la prochaine étape.`,
      colourName: "Nom de la couleur",
      colourValue: "Couleur",
      addColour: "+ Ajouter une couleur",
      removeColour: "Retirer cette couleur",
      faqTitle: "Questions",
      faqLead: "Les questions qu'on vous pose le plus, dans l'ordre où vos invités doivent les lire.",
      question: "Question",
      answer: "Réponse",
      addQuestion: "+ Ajouter une question",
      removeQuestion: "Supprimer cette question",
      moveUp: "Monter",
      suggestions: "Suggestions tirées de vos réglages",
      suggestChildren: "Les enfants sont-ils invités ?",
      suggestChildrenQuestion: { fr: "Les enfants sont-ils invités ?", en: "Are children invited?" },
      suggestContact: "Qui contacter ?",
      suggestContactQuestion: { fr: "Qui contacter ?", en: "Who do I contact?" },
      suggestedFrom: "Prérempli depuis vos réglages. Vous pouvez reformuler.",
      faqIncomplete: "Chaque question a besoin d'une question et d'une réponse.",
      noQuestions: "Pas encore de question.",
      save: "Enregistrer",
      saving: "Enregistrement…",
      saved: "Enregistré · vos invités le voient",
      saveError: "Impossible d'enregistrer. Réessayez.",
      loadError: "Impossible de charger votre page invité.",
    },
    guestList: "Liste des invités",
    reminderNoEmail: {
      before: "",
      strong: (n: number) => String(n),
      after:
        " invités n'ont pas encore répondu. Ajoutez une adresse pour les relancer, ou copiez leur lien d'invitation depuis leur fiche.",
    },
    sendNudge: "Envoyer une relance",
    opening: "Ouverture…",
    reminderSummary: (n: number) =>
      n === 1
        ? "Ouverture de votre messagerie avec 1 destinataire."
        : `Ouverture de votre messagerie avec ${n} destinataires.`,
    reminderFail: "Impossible d'envoyer les relances.",
    emailSubject: (couple: string) => `Petite relance — RSVP pour ${couple}`,
    emailBody: {
      hello: "Bonjour,",
      lead:
        "Un petit mot — nous serions ravis de savoir si vous pouvez vous joindre à nous",
      singleLink: (url: string) => `\nVoici votre lien d'invitation : ${url}\n`,
      multipleLinks: (url: string) =>
        `\nPour retrouver votre invitation, ouvrez ${url} et tapez votre prénom.\n`,
      thanks: "Merci !",
    },
    theCouple: "le couple",

    addTitle: "Ajouter un invité",
    addSubtitle: "Il/elle sera ajouté à votre liste",
    fields: {
      firstName: "Prénom",
      lastName: "Nom",
      email: "E-mail (pour son invitation)",
      phone: "Téléphone",
      group: "Groupes (facultatif)",
      role: "Rôle dans le mariage (facultatif)",
      notes: "Notes (privées)",
    },
    placeholders: {
      firstName: "Priya",
      lastName: "Shah",
      email: "priya@exemple.com",
      phone: "+33 6 12 34 56 78",
      group: "Amis d'école",
      role: "Témoin, officiant·e…",
      notes: "Plus-un confirmé au téléphone, allergique aux fruits de mer…",
    },
    suggestedRoles: [
      "Témoin de la mariée",
      "Témoin du marié",
      "Demoiselle d'honneur",
      "Garçon d'honneur",
      "Officiant·e",
      "Porteur d'alliances",
      "Demoiselle des fleurs",
      "Témoin",
    ],
    submitAdd: "Ajouter",
    errAdd: "Ajout impossible. Réessayez.",
  },

  vendors: {
    title: "Prestataires",
    kicker: "12 prestataires",
    sub: "2 réservés · Union en action sur 3 · 1 attend votre décision",
    addVendor: "Ajouter un prestataire",
    filters: {
      all: "Tous",
      booked: "Réservés",
      comparing: "En cours",
      todo: "À faire",
    },
    unionQuiet: {
      before: "Union avance discrètement sur",
      strong: "3 d'entre eux",
      after: " en ce moment. Vous n'entendrez parler d'elle que pour une décision.",
    },
    setNewSearch: "Lancer une nouvelle recherche →",

    isNegotiating: (category: string) => `${category} · Union est en négociation`,
    openedOnYourBehalf: "Union a ouvert la discussion pour vous · lundi 9h12",
    composerPlaceholder: "Demandez à Union de contre-proposer ou d'ajuster…",
    agreedLabel: "Accord",
    agreedBody: {
      before: "Union a tenu votre budget et trouvé",
      strong: "540 $ d'économies",
      after: ". Validez pour figer l'accord et débloquer l'acompte.",
    },
    approveDeposit: "Valider & envoyer l'acompte",

    searchNewTitle: "Nouvelle recherche",
    searchNewSubtitle: "Photographe",
    searchDemoNotice:
      "Données d'exemple — c'est un aperçu de la façon dont vous briefez Union pour une nouvelle recherche. Ce n'est pas encore relié à votre compte.",
    findPhotographer: "Trouvons votre photographe.",
    searchNote: {
      lead: "Je gère la recherche, la prise de contact et la comparaison.",
      strong:
        "Je ne réserve, ne paie et n'engage jamais rien sans votre accord",
      trail: " — vous validez chaque sélection et chaque devis.",
    },
    styleYouLove: "Le style que vous aimez",
    budget: "Budget",
    budgetRange: "3 700 € – 4 700 €",
    flexible: "flexible",
    unionWillBeat: "Union essaiera de descendre sous le haut de la fourchette.",
    mustHaves: "Indispensables",
    anythingElse: "Autre chose ?",
    anythingElseDefault:
      "Chaleureux et candide — préfère les moments spontanés à la pose. Bonus s'il connaît le Domaine des Fleurs Sauvages.",
    startSearch: "Lancer la recherche",
    searchMyself: "Je préfère chercher moi-même",
    styles: [
      "Documentaire",
      "Heure dorée",
      "Éditorial",
      "Argentique / film",
      "Lumineux & aérien",
      "Sombre & feutré",
    ],
    stylesDefault: ["Documentaire", "Heure dorée"],
    musts: [
      "Couverture toute la journée",
      "Deuxième photographe",
      "Séance d'engagement",
      "Tirages fine art",
    ],
    mustsDefault: ["Couverture toute la journée", "Deuxième photographe"],

    searchActiveTitle: "Recherche photographe",
    searchActiveStarted: "Commencée il y a 2 jours",
    unionIsOnIt: "Union s'en occupe",
    reachedOut: "contactés",
    replied: "réponses",
    finalists: "finalistes",
    oneQuickCall: "Une décision rapide",
    searchAsk: {
      before: "Mes deux préférés sont autour de",
      priceOver: "5 000 €",
      middle:
        " — juste au-dessus de votre fourchette, mais chacun inclut un·e deuxième photographe ",
      italic: "et",
      end: " un album. Je pousse le budget, ou je reste ferme à 4 700 € ?",
    },
    stretchBudget: "Pousser à 5 000 €",
    holdBudget: "Rester à 4 700 €",
    activity: "Activité",
    browseMyself: "Parcourir tous les photographes moi-même →",

    addTitle: "Ajouter un prestataire",
    addSubtitle: "Nouveau chez Union",
    addHeadline: "Ajoutez un prestataire que nous ne connaissons pas encore.",
    addNote: {
      before: "Dès que vous l'ajoutez, il rejoint",
      strong: "l'annuaire Union",
      after:
        ". Je peux entamer la conversation pour vous — et les prochains couples pourront le trouver aussi.",
    },
    vendorName: "Nom du prestataire",
    vendorNameDefault: "Fernwood Film Co.",
    category: "Catégorie",
    categories: ["Photographie", "Vidéo", "Fleurs", "Musique", "Autre"],
    whereBased: "Où sont-ils basés",
    whereBasedDefault: "Vallée de l'Hudson, NY",
    howToReach: "Comment les contacter",
    reachWebsiteDefault: "fernwoodfilm.co",
    reachContactPlaceholder: "E-mail ou téléphone (facultatif)",
    whyYouLove: "Pourquoi vous les adorez",
    whyYouLoveDefault:
      "Ils ont photographié le mariage de ma sœur en argentique — magiques avec la lumière naturelle. Pas sûr qu'ils soient sur d'autres plateformes.",
    addToDirectory:
      "Ajouter à l'annuaire Union pour que d'autres couples puissent les découvrir.",
    addAndReach: "Ajouter & laisser Union les contacter",
    previewOnly: "Aperçu seulement — rien n'a été enregistré sur votre compte.",
  },

  // Onglet Union : confier quelque chose à Union (docs/product/organiser-ia.md)
  union: {
    kicker: "Confiez quelque chose à Union",
    title: "Que peut faire Union à votre place ?",
    composerLabel: "Demandez n'importe quoi à Union",
    composerPlaceholder: "Demandez n'importe quoi à Union, ou décrivez votre besoin…",
    send: "Envoyer à Union",
    composerSample:
      "Exemple : Union ne lit pas encore les demandes libres. Lancez l'une des demandes ci-dessous.",
    startSection: "Lancer une demande",
    photographerTitle: "Trouver un·e photographe",
    photographerSub: "Union présélectionne, contacte et négocie pour vous",
    openSection: "Vos demandes",
    requestProgress: (reached: number, finalists: number) =>
      `${reached} contacté·es · ${finalists} finalistes`,
    latitudeSection: "Ce qu'Union fait seule",
    latitudeShort: {
      ask: "Union vous demande avant de réserver ou de payer",
      suggest: "Union propose la suite et attend votre feu vert",
      auto: "Union gère seule les décisions courantes",
    },
    forThisRequest: "pour cette demande",
    latitudeDefault: (level: string) => `Votre réglage par défaut : ${level}`,
    yourDefault: "votre réglage par défaut",
    changeDefault: "Changer le réglage par défaut",
    latitudeGroup: "Ce qu'Union fait seule, pour cette demande",
    requestLatitude: (level: string, overridden: boolean) =>
      overridden
        ? `Pour cette demande : ${level} (pas votre réglage par défaut)`
        : `Pour cette demande : ${level} (votre réglage par défaut)`,
  },

  plan: {
    title: "Et ensuite",
    kicker: "J-68",
    unionOrder:
      "Classés par urgence — le moins de marge d'abord. Passez-m'en n'importe lequel.",
    thisWeek: "Cette semaine",
    bookSoon: "À réserver bientôt · suggéré par Union",
    later: "Plus tard — je vous rappellerai",
    ownerYou: "Vous",
    ownerUnion: "Union",

    budgetTitle: "Budget",
    budgetSubtitle: "Chiffres d'exemple",
    committedOf: (total: string) => `Engagé sur ${total}`,
    underCeiling: {
      strong: (amount: string) => `${amount} de moins`,
      trail: " que votre plafond — vous avez de la marge.",
    },
    unionSavings: {
      before: "Union a trouvé",
      strong: "1 180 $ d'économies",
      after: " ce mois-ci grâce à la négociation.",
    },
    byLine: "Lignes du budget",
    lineNoVendor: "Sans prestataire",
    lineAmounts: (committed: string, planned: string) => `${committed} sur ${planned}`,
    lineQuote: (amount: string) => `Devis ${amount}`,
    lineStatus: { todo: "À faire", in_motion: "En cours", booked: "Réservé" },
    overCeiling: (amount: string) => `${amount} au-dessus de votre plafond.`,

    weekendTitle: "Le week-end",
    weekendSubtitle: "19 – 21 sept. · déroulé",
    days: {
      fri: { code: "VEN", label: "Bienvenue" },
      sat: { code: "SAM", label: "Le jour J" },
      sun: { code: "DIM", label: "Brunch" },
    },
    weekendNote:
      "Union envoie à chaque prestataire uniquement sa partie — heure d'arrivée, lieu, contact — une semaine avant.",

    teamTitle: "Planifier à plusieurs",
    teamSubtitle: (n: number) => `Votre équipe · ${n}`,
    inviteHelper: "Invitez quelqu'un à vous aider",
    inviteBody: "Il/elle voit tout et peut agir avec vous.",
    invitePlaceholder: "Adresse e-mail…",
    inviteSending: "Envoi de l'invitation…",
    inviteInvalid: "Saisissez une adresse e-mail valide.",
    inviteDuplicate: "Déjà invité·e.",
    inviteSelf: "C'est votre propre adresse — vous faites déjà partie de l'équipe.",
    inviteSent: (email: string) => `Invitation envoyée à ${email}.`,
    inviteSavedNotSent:
      "Enregistré, mais l'e-mail n'a pas pu partir. La personne rejoindra l'équipe automatiquement dès sa première connexion avec cette adresse.",
    inviteSavedRateLimited:
      "Enregistré, mais l'envoi d'e-mails est momentanément limité : celui-ci n'est pas parti. Invitez à nouveau cette personne dans quelques minutes, ou elle rejoindra l'équipe automatiquement dès sa première connexion avec cette adresse.",
    inviteError: "Impossible d'envoyer cette invitation — réessayez.",
    cancelInvite: "Annuler l'invitation",
    removeCoOrganiser: "Retirer",
    removeConfirm: (name: string) =>
      `Retirer ${name} des co-organisateurs ? Cette personne perdra immédiatement l'accès à ce mariage.`,
    removeError: "Impossible de retirer ce co-organisateur — réessayez.",
    activityEmpty: "Rien pour l'instant — ce que vous et Union faites apparaîtra ici.",
    activityGuestAdded: (name: string) => `a ajouté ${name} à la liste des invités`,
    activityRsvpAttending: "a répondu présent·e",
    activityRsvpMaybe: "a répondu peut-être",
    activityRsvpDeclined: "a répondu absent·e",
    activityCollaboratorInvited: (email: string) =>
      `a invité ${email} à organiser ensemble`,
    activityCollaboratorJoined: "a rejoint l'équipe d'organisation",
    activityAutonomyChanged: (level: string) =>
      `a réglé le niveau d'autonomie d'Union sur « ${level} »`,
    you: "vous",
    roles: {
      owner: "Propriétaire",
      coOrganiser: "Co-organisateur",
      pending: "En attente",
    },
    ownerSub: "Propriétaire · accès complet",
    activeSub: (when: string) => `A rejoint ${when} · accès complet`,
    pendingSub: (when: string) => `Invité·e ${when} · en attente de réponse`,

    // Ce qu'Union fait seule : réglé depuis Compte › Union
    autonomyLabel: "Ce qu'Union fait seule",
    autonomyAsk: "Demander d'abord",
    autonomySuggest: "Suggérer",
    autonomyAuto: "Automatique",
    autonomyDescAsk:
      "Union vous présente chaque option et attend votre accord avant de réserver, payer ou répondre en votre nom.",
    autonomyDescSuggest:
      "Union recommande la prochaine étape et attend votre feu vert avant d'agir.",
    autonomyDescAuto:
      "Union gère elle-même les démarches courantes, et ne vous sollicite que pour les décisions qui comptent.",
    autonomyError: "Impossible d'enregistrer — réessayez.",
  },

  settings: {
    title: "Réglages",
    language: "Langue",
    languageHint: "Choisissez la langue de l'application Union.",
    account: "Compte",
    signOut: "Se déconnecter",
  },

  account: {
    kicker: "Compte",
    title: "Vous",
    version: "Union pour le web · v1.0",

    weddingSection: "Votre mariage",
    weddingRowFallback: "Ajoutez votre date et votre lieu",
    switchWedding: "Changer de mariage",
    switchWeddingSub: (n: number) => `${n} mariages disponibles`,
    teamRowTitle: "Qui organise",
    // Now that this counts real collaborators it can legitimately be 1.
    teamRowSub: (n: number) =>
      n <= 1 ? "Vous organisez seul·e pour l'instant" : `${n} personnes organisent ensemble`,

    plusKicker: "Union Plus",
    plusTitle: "Votre planificateur, sans limites",
    plusBody:
      "Négociations illimitées, toutes les recherches de prestataires, et priorité quand Union les contacte en votre nom.",
    plusRenews: "Renouvellement le 1er sept. · 18 $/mois",
    managePlan: "Gérer l'abonnement",

    unionSection: "Union",
    unionTitle: "Comment Union travaille pour vous",
    unionRowSub: "Ce qu'elle fait seule, les comptes qu'elle utilise, ce qu'elle vous dit",
    unionAutonomyIntro: "Votre réglage par défaut pour tout ce que vous confiez à Union.",
    unionAccountsSection: "Les comptes qu'Union utilise",

    accountSection: "Compte",
    billing: "Paiement et facturation",
    notificationsRow: "Notifications",
    notificationsSub: "Ce dont Union vous parle, et quand",
    privacyRow: "Confidentialité et vos données",

    // Edit profile
    profileTitle: "Votre profil",
    profileSubtitle: "Les informations qui ne concernent que vous.",
    detailsSection: "Vos informations",
    nameLabel: "Votre prénom",
    editOnWedding: "Modifier",
    nameEditsOnWedding:
      "Votre prénom se modifie depuis Votre mariage — c'est celui qu'Union utilise partout où elle vous présente.",
    email: "E-mail",
    emailNote:
      "Vous vous connectez avec un code envoyé par e-mail, il n'y a donc pas de mot de passe ici — contactez le support si cette adresse doit changer.",
    phone: "Téléphone",
    phoneCountry: "Pays",
    phoneLocalPlaceholder: "6 12 34 56 78",
    phoneHint:
      "Utilisé pour les rappels, et pour qu'un prestataire puisse vous joindre rapidement si besoin.",
    saved: "Enregistré.",

    // Your wedding
    weddingTitle: "Votre mariage",
    weddingKicker: "Réglages du mariage",
    partnerNotSet: "…",
    emptyPrompt:
      "Renseignez votre date et votre lieu, et Union commence à bâtir le plan autour d'eux.",
    detailsHeading: "Les informations",
    dateLabel: "Date du mariage",
    dateEndLabel: "Dernier jour (facultatif)",
    dateEndHint: "Seulement si votre mariage dure plusieurs jours. Le carton d'invitation affiche alors, par exemple, « 11 — 13 juin 2027 ».",
    dateEndError: "Le dernier jour doit être après la date du mariage.",
    venueLabel: "Lieu",
    venueVisibilityHint: "Les invités voient le nom du lieu uniquement avec l'adresse complète.",
    addressLineLabel: "Adresse (numéro et rue)",
    addressLinePlaceholder: "123 Orchard Rd",
    addressPostalCodeLabel: "Code postal",
    addressPostalCodePlaceholder: "97031",
    addressCityLabel: "Ville",
    addressCityPlaceholder: "Hood River",
    addressAreaLabel: "Région",
    addressAreaPlaceholder: "Oregon",
    addressAreaHint: "Région, département, état, ou toute autre précision utile.",
    addressCountryLabel: "Pays",
    addressCountryPlaceholder: "États-Unis",
    addressVisibilityLabel: "Ce que les invités voient",
    addressVisibilityHidden: "Rien — lieu du mariage non communiqué pour l'instant",
    addressVisibilityArea: "Région et pays uniquement",
    addressVisibilityPartial: "Ville + code postal",
    addressVisibilityFull: "Nom du lieu + adresse complète",
    addressVisibilityHint:
      "La région et le pays sont obligatoires pour l'option Région. L'option partielle affiche Ville (code postal). L'option complète affiche le nom du lieu, la rue et Ville (code postal). La région n'apparaît jamais dans les adresses partielles ou complètes.",
    addressVisibilityAreaError:
      "Renseignez la région et le pays avant de partager cette option.",
    addressVisibilityPartialError:
      "Renseignez la ville et le code postal avant de partager cette option.",
    addressVisibilityFullError:
      "Renseignez le nom du lieu, la rue, la ville et le code postal avant de partager l'adresse complète.",
    guestTargetLabel: "Nombre d'invités · objectif",
    defaultLocaleLabel: "Langue de vos invités",
    defaultLocaleHint:
      "La langue dans laquelle vous rédigez votre invitation, vos formulaires et vos rappels. C'est un repli, pas une règle : un invité dont le navigateur est dans une autre langue la verra dans la sienne, et vous pouvez fixer la langue d'un invité en particulier depuis sa fiche.",
    styleLabel: "Style et ambiance",
    stylePlaceholder: "Jardin · tons neutres chauds · décontracté",
    manageSection: "Gérer",
    deleteWedding: "Supprimer le mariage et les données",
    deleting: "Suppression…",
    deleteConfirmTitle: "Supprimer ce mariage ?",
    deleteConfirmBody: (couple: string) =>
      `Cela supprime définitivement le mariage de ${couple} — invités, RSVP, plan de table, tout. Cette action est irréversible.`,
    deleteConfirmPrompt: "Tapez la phrase ci-dessous pour confirmer.",
    deletePhrase: (name: string) => `supprimer le mariage de ${name}`,
    deleteConfirmAction: "Supprimer définitivement",
    deleteConfirmMismatch: "La phrase ne correspond pas encore.",

    // Les comptes qu'Union utilise (exemple)
    connectedCalendar: "Calendrier",
    connectedCalendarStatus: "Apple · activé",
    connectedEmail: "E-mail pour les prestataires",
    connectedOn: "Connecté",
    connectedContacts: "Contacts",
    connectedOff: "Non connecté",

    // Notifications
    notifTitle: "Notifications",
    notifPreviewNotice:
      "Aperçu — aucun moteur de notifications n'est branché pour l'instant, donc ces réglages n'envoient rien. Les canaux ci-dessous sont là à titre indicatif.",
    notifyWhen: "Me prévenir quand",
    notifVendorReplies: "Un prestataire répond",
    notifVendorRepliesSub: "Devis, questions, confirmations",
    notifGuestRsvps: "Un invité répond au RSVP",
    notifGuestRsvpsSub: "Oui, non, et notes alimentaires",
    notifUnionActions: "Union agit",
    notifUnionActionsSub: "Quand elle réserve ou négocie pour vous",
    notifCoOrganiser: "Un co-organisateur fait quelque chose",
    notifCoOrganiserSub: "Toute personne que vous avez invitée à aider",
    rhythm: "Rythme",
    notifWeeklyDigest: "Résumé hebdomadaire",
    notifWeeklyDigestSub: "Un résumé calme, le dimanche soir",
    notifQuietHours: "Heures calmes",
    notifQuietHoursSub: "Rien entre 21h et 8h",
    channels: "Canaux",
    channelPush: "Notifications push",
    channelOn: "Activé",
    channelEmail: "E-mail",
    channelDigestOnly: "Résumé seulement",

    // Privacy
    privacyTitle: "Confidentialité et vos données",
    privacyIntro:
      "Union ne conserve que ce dont elle a besoin pour planifier votre mariage avec vous — aucun suivi publicitaire, rien n'est vendu. Voici ce qui est conservé, et où.",
    privacyWhatWeKeep: "Ce que nous conservons",
    privacyAccountTitle: "Votre compte",
    privacyAccountBody: "Nom, e-mail et téléphone — utilisés pour vous connecter et vous contacter.",
    privacyWeddingTitle: "Votre mariage",
    privacyWeddingBody:
      "Date, lieu, nombre d'invités visé et style — les informations autour desquelles Union planifie.",
    privacyGuestsTitle: "Votre liste d'invités",
    privacyGuestsBody:
      "Noms, coordonnées, RSVP et notes alimentaires — visibles uniquement par vous et les personnes que vous invitez à aider.",
    privacyDeleteTitle: "Tout supprimer",
    privacyDeleteBody:
      "Supprimer votre mariage le retire définitivement, ainsi que tout ce qu'il contient — invités, RSVP, plan de table, absolument tout.",
  },

  feedback: {
    kicker: "Aide et avis",
    title: "Dites-nous tout",
    navLabel: "Votre avis",

    hubTitle: "Aide et avis",
    hubBody: "Vos idées, les bugs, et la suite — on lit tout.",

    intro:
      "Union se construit avec celles et ceux qui planifient dessus. Dites-nous ce qui manque, ce qui vous a bloqué, ou ce qui vous simplifierait la semaine — cela arrive directement à l'équipe.",

    shareTitle: "Partager une idée ou un problème",
    shareSub: "Demandes de fonctionnalités, bugs, tout ce qui a coincé",
    roadmapTitle: "Voir ce qu'on prépare",
    roadmapSub: "La feuille de route, et ce qui est déjà en cours",
    updatesTitle: "Nouveautés",
    updatesSub: "Tout ce qu'on a livré récemment",
  },

  rsvp: {
    invalidTitle: "Invitation introuvable",
    invalidBody:
      "Ce lien est incorrect ou n'est plus valide. Demande au couple un nouveau lien.",
    joinPrompt: (couple: string) => `${couple} seraient ravis de te compter parmi eux.`,
    dateAt: (date: string, venue: string) => `${date} · ${venue}`,
    accept: "Oui, je serai là",
    decline: "Hélas, je ne pourrai pas venir",
    dietaryLabel: "Un régime alimentaire particulier ?",
    dietaryPlaceholder: "Végétarien, sans gluten, allergies…",
    messageLabel: "Un mot pour le couple (facultatif)",
    messagePlaceholder: "Hâte de fêter ça avec vous !",
    submit: "Envoyer ma réponse",
    submitting: "Envoi…",
    thanksAccept: (couple: string) =>
      `Merci ! ${couple} ont été prévenus de ta venue.`,
    thanksDecline: (couple: string) =>
      `Ta réponse a été envoyée. ${couple} regretteront ton absence.`,
    update: "Modifier ma réponse",
  },

  // Le faire-part d'accueil qu'un invité découvre en premier, sur un lien personnel ou de groupe.
  welcome: {
    titleNamed: "tu as reçu une invitation",
    titleAnon: ["Tu as reçu", "une invitation"],
    // Le texte par défaut du carton, un modèle par ligne (voir lib/fairePart.ts). Le couple peut
    // remplacer chacun depuis l'éditeur du faire-part.
    copy: {
      front_intro: "ont la joie de t'inviter à célébrer leur mariage",
      front_dates: "{{dates}}",
      front_place: "[En {{area}} ♡][À {{city}} ♡]",
      greeting: "{{guest_first_name}},",
      moments:
        "Il y a des moments que l'on a particulièrement envie de partager avec les personnes qui comptent pour nous.",
      invite:
        "Nous serions très heureux de te retrouver[ en {{area}},][ à {{city}},][ {{dates_spoken}},] pour célébrer notre mariage et partager {{duration}} de fête, de joie et de beaux souvenirs.",
      hope: "Nous espérons de tout cœur que tu pourras être des nôtres. Nous avons hâte de vivre ces beaux moments avec toi.",
      closing: "Avec toute notre affection,",
      signature: "{{couple}}",
    },
    // La durée du mariage, telle que la lit le champ {{duration}} ; null si aucune date n'est connue.
    duration: (days: number | null) => {
      const words = ["", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
      return days === null ? "des moments" : days === 1 ? "une journée" : `${words[days] || days} jours`;
    },
    hint: "Touche le sceau ou fais défiler",
    open: "Ouvrir l'enveloppe",
    flipCard: "Retourner le carton",
    flipHint: "Touche le carton pour le retourner.",
    skip: "Passer",
    respond: "Répondre à l'invitation",
    seeAgain: "Revoir l'invitation",
  },

  // Lien de groupe (/join/[code]) — le point d'entrée pour un groupe
  // WhatsApp, où l'invité retrouve sa propre invitation par son nom.
  join: {
    invalidTitle: "Lien introuvable",
    invalidBody:
      "Ce lien d'invitation est incorrect ou n'est plus valide. Demande au couple un nouveau lien.",
    heroKicker: "Invitation de Mariage",
  },

  guestJoin: {
    title: "Retrouver ton invitation",
    nameSubtitle: "Indique ton prénom tel que le couple l'écrirait.",
    firstNameLabel: "Prénom",
    lastNameTitle: "Et ton nom ?",
    lastNameSubtitle: (firstName: string) =>
      `Plusieurs invités s'appellent ${firstName}. Ton nom nous indique quelle invitation est la tienne.`,
    lastNameLabel: "Nom",
    continueButton: "Continuer",
    searching: "Recherche…",
    securityNote: "Union n'affiche jamais la liste des invités.",
    emailTitle: "Confirme que c'est toi",
    emailSubtitle:
      "Indique ton e-mail, nous t'envoyons un code. Tu n'en auras plus besoin sur cet appareil.",
    emailLabel: "E-mail",
    emailPlaceholder: "prenom@email.com",
    sendCodeButton: "M'envoyer un code",
    sending: "Envoi…",
    codeTitle: "Consulte tes e-mails",
    codeSent: (email: string) => `Nous t'avons envoyé un code à ${email}.`,
    codeLabel: "Code",
    codePlaceholder: "12345678",
    verifyButton: "Ouvrir mon invitation",
    verifying: "Vérification…",
    resendButton: "Renvoyer le code",
    changeEmail: "Utiliser un autre e-mail",
    someoneElse: "Quelqu'un d'autre",
    notFoundTitle: "Nous n'avons pas retrouvé ton invitation",
    notFoundBody: (couple: string) =>
      `Vérifie l'orthographe, ou essaie le prénom que ${couple} utiliseraient pour toi. Si cela ne fonctionne toujours pas, contacte-les.`,
    ambiguousTitle: "Le couple doit nous aider",
    ambiguousBody: (couple: string) =>
      `Plusieurs invités portent exactement ce nom. Contacte ${couple} pour qu'ils t'envoient ton lien personnel.`,
    alreadySecuredTitle: "Cette invitation est déjà utilisée",
    alreadySecuredBody: (couple: string) =>
      `Elle a été ouverte avec un autre e-mail. Si ce n'était pas toi, contacte ${couple} : ils peuvent la réinitialiser.`,
    emailMismatch: (couple: string) =>
      `${couple} ont un autre e-mail pour toi. Utilise celui-là, ou contacte-les.`,
    invalidEmail: "Cette adresse e-mail ne semble pas valide.",
    rateLimited: "Trop de tentatives. Patiente quelques minutes avant de réessayer.",
    tryAgainButton: "Réessayer",
    invalidCode: "Ce code n'a pas fonctionné, ou il a expiré.",
    sendCodeError: "Impossible d'envoyer le code. Merci de réessayer.",
    genericError: "Une erreur est survenue. Merci de réessayer.",
    redirecting: "Direction ton invitation…",
  },

  // Demandé quand un invité répond, si le couple n'a pas son e-mail.
  replyEmail: {
    label: "Ton e-mail",
    hintRequired: (couple: string) =>
      `Pour que ${couple} puissent t'envoyer les infos pratiques.`,
    hintOptional: (couple: string) =>
      `Facultatif. Permet à ${couple} de t'envoyer les infos pratiques.`,
    placeholder: "prenom@email.com",
    required: "Indique ton e-mail pour que le couple puisse te joindre.",
    invalid: "Cette adresse e-mail ne semble pas valide.",
    suggestion: (email: string) => `Tu voulais dire ${email} ?`,
    saveError: "Impossible d'enregistrer ton e-mail. Merci de réessayer.",
  },

  // L'e-mail d'un invité sur sa fiche, côté organisateur.
  pickers: {
    groupSearch: "Cherchez un groupe ou tapez pour le créer…",
    groupAddAnother: "Ajouter un autre groupe…",
    groupRemove: (name: string) => `Retirer ${name}`,
    groupCreate: (name: string) => `+ Créer « ${name} »`,
    groupAddError: "Impossible d'ajouter le groupe.",
    groupRemoveError: "Impossible de retirer le groupe.",
    groupCreateError: "Impossible de créer le groupe.",
    typeName: "Tapez un nom…",
    noMatch: "Aucun résultat.",
    typeOrAdd: "Tapez un nom, ou ajoutez quelqu'un de nouveau.",
    typeOnly: "Tapez un nom.",
    add: "Ajouter",
    createNew: (verb: string, name: string) => `+ ${verb} « ${name} » comme nouvel invité`,
    firstName: "Prénom",
    lastName: "Nom",
    emailOptional: "E-mail (facultatif)",
    phoneOptional: "Téléphone (facultatif)",
    ageOptional: "Âge (facultatif)",
    groups: "Groupes",
    roleOptional: "Rôle (facultatif : demoiselle d'honneur, porteur des alliances…)",
    notesOptional: "Notes (facultatif)",
    remove: "Retirer",
  },
  guestEmailStatus: {
    confirmed: "Confirmé",
    organiserUnconfirmed: "Non confirmé · ajouté par vous",
    guestUnconfirmed: "Non confirmé · donné par l'invité",
    none: "Pas encore d'e-mail",
    secured: "L'invitation de cet invité est sécurisée : depuis le lien de groupe, elle ne s'ouvre qu'après un code envoyé par e-mail.",
    resetButton: "Réinitialiser l'accès",
    resetConfirm: (name: string) =>
      `Réinitialiser l'accès de ${name} ? La personne qui a sécurisé cette invitation via le lien de groupe la perd, et un e-mail donné par l'invité est retiré. Un e-mail que vous avez saisi est conservé.`,
    resetDone:
      "Accès réinitialisé. La prochaine personne qui confirme un e-mail depuis le lien de groupe sécurise cette invitation.",
    resetLimit:
      "Son lien personnel ne change pas : quiconque l'a déjà peut toujours ouvrir l'invitation.",
    resetError: "Impossible de réinitialiser l'accès.",
  },

  guestNames: {
    duplicateFirstName: (name: string) =>
      `Vous avez déjà un invité qui s'appelle ${name}. Donnez un nom de famille aux deux pour que chacun retrouve sa propre invitation depuis le lien de groupe.`,
  },

  // Outil organisateur "Lien de groupe" — la page /guests/group-link.
  groupLink: {
    title: "Lien de groupe",
    subtitle: "Partagez un seul lien avec tout un groupe",
    copyButton: "Copier le lien",
    copied: "Copié !",
    whatsappButton: "Partager sur WhatsApp",
    whatsappMessage: (couple: string, link: string) =>
      `Bonjour à tous ! 👋\n\n${couple} seraient ravis que vous confirmiez votre présence :\n${link}`,
    howItWorksTitle: "Comment ça marche",
    howItWorksBody:
      "Partagez ce lien dans un groupe WhatsApp, un e-mail groupé ou un chat familial. Les invités découvrent l'invitation, puis retrouvent la leur en tapant leur prénom, et leur nom seulement si plusieurs invités partagent ce prénom. Union n'affiche jamais la liste des invités, et seuls les invités déjà sur votre liste peuvent entrer.",
    authModeTitle: "Vérification des invités",
    secureModeLabel: "Nom + code par e-mail — recommandé",
    secureModeHint:
      "Après leur nom, les invités confirment leur e-mail avec un code à usage unique. Si vous avez saisi un e-mail pour eux, ce doit être celui-là. Sinon, le premier e-mail confirmé sécurise l'invitation, et vous le verrez sur la fiche de l'invité. La fois suivante, cet appareil entre directement.",
    lightModeLabel: "Nom seulement",
    lightModeHint:
      "Les invités entrent directement après avoir tapé leur nom, sans code. Le plus simple pour eux, mais toute personne ayant le lien et connaissant le nom d'un invité peut ouvrir et modifier son invitation. Les invités sans e-mail en donnent un quand ils répondent.",
    personalLinksNote:
      "Le lien personnel d'un invité (Copier le lien ou SMS sur sa fiche) ouvre toujours directement son invitation, dans les deux modes. Utilisez-le pour les invités que le lien de groupe mettrait en difficulté.",
  },

  offline: {
    title: "Vous êtes hors ligne",
    body: "Union se reconnectera dès que vous serez de retour en ligne.",
  },
  configNotice: {
    title: "Union n'est pas encore configuré",
    body:
      "Renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, puis rechargez.",
  },

  sample: {
    notice:
      "Données d'exemple — un aperçu de cette fonctionnalité. Ce n'est pas encore relié à votre compte.",

    vendors: {
      wildflowerBarn: {
        name: "Domaine des Fleurs Sauvages",
        category: "Lieu",
        blurb: "Acompte payé, il est à vous",
        statusLabel: "Réservé",
      },
      emberOak: {
        name: "Ember & Oak",
        category: "Traiteur",
        blurb: "Union relance pour la signature",
        statusLabel: "Contrat envoyé",
      },
      wildStem: {
        name: "The Wild Stem",
        category: "Fleurs",
        blurb: "540 $ sous le budget",
        statusLabel: "À valider",
      },
      larkLens: {
        name: "Lark & Lens",
        category: "Photographie",
        blurb: "Union en a sélectionné 2",
        statusLabel: "Comparaison",
      },
      astoria: {
        name: "Astoria Quartet",
        category: "Musique",
        blurb: "Cérémonie + cocktail",
        statusLabel: "Réservé",
      },
      mille: {
        name: "Mille-Feuille",
        category: "Gâteau",
        blurb: "Pas encore commencé",
        statusLabel: "À faire",
      },
    },

    negotiation: {
      unionWho: "Union · pour vous",
      rosaWho: "Rosa · The Wild Stem",
      turn1:
        "Bonjour Rosa — Maya & Daniel adorent votre style champêtre. Leur budget fleurs est de 3 200 $. Votre devis est arrivé à 3 840 $. Y a-t-il une marge pour se rapprocher ?",
      turn2:
        "On peut faire 3 500 $ en remplaçant les pivoines importées par des roses de jardin locales — tout aussi luxuriantes à cette saison.",
      turn3:
        "Des roses locales, parfait. On se met d'accord sur 3 300 $ et on vous met en avant sur la page prestataires publique du couple. Marché conclu ?",
      turn4:
        "Marché conclu — 3 300 $. Je vous envoie le contrat mis à jour. 🌿",
    },

    handling: [
      {
        title: "Relance du contrat signé d'Ember & Oak",
        sub: "Traiteur · relance envoyée ce matin",
        tag: "En cours",
      },
      {
        title: "Comparaison de 2 photographes",
        sub: "Tous les deux sous le budget · devis attendus jeudi",
        tag: "En cours",
      },
      {
        title: "Confirmation de l'Astoria Quartet",
        sub: "Heure d'arrivée & répertoire de la cérémonie",
        tag: "En cours",
      },
    ],

    budgetLines: {
      venue: "Lieu",
      catering: "Traiteur",
      florals: "Fleurs",
      photography: "Photographie",
      music: "Musique",
      attire: "Tenues",
      cake: "Gâteau",
      rings: "Alliances",
    },

    thisWeek: [
      {
        title: "Valider le devis du fleuriste",
        sub: "540 $ sous le budget. Fige le créneau et libère l'acompte.",
        cta: "Voir & valider",
      },
      {
        title: "Relancer 20 invités pour leur RSVP",
        sub: "Le traiteur veut le décompte final dans 3 semaines.",
        cta: "Laisser Union relancer",
      },
    ],

    bookSoon: [
      {
        title: "Commander les faire-parts",
        sub: "6 semaines d'impression + envoi",
      },
      {
        title: "Réserver un essai coiffure & maquillage",
        sub: "Les meilleurs créneaux se remplissent 8 semaines à l'avance",
      },
      {
        title: "Réserver la location — arche & chaises",
        sub: "Stock limité en pleine saison",
      },
    ],

    later: [
      "Finaliser la dégustation du menu",
      "Confirmer le transport des invités",
      "Écrire le déroulé du jour J pour les prestataires",
    ],

    schedule: [
      {
        time: "13:00",
        title: "Arrivée & installation des prestataires",
        sub: "The Wild Stem · Ember & Oak",
        loc: "La grange — entrée de service",
      },
      {
        time: "14:30",
        title: "Fin de la coiffure & du maquillage",
        sub: "Suite de la mariée",
        loc: "Suite de la mariée, maison principale",
      },
      {
        time: "16:00",
        title: "Cérémonie",
        sub: "L'Astoria Quartet joue",
        loc: "La pelouse",
      },
      {
        time: "16:30",
        title: "Cocktail",
        sub: "Amuse-bouches présentés",
        loc: "Le verger",
      },
      {
        time: "18:00",
        title: "Réception & dîner",
        sub: "Ember & Oak au service",
        loc: "La grange",
      },
      {
        time: "23:00",
        title: "Départ aux cierges magiques",
        sub: "Navette n°1 vers l'auberge",
        loc: "Allée d'entrée",
      },
    ],

    search: {
      title: "Recherche photographe",
      started: "Commencée il y a 2 jours",
      timeline: [
        {
          text: "Sélection de 6 candidats correspondant à votre style",
          sub: "Filtre documentaire + heure dorée · lundi",
          done: true,
        },
        {
          text: "Prise de contact avec votre date & budget",
          sub: "Message personnalisé à chacun · lundi",
          done: true,
        },
        {
          text: "Lark & Lens a répondu — disponible !",
          sub: "Envoi d'échantillons d'un mariage à la grange · mardi",
          done: true,
        },
        {
          text: "Comparaison de 2 finalistes pour vous",
          sub: "En attente de votre décision budgétaire ci-dessus",
          done: false,
        },
      ],
    },
  },

  // Éditeur du faire-part (organisateur) : le texte du carton d'invitation
  fairePartEditor: {
    title: "Carton d'invitation",
    subtitle: "Le texte du carton que tes invités ouvrent en premier, dans chaque langue. Ce que tu ne modifies pas garde le texte par défaut.",
    front: "Recto du carton",
    back: "Verso du carton",
    slots: {
      front_intro: "Sous vos prénoms",
      front_dates: "Dates",
      front_place: "Lieu",
      greeting: "Salutation",
      moments: "Introduction",
      invite: "Invitation",
      hope: "Espoir",
      closing: "Formule de fin",
      signature: "Signature",
    },
    languageLabel: "Langue que tu écris",
    translateTo: (language: string) => `Traduire en ${language}`,
    translating: "Traduction…",
    translateNothing: (language: string) => `Rien à traduire : chaque ligne que tu as modifiée a déjà ton propre texte en ${language}.`,
    translateNoSource: (language: string) => `Modifie d'abord une ligne en ${language} : celles qui gardent le texte par défaut existent déjà dans les deux langues.`,
    translateDone: (count: number, language: string) =>
      `${count} ligne${count === 1 ? "" : "s"} remplie${count === 1 ? "" : "s"} en ${language}. Elles sont marquées « Auto » : relis-les, puis enregistre.`,
    auto: "Auto",
    reset: "Revenir au texte par défaut",
    defaultWording: "Texte par défaut",
    unknownField: (names: string) => `Pas un champ : ${names}`,
    fieldsTitle: "Champs",
    fieldsHint: "Clique sur un champ pour l'insérer dans la ligne en cours. Chaque invité voit ses propres valeurs.",
    fieldsSyntax:
      "{{city|area}} prend le premier qui a une valeur. [ en {{area}}] est une partie facultative : elle disparaît si un champ à l'intérieur est vide. Une ligne dont un champ est vide, hors crochets, disparaît en entier.",
    fields: {
      guest_first_name: "Le prénom de l'invité (liens personnels seulement)",
      partner_one: "Premier prénom",
      partner_two: "Second prénom",
      couple: "Les deux prénoms",
      dates: "Dates, en court",
      dates_spoken: "Dates, dans une phrase",
      duration: "La durée",
      venue: "Nom du lieu",
      area: "Région",
      city: "Ville",
      country: "Pays",
    },
    previewTitle: "Aperçu",
    previewFront: "Recto",
    previewBack: "Verso",
    previewAs: "Aperçu pour",
    previewPersonal: "Un invité avec un lien personnel",
    previewGroup: "Un invité sur le lien de groupe",
    previewName: "Prénom de l'invité",
    previewNote: "Avec les vrais prénoms, la date et le lieu de ton mariage, dans la limite de ce que ton niveau de visibilité de l'adresse laisse voir aux invités.",
    save: "Enregistrer",
    saving: "Enregistrement…",
    saved: "Enregistré",
    savedTranslated: (count: number) =>
      `Enregistré. ${count} ligne${count === 1 ? "" : "s"} traduite${count === 1 ? "" : "s"} automatiquement dans l'autre langue et marquée${count === 1 ? "" : "s"} « Auto » : les invités les voient telles quelles, relis-les dès que possible.`,
    savedTranslationFailed: (reason: string) =>
      `Enregistré, mais la traduction automatique n'a pas fonctionné (${reason}). Dans l'autre langue, les invités verront le texte par défaut tant que tu ne l'écris pas ou ne le traduis pas.`,
    saveError: "Enregistrement impossible.",
    translationSkipped: (count: number) =>
      `${count} traduction${count === 1 ? " n'a pas été utilisée" : "s n'ont pas été utilisées"} car elle modifiait un {{champ}} ou un crochet : ${count === 1 ? "cette ligne garde" : "ces lignes gardent"} le texte par défaut dans l'autre langue.`,
    tooLong: (side: "front" | "back") =>
      `Le ${side === "front" ? "recto" : "verso"} du carton est trop long : le texte est déjà aussi petit que possible. Raccourcis une ligne, sinon une partie dépassera du carton.`,
    translateError: "Traduction du carton impossible.",
    signedOut: "Tu es déconnecté·e.",
  },

  smsTemplate: {
    title: "Modèle SMS",
    subtitle:
      "Rédigez votre SMS d'invitation une seule fois — Union personnalise chaque envoi avec le prénom de l'invité et son lien d'accès.",
    apiKeyLabel: "Votre compte Brevo",
    apiKeyField: "Clé API Brevo",
    apiKeyPlaceholder: "xkeysib-…",
    apiKeyShow: "Afficher",
    apiKeyHide: "Masquer",
    apiKeyHint: "L'envoi des SMS utilise votre propre compte Brevo, pas celui d'Union — récupérez votre clé API transactionnelle depuis",
    apiKeyLinkText: "Brevo → Paramètres → Clés API",
    apiKeyCreditsHint:
      "À noter : Brevo exige aussi l'achat d'un pack de crédits SMS avant que l'envoi fonctionne — les crédits email seuls ne suffisent pas.",
    senderLabel: "Expéditeur",
    senderField: "Nom ou numéro d'expéditeur",
    senderPlaceholder: "ex. Maya, ou +33612345678",
    senderHint:
      "Jusqu'à 11 lettres/chiffres pour un nom, ou un numéro au format international. Vos invités voient ce nom comme expéditeur du SMS.",
    templateLabel: "Message",
    templateHint:
      "Utilisez les jetons ci-dessous pour insérer des champs dynamiques. Le reste est envoyé tel quel.",
    placeholderTitle: (key: string) => `Insérer ${key}`,
    previewLabel: "Aperçu en direct",
    previewHint:
      "Rendu du message pour un invité fictif — mis à jour en temps réel.",
    previewEmpty: "Écrivez un message ci-dessus pour voir l'aperçu.",
    charCount: (n: number) => `${n} caractère${n === 1 ? "" : "s"}`,
    segmentCount: (n: number, enc: string) => `${n} SMS · ${enc}`,
    save: "Enregistrer le modèle",
    saved: "Enregistré",
  },
  guestHub: {
    demo: "Mode démo — tes réponses sont simulées.",
    greeting: (name: string) => `Bonjour ${name},`,
    inviteLine: "t'invitent à célébrer leur mariage",
    countdown: (days: number) => (days === 1 ? "Demain" : `Dans ${days} jours`),
    respond: "Répondre à l'invitation",
    coming: "Tu seras des nôtres",
    notComing: "Tu ne pourras pas venir",
    maybe: "Tu ne sais pas encore",
    editReply: "Modifier ma réponse",
    discover: "Découvrir",
    menu: "Menu",
    sections: "Rubriques",
    nav: { forms: "Réponses", travel: "Voyage", logistics: "Infos", faq: "FAQ" },
    formsTitle: "Vos réponses",
    formsIntro: (name: string) =>
      `${name}, les mariés te poseront quelques questions au fil des préparatifs.`,
    statusPending: "À compléter",
    statusDone: "Complété",
    statusSoon: "Bientôt",
    statusClosed: "Fermé",
    reply: "Répondre",
    edit: "Modifier",
    confirm: "Confirmer",
    finalCheck: "Dernier point",
    questions: (n: number) => `${n} question${n > 1 ? "s" : ""}`,
    answeredFor: (n: number, total: number) => `Réponses pour ${n} sur ${total}`,
    footer: "À très vite",
  },

  guestFlow: {
    ok: "OK",
    start: "Commencer",
    send: "Envoyer",
    pressEnter: "appuie sur Entrée ↵",
    shiftEnter: "Maj ⇧ + Entrée ↵ pour aller à la ligne",
    required: "Merci de répondre à cette question.",
    error: "Une erreur est survenue. Merci de réessayer.",
    close: "Fermer",
    previous: "Question précédente",
    next: "Question suivante",
    typeHere: "Tape ta réponse ici…",
    chooseMany: "Plusieurs choix possibles",
    optional: "Facultatif",
    forYou: "Pour toi",
    forPerson: (name: string) => `Pour ${name}`,
    duration: (minutes: number) => `Prend ${minutes} min`,
    back: "Retour à l'invitation",
    progress: (step: number, total: number) => `Question ${step} sur ${total}`,
  },

  rsvpFlow: {
    attend: (name: string) => `${name}, seras-tu des nôtres ?`,
    companion: (name: string) => `${name} nous rejoindra ?`,
    addSomeone: "Quelqu'un d'autre t'accompagne ?",
    addPartner: "Mon ou ma partenaire",
    addChild: "Un enfant",
    addNobody: "Non, c'est tout",
    partnerName: "Comment s'appelle ton ou ta partenaire ?",
    childName: "Comment s'appelle l'enfant ?",
    firstName: "Prénom",
    lastName: "Nom (facultatif)",
    firstNameRequired: "Le prénom est requis.",
    lookalike: "Ce nom ressemble à quelqu'un déjà sur la liste :",
    addedBy: (name: string) => `ajouté par ${name}`,
    addAnyway: "Non, ajouter quand même",
    cancel: "Annuler",
    thanksComing: (name: string) => `À très vite, ${name} !`,
    thanksNotComing: (name: string) => `Merci, ${name}`,
    comingBody: (couple: string) => `${couple} ont bien reçu ta réponse. Hâte de fêter ça avec toi.`,
    notComingBody: (couple: string) => `${couple} ont bien reçu ta réponse. Tu leur manqueras.`,
    thanksMaybe: (name: string) => `Merci, ${name}`,
    maybeBody: (couple: string) => `${couple} ont bien reçu ta réponse. Modifie-la ici dès que tu sais.`,
    firmAnswerNeeded: "Les mariés ont maintenant besoin d'une réponse ferme. Choisis-en une.",
  },

  formFlow: {
    thanks: "Merci !",
    thanksBody: "Tes réponses ont bien été transmises aux mariés.",
  },

  travelFlow: {
    open: "Proposer un trajet",
    intro: "Partage ton trajet",
    introBody: "Les invités qui font la même route pourront te contacter et voyager avec toi.",
    from: "D'où pars-tu ?",
    fromPlaceholder: "Ex. Lyon, Paris Gare de Lyon…",
    method: "Comment voyages-tu ?",
    driving: "Avec ma voiture",
    rental: "En voiture de location",
    lookingForRide: "Je cherche une place",
    seats: "Combien de places as-tu de libre ?",
    notes: "Quelque chose à ajouter ?",
    notesPlaceholder: "Ex. Départ vendredi après-midi, je peux m'arrêter en route.",
    publish: "Publier",
    thanks: "Ton trajet est publié",
    thanksBody: "Les invités qui font la même route peuvent maintenant te demander tes coordonnées.",
  },

  formDefaults: {
    rsvp: {
      primary: {
        title: "RSVP de Présence",
        subtitle: "Confirme ta venue et celle de tes proches.",
        labelAttending: "Présent",
        labelMaybe: "Peut-être",
        labelDeclined: "Absent",
      },
      reconfirmation: {
        title: "Tu viens toujours ?",
        subtitle:
          "Un point rapide avant le grand jour — confirme ou ajuste ta réponse.",
      },
    },
  },
};
