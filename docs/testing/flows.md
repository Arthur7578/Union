# Inventaire des parcours et de leurs tests

Un écran par ligne, chaque écran de `apps/web/app` y est (la CI le vérifie : `.github/test-discipline/check.mjs`, règle 4). Une ligne dit ce qui protège l'écran contre une régression, ou qu'il n'est pas protégé.

- **Navigateur** : test Playwright de `apps/web/e2e/` (📱 = joué à taille téléphone : fichiers `guest-*`, `join-*`, `invitation-*` ; les `couple-*` tournent en téléphone et en desktop ; voir `apps/web/playwright.config.ts`).
- **Unitaire** : test vitest de l'écran ou de ses composants.
- **État** : ✅ parcours principal couvert de bout en bout · 🟡 partiel (composant ou un seul cas) · ❌ non couvert.
- **Priorité** : P1 = un invité ou un couple bloqué, ou une donnée montrée à la mauvaise personne, si ça casse. P2 = gênant. P3 = rare ou secondaire.

La production est aussi vérifiée, en lecture seule, par `apps/web/e2e-prod/` (workflow **Production checks**) : accès déconnecté, liens invités, chaque page organisateur connectée, configuration du captcha.

Quand tu ajoutes un écran, ajoute sa ligne dans la même PR. Quand tu ajoutes un test, mets la ligne à jour. Un ❌ en P1 mérite une issue.

## Invités (téléphone d'abord)

| Écran | Parcours | Navigateur | Unitaire | État | Priorité |
|---|---|---|---|---|---|
| `/guest/[token]` | Arrivée (faire-part puis hub, retour, lien invalide), RSVP (oui, non, peut-être, foyer, modification), hub (sections selon les modules, formulaires publiés, infos pratiques), formulaires, contenu de la page, carte RSVP | `apps/web/e2e/guest-arrival.spec.ts`, `apps/web/e2e/guest-rsvp.spec.ts`, `apps/web/e2e/guest-hub.spec.ts`, `apps/web/e2e/guest-forms.spec.ts`, `apps/web/e2e/guest-page-content.spec.ts`, `apps/web/e2e/guest-rsvp-card.spec.ts`, `apps/web/e2e/guest-faire-part.spec.ts` (texte du carton choisi par le couple), `apps/web/e2e/guest-faire-part-layout.spec.ts` (carton lisible sur petit écran), `apps/web/e2e/guest-demo.spec.ts` (lien démo, sans base) 📱 | `apps/web/app/guest/[token]/GuestPortal.test.tsx`, `apps/web/app/guest/[token]/RsvpFlow.test.tsx`, `apps/web/app/guest/[token]/CustomFormFlow.test.tsx`, `apps/web/components/guest/GuestWelcome.test.tsx`, `apps/web/components/guest/WelcomeGate.test.tsx` | ✅ | P1 |
| `/join/[code]` | Lien de groupe : faire-part animé ouvert au doigt, prénom, lien sécurisé (jusqu'à l'étape e-mail), nom inconnu, code inconnu, retour par le lien personnel | `apps/web/e2e/join-link.spec.ts`, `apps/web/e2e/guest-arrival.spec.ts`, `apps/web/e2e/guest-envelope.spec.ts` 📱 | `apps/web/app/join/[code]/JoinExperience.test.tsx` | ✅ | P1 |
| `/rsvp/[token]` | Ancien lien RSVP | — | `apps/web/app/rsvp/[token]/page.test.tsx` | 🟡 | P2 |
| `/offline` | Page hors ligne | `apps/web/e2e/public-pages.spec.ts` | — | ✅ | P3 |

## Couple (organisateur)

| Écran | Parcours | Navigateur | Unitaire | État | Priorité |
|---|---|---|---|---|---|
| `/` | Accueil, redirection selon la session | — | — | ❌ | P2 |
| `/sign-in` | Connexion par code e-mail (bon code, mauvais code), formulaire (bouton inactif sans e-mail) | `apps/web/e2e/sign-in.spec.ts`, `apps/web/e2e/public-pages.spec.ts` | — | ✅ | P1 |
| `/onboarding` | Création du mariage | `apps/web/e2e/couple-journey.spec.ts` 📱 + desktop | — | ✅ | P1 |
| `/choose-wedding` | Choix du mariage (après connexion ; deux mariages : choix demandé, gardé pour l'onglet, ignoré s'il appartient à un autre compte, invités du mariage choisi affichés, changement de mariage, oublié à la déconnexion, redemandé dans un nouvel onglet) | `apps/web/e2e/sign-in.spec.ts`, `apps/web/e2e/wedding-choice.spec.ts` | — | ✅ | P2 |
| `/invitation` | Un compte invité à co-organiser un mariage arrive sur ce mariage | — | — | ❌ | P2 |
| `/accept-invite` | Un collaborateur accepte l'invitation | — | `apps/web/app/api/invite-collaborator/route.test.ts` | 🟡 | P2 |
| `/today` | Planning › Aujourd'hui : tableau de bord du jour, onglets et sections ; « À valider » : points invités réels (relance sans envoyeur : rien n'est noté sans confirmation, et l'e-mail à plusieurs invités donne le lien de groupe ; une longue liste part en plusieurs e-mails assez courts pour toute messagerie ; invités sans e-mail vers la liste filtrée ; doublons, invités sans place et indécis, dans cet ordre, chacun vers sa page ; rien à faire quand tous ont répondu), le reste en exemple ; le fil d'activité unique de l'app (Union, équipe, invités ; le plus récent d'abord, état vide, libellé d'autonomie) | `apps/web/e2e/couple-today.spec.ts`, `apps/web/e2e/couple-navigation.spec.ts` (onglets, sections et section courante), `apps/web/e2e/couple-activity.spec.ts` (fil) 📱 + desktop, `apps/web/e2e/qa-q5-team-activity-autonomy.spec.ts` | `apps/web/lib/guestAttention.test.ts`, `apps/web/app/(app)/guests/useGuests.test.tsx`, `apps/web/lib/reminders.test.ts`, `apps/web/lib/nudgeMail.test.ts`, `apps/web/lib/activity.test.ts` | 🟡 | P2 |
| `/guests` | Invités › Liste (ouvre l'onglet) : segments, filtres par réponse, par groupe et sans e-mail gardés dans l'URL, recherche, « a ouvert l'invitation » et le décompte des ouvertures sous En attente, groupe donné depuis la fiche puis filtré, aucune page Invités plus large qu'un téléphone de 320px (`couple-narrow-guests.spec.ts`), statut au singulier, effectif, lien groupes & rôles, bannière doublons (affichée ou non), « relancé aujourd'hui », mariage sans invité, retour après ajout d'un invité | `apps/web/e2e/couple-guests.spec.ts` 📱 + desktop, `apps/web/e2e/couple-narrow-guests.spec.ts`, `apps/web/e2e/organiser-access.spec.ts`, `apps/web/e2e/couple-journey.spec.ts` 📱 + desktop, `apps/web/e2e/wedding-choice.spec.ts`, `apps/web/e2e/couple-navigation.spec.ts` (onglet Vous) | `apps/web/lib/guestListFilter.test.ts`, `apps/web/lib/guestsCopy.test.ts`, `apps/web/app/(app)/guests/useGuests.test.tsx` | ✅ | P1 |
| `/guests/list` | Ancienne adresse de la liste : redirige vers `/guests` avec ses filtres | `apps/web/e2e/couple-guests.spec.ts` 📱 + desktop | — | ✅ | P3 |
| `/guests/invitation` | Invités › Invitation : ce que voient les invités (carton, contenu, sections, formulaires, +1 & enfants) et l'envoi (lien de groupe, SMS) | `apps/web/e2e/couple-guests.spec.ts` 📱 + desktop | — | ✅ | P2 |
| `/guests/hosting` | Invités › Accueil : plan de table & cérémonie (nombre d'invités sans place), hébergements, traiteur & export | `apps/web/e2e/couple-guests.spec.ts` 📱 + desktop | — | ✅ | P2 |
| `/guests/import` | Importer des invités : liste collée (Notes, WhatsApp, tableur) ou fichier CSV avec ou sans en-tête (FR/EN), aperçu, lignes sans nom ignorées, « déjà dans votre liste ? » décoché, ajout puis ce qui reste dans la zone, invité refusé laissé dans la zone, doublon collé ajouté une fois, CSV de l'Excel français (Windows-1252), pays des numéros sans indicatif demandé (France par défaut sur un téléphone français) et numéros enregistrés au format international | `apps/web/e2e/couple-import.spec.ts` 📱 + desktop | `apps/web/lib/guestImport.test.ts`, `apps/web/lib/textFile.test.ts` | ✅ | P1 |
| `/guests/new` | Ajouter un invité, avec son partenaire, un parent déjà dans la liste et un nouvel enfant, prénom ambigu signalé, lien vers l'import, page en français, téléphone en France par défaut sur un téléphone français | `apps/web/e2e/couple-add-guest.spec.ts` 📱 + desktop, `apps/web/e2e/organiser-access.spec.ts`, `apps/web/e2e/couple-journey.spec.ts` 📱 + desktop | `apps/web/lib/guestRecord.test.ts` | ✅ | P1 |
| `/guests/[id]` | Fiche invité : lien personnel, réponse enregistrée et effacée, réponses au RSVP et formulaires non répondus, ancienne note de régime, coordonnées enregistrées (table, langue, rôle, notes), âge, partenaire lié puis délié, enfant créé depuis la fiche, groupe créé, suppression, SMS impossible sans téléphone, titre de la fiche, fiche entière en français (langues nommées en français), e-mail d'invitation dans la langue de l'invité, SMS prévisualisé, modifié, envoyé ou refusé, formulaire répondu pour soi et pour son enfant | `apps/web/e2e/couple-guest-record.spec.ts` 📱 + desktop, `apps/web/e2e/couple-journey.spec.ts` (le lien) | `apps/web/app/(app)/guests/[id]/useGuestRecord.test.tsx`, `apps/web/lib/guestRecord.test.ts` | ✅ | P1 |
| `/guests/duplicates` | Doublons : deux homonymes proposés puis fusionnés, gardés séparés puis suggestion restaurée, rien à revoir sans homonyme | `apps/web/e2e/couple-duplicates.spec.ts` 📱 + desktop | — | ✅ | P3 |
| `/guests/groups` | Foyers et groupes | `apps/web/e2e/groups.spec.ts` (faux Supabase : l'interface et ce qu'elle écrit, pas les règles d'accès ni les contraintes) | — | ✅ | P1 |
| `/guests/group-link` | Lien de groupe : adresse du mariage, copie, partage WhatsApp, bascule nom + code e-mail / nom seul enregistrée | `apps/web/e2e/couple-group-link.spec.ts` 📱 + desktop | — | ✅ | P1 |
| `/guests/faire-part` | Texte du carton d'invitation : réécrire une ligne par langue, champs dynamiques et parties facultatives, aperçu recto et verso (lien personnel, lien de groupe), traduction générée, enregistrement | `apps/web/e2e/couple-faire-part-editor.spec.ts` 📱 + desktop (faux Supabase : aperçu, champs, parties facultatives, visibilité du lieu, traduction à l'enregistrement et bouton, plusieurs jours, texte plus long que le défaut réduit pour tenir, avertissement quand rien ne tient), `apps/web/e2e/couple-faire-part.spec.ts` 📱 + desktop (enregistrement en base, dernier jour des réglages jusqu'au carton de l'invité), `apps/web/e2e/guest-faire-part.spec.ts` (ce que l'invité lit : lien personnel, lien de groupe, langues, niveaux de visibilité, plusieurs jours, le texte le plus long à 360 px) 📱, `apps/web/e2e/guest-faire-part-layout.spec.ts` (le texte reste dans le carton et lisible à 320, 360 et 390 px, EN et FR, avec une taille de police minimale ; lien démo, sans base) 📱 | `apps/web/app/(app)/guests/faire-part/page.test.tsx`, `apps/web/lib/fairePart.test.ts`, `apps/web/lib/fairePartTranslation.test.ts`, `apps/web/components/guest/GuestWelcome.test.tsx` | ✅ | P2 |
| `/guests/modules` | Modules invités activés | `apps/web/e2e/organiser-access.spec.ts` | — | 🟡 | P2 |
| `/guests/forms` | Liste des formulaires | — | — | ❌ | P2 |
| `/guests/forms/[id]` | Constructeur de formulaire | `apps/web/e2e/guest-forms.spec.ts` | — | 🟡 | P1 |
| `/guests/rsvp-form` | Formulaire RSVP | — | — | ❌ | P1 |
| `/guests/page-content` | Contenu de la page invité | `apps/web/e2e/guest-page-content.spec.ts` | — | 🟡 | P2 |
| `/guests/permissions` | Ce que l’invité peut voir ou modifier | — | `apps/web/app/(app)/guests/permissions/page.test.tsx` | 🟡 | P1 |
| `/guests/seating` | Plan de table | `apps/web/e2e/seating.spec.ts` (faux Supabase : l'interface et ce qu'elle écrit, pas les règles d'accès ni les contraintes) | — | ✅ | P2 |
| `/guests/sms-template` | Modèle de SMS | — | — | ❌ | P3 |
| `/guests/stays` | Hébergements | — | — | ❌ | P2 |
| `/guests/catering` | Traiteur & export : effectif (viennent, peut-être, enfants, âges manquants), régimes des invités qui viennent ou hésitent, liste en CSV (séparateur selon la langue, en-têtes français), régime d'un indécis marqué, erreur de chargement dite | `apps/web/e2e/couple-catering.spec.ts` 📱 + desktop | `apps/web/lib/guestExport.test.ts` | ✅ | P2 |
| `/plan` | Planning › À venir | `apps/web/e2e/couple-navigation.spec.ts` (sections, section courante et largeur à 320 px seulement) 📱 + desktop | — | 🟡 | P2 |
| `/plan/budget` | Budget › Par poste (exemple) : une seule liste de lignes, totaux calculés en tête ; montants prévu et engagé, prestataire ou « Sans prestataire », statut ; une ligne avec prestataire ouvre sa fiche | `apps/web/e2e/couple-budget.spec.ts` 📱 + desktop, `apps/web/e2e/couple-navigation.spec.ts` (onglet, sections et section courante) 📱 + desktop | `apps/web/lib/budget.test.ts` | ✅ | P2 |
| `/plan/team` | Équipe, sous l'onglet Vous : les personnes seulement (ni réglage d'autonomie ni fil d'activité, parti sur Aujourd'hui) | `apps/web/e2e/couple-navigation.spec.ts` (affichage) 📱 + desktop, `apps/web/e2e/couple-activity.spec.ts` (sans fil) 📱 + desktop | — | 🟡 | P2 |
| `/plan/weekend` | Planning › Le week-end | `apps/web/e2e/couple-navigation.spec.ts` (sections et section courante seulement) 📱 + desktop | — | 🟡 | P2 |
| `/vendors` | Budget › Prestataires | `apps/web/e2e/couple-navigation.spec.ts` (sections et section courante seulement) 📱 + desktop | — | 🟡 | P2 |
| `/vendors/new` | Ajouter un prestataire | — | — | ❌ | P3 |
| `/vendors/[id]` | Fiche prestataire | — | — | ❌ | P3 |
| `/union` | Onglet Union : confier une demande (zone de saisie en exemple, types de demande, demandes en cours en exemple, latitude pour cette demande à côté du réglage par défaut) | `apps/web/e2e/couple-union.spec.ts` 📱 + desktop, `apps/web/e2e/couple-navigation.spec.ts` (onglet) 📱 + desktop | `apps/web/lib/latitude.test.ts` | ✅ | P2 |
| `/union/photographer` | Union › Trouver un·e photographe (brief en exemple, latitude pour cette demande) ; `/vendors/search` y redirige | `apps/web/e2e/couple-union.spec.ts` 📱 + desktop | `apps/web/lib/latitude.test.ts` | 🟡 | P3 |
| `/union/photographer/active` | Recherche en cours (exemple), avec la latitude choisie ; `/vendors/search/active` y redirige | `apps/web/e2e/couple-union.spec.ts` 📱 + desktop | — | 🟡 | P3 |
| `/account` | Onglet Vous : accès depuis chaque onglet, langue de l'app (gardée après rechargement), déconnexion sur desktop | `apps/web/e2e/couple-navigation.spec.ts` 📱 + desktop, `apps/web/e2e/qa-q4-language-survives-reload.spec.ts`, `apps/web/e2e/qa-q3-desktop-sign-out.spec.ts` | — | ✅ | P3 |
| `/account/profile` | Profil | — | — | ❌ | P3 |
| `/account/wedding` | Réglages du mariage : dernier jour d'un mariage de plusieurs jours (enregistré, refusé avant la date, même jour = un seul jour) ; le reste n'est pas couvert | `apps/web/e2e/couple-faire-part-editor.spec.ts` (faux Supabase), `apps/web/e2e/couple-faire-part.spec.ts` (vraie base), dernier jour seulement 📱 + desktop | — | 🟡 | P2 |
| `/account/union` | Comment Union travaille pour vous : réglage d'autonomie enregistré, lien vers les notifications, anciennes adresses `/account/settings*` redirigées (paramètres gardés), échec d'enregistrement affiché ; qui peut enregistrer l'autonomie (propriétaire, co-organisateur actif, pas un inconnu) côté base | `apps/web/e2e/couple-navigation.spec.ts` 📱 + desktop, `apps/web/e2e/qa-q2-union-autonomy-save-error.spec.ts`, `apps/web/e2e/qa-q1-co-organiser-saves-autonomy.spec.ts` (vraie base, co-organisateur), `supabase/tests/database/wedding_autonomy_access.test.sql` | — | ✅ | P2 |
| `/account/union/notifications` | Notifications (exemple) : accès depuis Vous › Union, avis d'aperçu, interrupteurs locaux qui n'écrivent rien, retour | `apps/web/e2e/couple-navigation.spec.ts` 📱 + desktop | — | ✅ | P3 |
| `/account/privacy` | Confidentialité | — | — | ❌ | P3 |
| `/account/feedback` | Retour utilisateur | — | `apps/web/app/(app)/account/feedback/page.test.tsx` | 🟡 | P3 |

## Hors écran

| Surface | Ce qui est protégé | Tests |
|---|---|---|
| Accès signé-out (`anon`) | Aucune table lisible, chaque RPC invité sondée avec une clé inconnue ou nulle | `supabase/tests/database/anon_function_grants.test.sql`, `apps/web/e2e/keepalive.spec.ts` |
| Keepalive | La tâche planifiée écrit avec la clé publique | `apps/web/e2e/keepalive.spec.ts` |
