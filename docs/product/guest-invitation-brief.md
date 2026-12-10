# Brief : le faire-part et la réponse des invités, à reconstruire

Statut : brief du propriétaire, 2026-12-08, complété le 2026-12-10 (décisions 14 à 21, plans 4 et 5, sections 11, 12, 14, 16). À donner tel quel à une nouvelle session, qui part de zéro côté écrans.
Rien n'est implémenté. Les écrans des sessions précédentes (canvas du 06/12 et du 08/12) **ne sont pas une référence de finition** : le propriétaire les juge médiocres. Ne pas les copier. Les décisions produit prises pendant ces sessions, elles, tiennent (section 3).

Étiquettes de fiabilité : **[Certain]** vérifié dans le code ou une source primaire ; **[Likely]** source secondaire ou déduction solide ; **[Guessing]** hypothèse à vérifier ; **[Avis]** jugement de design.

---

## 1. Le besoin, dans les mots du propriétaire

- Une page de **faire-part et de réponse (RSVP)** pour les invités, sur **téléphone d'abord**.
- Il n'arrive pas à se forger de conviction sur sa forme : il cherche **un bon flow, un bon script**, une structure qui **s'enchaîne bien**, et **le bon équilibre avec l'intégration Union**.
- **Union peut changer** : si le bon parcours demande d'ajuster le fonctionnement d'Union (serveur, réglages du couple, données), c'est permis.
- Niveau attendu : **très, très qualitatif**. Animations **façon Apple**. **Très esthétique, très léché.**
- **Travail sur les textures, sentir la matière** : l'invité doit avoir l'impression de **recevoir un faire-part physique par courrier**, alors qu'il le reçoit sur son téléphone.
- Après la réponse : **un espace invité** (décidé le 08/12).
- **Film pré-rendu** : OK pour expérimenter (08/12).
- **Inclinaison du téléphone et son** : « why not » (08/12).
- **Pas de liste « qui vient »** : aucun invité ne voit la liste des autres invités (08/12).

## 2. Ce qu'on demande à cette session

Monter **une nouvelle version, de zéro**, de l'expérience invité : du lien reçu jusqu'à l'espace invité. Livrables attendus, dans cet ordre :

1. **Direction artistique** validée par le propriétaire avant tout code de production : planches de matières (papier, enveloppe, sceau, timbre, dorure), typographie, palette, références de mouvement.
2. **Test de faisabilité du film pré-rendu** sur un vrai iPhone (section 8), avec poids et fluidité mesurés.
3. **Prototype jouable sur téléphone** des plans 1 à 5 (section 5), vérifié en vrai sur iPhone Safari et Android Chrome. Montrer une capture vidéo ou un lien au propriétaire.
4. Seulement ensuite : **implémentation dans `apps/web`**, migrations et tests selon `CLAUDE.md`.

Demander au propriétaire à chaque fin d'étape. Ne pas enchaîner 1 → 4 d'un coup.

## 3. Décisions déjà prises (ne pas rouvrir)

Toutes du propriétaire. La source détaillée est `docs/product/guest-journey.md` sur la branche `claude/affectionate-ptolemy-07fu6c` (non fusionnée) ; l'essentiel est recopié ici.

1. **Quatre parties, un rôle chacune** :
   - **Le carton** (le faire-part dans son enveloppe) **annonce** : « qui m'invite, à quoi, quand, à peu près où ? ». Se termine par **Répondre** (action principale) et une action secondaire pour voir la suite.
   - **La page avant réponse** **aide à décider** : « est-ce que je peux venir, à quoi je dis oui ? ». Courte : 2 à 3 écrans.
   - **La réponse** (RSVP) **collecte** : « de quoi ont-ils besoin de moi ? ».
   - **Après la réponse, l'espace invité** **prépare** : « comment j'y vais, où je dors, que je porte, quand c'est quoi ? ».
2. **Dire chaque chose une fois.** Le carton annonce ; la page ne ré-annonce pas (pas de hero qui répète noms, date, « vous invitent »). Pas de pied de page qui répète noms et date.
3. **Le carton est un objet imprimé** : noms, prénom de l'invité, date(s), région ou ville (selon `address_visibility`), mots du couple. Jamais de logistique, de statut ni de formulaire. Texte = celui du couple (`faire_part_copy`), sinon celui d'Union.
4. **Le carton se montre une fois** : première visite seulement (`welcome_seen_at`), rejouable depuis le menu (« Revoir le faire-part »). Le lien de groupe (`/join/[code]`) le montre à chaque fois.
5. **Répondre est le but de la première visite.** La réponse reste accessible (barre ou carton) tant qu'il n'a pas répondu.
6. **Ce qui est réservé est retenu par le serveur, pas caché par l'écran.** Un invité qui n'a pas répondu ne doit trouver aucune info réservée dans le code de la page ni la réponse réseau. Même mécanisme que la navette aujourd'hui (`get_guest_page` ne la renvoie qu'à un foyer qui a dit oui).
7. **Un foyer « vient » dès qu'une de ses personnes a dit oui ou peut-être.** Peut-être se lit comme un oui, navette comprise (06/12). Aujourd'hui le serveur ne compte que le oui, pour la navette : à changer avec le reste.
8. **Après un non : un merci.** Le mot du couple, sa réponse, « Changer d'avis » tant que les réponses sont ouvertes. Pas de logistique.
9. **Un seul en-tête**, du carton à l'espace invité : langue, monogramme du couple, menu (avec « Revoir le faire-part »). Pas de barre propre au faire-part.
10. **Avant la réponse, la page garde le monde du carton** : la suite de papeterie posée sur la table, sur le papier du carton.
11. **Une fois la réponse envoyée, le carton réponse se retourne**, comme le carton d'invitation au début : le merci au dos, et l'accès à l'espace. **Pas de deuxième enveloppe.** Un objet, un geste, utilisé deux fois.
12. **Tutoiement** dans les écrans invité tant que #88 (tu/vous par invité) n'est pas fait. « Réponse souhaitée » plutôt que « Répondez s'il vous plaît ». Réponses écrites à la 3e personne (« Arthur et Margot viennent »).
13. **Espace invité** après la réponse (08/12). **Pas de liste des autres invités** (08/12).
14. **Le faire-part est un quasi-premier contact** (10/12). Il y a eu un save the date informel, mais l'invitation doit rester un moment très enthousiasmant. L'émotion passe avant la logistique, sans jamais bloquer l'accès à la réponse.
15. **La réponse ne demande que la réponse** (10/12). Le carton réponse collecte qui vient dans le foyer, plus un mot facultatif au couple, rien d'autre. Aujourd'hui ce mot passe par la question libre « Autre chose que vous aimeriez nous signaler ? » des questions par défaut du formulaire de réponse (`defaultPrimaryRsvpQuestions`, `apps/web/lib/rsvpQuestions.ts`). Régime, navette, questions du couple : **pas supprimés, demandés dans un second temps**, dans l'espace invité, parfois plusieurs semaines après, à la date choisie par le couple (décision 20). L'invité doit pouvoir savourer le moment avant qu'on lui demande autre chose. Remplace la « feuille plein écran » du plan 4 telle qu'écrite le 08/12.
16. **Deux temps forts : l'ouverture et l'après-oui** (10/12). Le milieu (plan 3, réponse) est fluide, pas spectaculaire. L'après-oui est une célébration qui ne demande rien. [Avis : règle « pic-fin », non mesurée chez Union]
17. **L'ajout au calendrier vient après la réponse**, pas avant (10/12). Il est déjà « Viennent » dans le tableau ci-dessous ; il est proposé au moment de la célébration, puis dans l'espace invité.
18. **Pas de « partager ma joie »** ni aucun partage qui révèle d'autres invités (10/12). Prolonge la décision 13.
19. **La relance passe surtout par WhatsApp** (10/12), canal principal d'envoi du faire-part (avec email et SMS). En plus : une **relance en un clic par email** pour les invités dont on a l'adresse. Pratique pour le couple, même si elle convertit probablement moins bien qu'un message WhatsApp [Guessing]. Voir section 12.
20. **Les questions du couple s'ouvrent à la date choisie par le couple** (10/12) : les dates d'ouverture et de fermeture des formulaires existantes (`forms.opens_at`, `forms.closes_at`) servent à ça.
21. **Le « peut-être » a une date butoir, la même que celle de la réponse** (10/12), pour faire simple. Avant cette date, Union pousse les organisateurs à relancer ceux qui n'ont pas confirmé.

### Où va chaque information

« Tous » = tout invité qui a le lien. « Viennent » = au moins une personne du foyer a dit oui ou peut-être. « Le couple peut changer » = un réglage par partie dans Invités › Expérience invité (« Visible par : tous / ceux qui viennent »).

| Information | Carton | Par défaut | Le couple peut changer |
| --- | --- | --- | --- |
| Noms du couple, prénom de l'invité | oui | Tous | non |
| Date(s) | oui | Tous | non |
| Région / ville / pays | oui, selon `address_visibility` | Tous | via `address_visibility` |
| Le mot du couple | texte court au dos | Tous | non |
| L'essentiel : une ligne par jour, sans heure ni lieu | non | Tous | non |
| Date limite de réponse | non | Tous | non |
| Qui l'invitation couvre (accompagnant, enfants) | non | Tous | non |
| FAQ | non | Tous | oui |
| Nom du lieu, adresse exacte, liens carte | non | **Viennent** | oui |
| Programme détaillé (heures, lieux), ajout au calendrier | non | **Viennent** | oui |
| Comment venir (train, avion, voiture) | non | **Viennent** | oui |
| Navette | non | Viennent | non |
| Où dormir | non | **Viennent** | oui |
| Tenue | non | **Viennent** | oui |
| Covoiturage | non | Viennent | non (caché tant qu'il montre des trajets d'exemple, #109) |
| Les autres formulaires du couple | non | Viennent | non |
| Moments réservés à certains groupes | non | ce groupe, s'il vient | oui (pas construit, #104) |

`address_visibility` garde son sens (ce que tout porteur du lien peut savoir du lieu) ; l'adresse exacte devient un second niveau pour ceux qui viennent.

### États de réponse à distinguer (#178)

La page ne mélange jamais « tu as répondu » et « les réponses ne sont pas ouvertes ».

| | Pas répondu | Répondu |
| --- | --- | --- |
| Ouvertes | Invitation à répondre, date limite | Sa réponse, la modifier |
| Pas encore ouvertes | « Les réponses ouvrent le … » | Sa réponse (rare : réponse antérieure) |
| Fermées | « Les réponses ont fermé le … », contacter le couple | Sa réponse, en lecture seule, en disant que c'est fermé |
| Non publiées | Pas de carton réponse | Sa réponse, en lecture seule |

## 4. Diagnostic : pourquoi ça bloque

- **La page fait deux métiers dans le même défilement** : la cérémonie (le courrier) et l'outil (Union). Les sessions précédentes ont empilé les deux. Partout où l'expérience marche, la cérémonie est **courte et se termine par un geste**, puis l'outil prend le relais. [Likely]
- **Trop de temps forts.** Le prototype du 06/12 avait enveloppe, retournement, photo qui s'étire bord à bord, compte à rebours en 150 px, dates en cascade, cartes qui se redressent, sceau final. Quand tout bouge, rien n'est un moment. Apple met **un geste fort par scène**. [Avis]
- **Pourquoi les écrans précédents faisaient « médiocre »** [Avis] :
  - Enveloppe, sceau et timbre **dessinés en CSS** (dégradés, `clip-path`) : ça se lit comme une illustration, pas comme un objet. La matière ne vient que de **vrais papiers photographiés ou rendus en 3D**, avec une vraie lumière.
  - Animations **minutées** (courbes, `setTimeout`) au lieu de **ressorts pilotés par le doigt**.
  - **Jamais vus sur un vrai téléphone** avant d'être livrés.
  - Typographie et espacements posés vite : pas de grille, pas de rythme vertical, échelle de tailles non tenue.

## 5. Le script recommandé : six plans

Un film plutôt qu'une page. Chaque plan a **un seul travail** et se termine par **un seul geste**. **La matière décroît** à mesure qu'on avance : papier pur au début, Union pur à la fin. Le passage de l'un à l'autre est le carton réponse qui se retourne puis devient le pass.

| Plan | Travail | À l'écran | Geste qui le termine | Matière |
| --- | --- | --- | --- | --- |
| **0 · Le facteur passe** | Faire de l'aperçu du lien un courrier | Dans WhatsApp, iMessage ou SMS : l'image d'aperçu montre l'enveloppe à son prénom, timbre, cachet ; le titre parle comme une lettre (« Camille & Louis t'ont écrit ») | Toucher le lien | Image |
| **1 · L'enveloppe sur la table** | L'émotion, l'objet | Plein écran, rien d'autre. Prénom calligraphié, timbre, cachet daté, sceau aux initiales. La lumière bouge avec l'inclinaison. « Passer » discret. | Briser le sceau (toucher, ou glisser) | Maximale |
| **2 · Le carton** | Annoncer | Le carton sort, se pose de face, prend l'écran. Noms en dorure, date(s), région, mot du couple. | **Répondre** (principal) ou continuer | Maximale |
| **3 · La suite posée** | Aider à décider | 2 à 3 écrans : le mot du couple, l'essentiel jour par jour, qui l'invitation couvre, la date limite. Des cartes de papier calmes, **sans animation propre**. Une ligne annonce ce que la réponse ouvrira. | Défiler jusqu'au carton réponse | Forte |
| **4 · Le carton réponse** | Collecter la réponse, rien d'autre | Trois choix sur le carton (Avec joie / Peut-être / Je ne pourrai pas). Si le foyer compte plusieurs personnes : qui vient, une réponse par personne. Le mot au couple, facultatif, comme aujourd'hui. **Pas de régime, navette ni questions du couple ici** (décision 15). Envoi, puis le carton **se retourne** : la célébration au dos (mot du couple, « Ajouter au calendrier »). Après un non : retournement sur un merci. | « Découvrir ton espace » (ou rien après un non) | Forte |
| **5 · L'espace invité** | Préparer | Le carton réponse rétrécit et devient **le pass** en tête de l'espace. Puis Union, utile : lieu exact, programme, navette, hôtels, tenue, FAQ. Les questions du couple (régime, navette, formulaires) arrivent **plus tard**, en carte « À compléter » (section 11). | Aucun à finir | Accent seulement |

Notes :
- Plans 1 et 2 : **4 secondes maximum** de cérémonie, toujours sautables, jamais rejoués sans le demander (règle 4). [Avis]
- Le plan 3 peut être sauté par « Répondre » au plan 2, qui amène directement au carton réponse.
- Le monde visuel ne doit **jamais cacher la réponse** : leçon de Paperless Post (section 6).

## 6. Benchmark : ce qu'on a appris

### Produits (sources écrites)

| Produit | Ce qu'il fait | Ce qu'on prend | Limite | Fiabilité |
| --- | --- | --- | --- | --- |
| Paperless Post | Enveloppe animée depuis 2008, doublure, timbre, fond | Les accessoires du courrier comme choix du couple | Étude InVision : l'animation cachait la réponse et les détails, passait mal sur mobile (55 % des ouvertures) | [Likely], source ancienne |
| Greenvelope | Enveloppe au nom de l'invité, doublure, timbre, sceau de cire ; réponse dans l'invitation, sans compte | Prénom sur l'enveloppe ; répondre sans quitter l'objet | Sources marketing | [Likely] |
| Apple Invites | Réponse sans compte, aussi par le web. L'hôte **retient des détails (adresse) jusqu'à confirmation**. Plans et météo ajoutés d'office | Confirme la règle 6 ; carte + météo dans l'espace | Esthétique photo et verre, pas papier | [Certain] (communiqué Apple) |
| Partiful | Page sociale : liste des venants, réactions, un lien partout | (Liste des venants **écartée** par le propriétaire) | Ton fête | [Likely] |
| Zola, Joy | Réponse par recherche de son nom, par foyer, repas par personne | Réponse par foyer ; questions seulement après « je viens » | Union a mieux : lien personnel | [Likely] |
| Riley & Grey | Site assorti à une papeterie imprimée | Un seul monde graphique du carton à l'espace | Pas d'info sur le mouvement | [Guessing] |
| Modèles Framer (Bordeaux, Invitation Reveal) | Rabat en 3D, carton qui se déplie ; un modèle pilote **un vrai film par le défilement** | La piste du film pré-rendu | Vitrines, pas de réponse reliée à une liste | [Likely] |

### Mobbin (iOS, 26 écrans vus le 08/12)

Preuve que ces patterns existent dans les apps d'événements, pas qu'ils performent mieux.

- **Trois choix de réponse collés à l'invitation** : [Apple Invites](https://mobbin.com/screens/5a5a0fdb-b99a-4352-bd57-80680ca6862d), [Google Calendar](https://mobbin.com/screens/cf44569a-9d69-403a-b292-f60e8b6e8299), [BFF](https://mobbin.com/screens/a270e80e-2c68-4165-b5a8-f03042cab0f2). Vu chez 3 sur 8 des écrans d'invitation retenus.
- **Un seul bouton collé en bas** : [GroupMe](https://mobbin.com/screens/b699aec3-92c9-4579-af4e-820156a72176), [Posh](https://mobbin.com/screens/1177d96b-90b8-441b-bfa2-c6717f9f3615), [Meetup](https://mobbin.com/screens/274a0456-fa8b-4a40-96ea-0244553d82ef), [Luma](https://mobbin.com/screens/77d6c004-94c7-4e19-b458-756bcd35dec7).
- **Après la réponse, « tu viens » + bouton « mon billet » + lieu avec carte et météo** : Luma ([écran](https://mobbin.com/screens/ecba9251-4434-4c20-aadf-28d41ffe5398), [parcours d'acceptation](https://mobbin.com/flows/cc92569e-d589-4ba0-a9a1-c7c28bb9be4d)). Référence principale pour l'en-tête de l'espace invité.
- **Billet à encoches et perforation** : [Meetup](https://mobbin.com/screens/427c632f-e3ad-471e-8652-1d95b622e4f3), [GetYourGuide](https://mobbin.com/screens/3fce7386-c4a6-4bf4-9786-4ed2eb3f1e57), [Eventbrite](https://mobbin.com/screens/9aa88ec6-82a1-46e0-ae92-df1a9c9f7306) (avec « Ajouter à Apple Wallet »). Référence pour le pass.
- **Moment de confirmation** (« You're going! » plein écran) : [Lex](https://mobbin.com/flows/47afa965-364e-4bf6-b75c-c3d6adb7b84c). Chez nous, c'est le retournement du carton.
- **« Je viens avec un invité » comme 4e choix** : [WhatsApp](https://mobbin.com/screens/f7d8cba0-46fb-49df-9201-0aad35f28629). Écarté : chez Union, c'est le couple qui décide de l'accompagnant.

Ce que Mobbin ne couvre pas : la matière, le mouvement réel, la performance. Ce sont des captures fixes.

### Ce que personne ne fait bien (l'ouverture pour Union)

**Un objet qui se transforme** : l'enveloppe devient le carton, le carton réponse devient le pass, qui vit ensuite dans l'outil. Les produits papier s'arrêtent au carton ; les produits d'événements n'ont pas de matière. [Avis]

## 7. Direction artistique et matière

- **Point de départ réel dans le code** [Certain] : `apps/web/components/guest/FairePartEnvelope.tsx` + `.css`. C'est une scène épinglée pilotée par le défilement : enveloppe → rabat → carton plié → carton déplié → un bouton. Elle utilise des **calques photographiques** dans `apps/web/public/faire-part/` (`back.webp`, `card.webp`, `flap-inside.webp`, `flap-outside.webp`, `pocket.webp`). Palette actuelle : papier `#EBE4DD`, olive `#5D5741`, or `#B8904F`, encre `#3A3A30`. Polices : Cormorant Garamond + Instrument Sans, auto-hébergées (`guest-fonts.spec.ts` interdit toute requête à Google Fonts).
- Libre de repartir de zéro sur la direction, mais **la matière vient de vraies images**, pas de CSS dessiné.
- **Recette en couches** :
  1. **Support** : scan ou rendu de papier coton, tuile sans jointure ; bord frangé par masque.
  2. **Grain** : bruit fin en image (pas un filtre SVG animé), en multiplication à faible opacité.
  3. **Relief** : letterpress (ombre claire dessous, sombre dessus, ~1 px) ; gaufrage des initiales.
  4. **Dorure** : reflet qui suit l'inclinaison.
  5. **Lumière** : une seule direction pour toute la scène ; ombre de contact nette + ombre ambiante large.
  6. **Accessoires** : timbre dentelé, cachet postal daté, doublure d'enveloppe, sceau de cire en photo ou rendu, avec reflet mobile.
- **Accessoires au choix du couple** (comme Greenvelope et Paperless Post) : couleur d'enveloppe, sceau (initiales), timbre, doublure. Coût à chiffrer : chaque variante multiplie les rendus si film pré-rendu.
- **Après la réponse**, l'espace invité suit le design system v2 d'Union (`apps/web/DESIGN.md`, `DS` dans `apps/web/lib/theme.ts`, classes `ds-*`). Le papier n'y reste qu'en accent (le pass). Ne jamais mélanger les deux systèmes dans une même page (`CLAUDE.md`).

## 8. Film pré-rendu (à expérimenter)

- **Principe** : une scène 3D (Blender ou équivalent) de l'enveloppe qui s'ouvre et du carton qui sort, rendue en **60 à 90 images**. Le doigt fait défiler les images une à une (frottement), avec un **ressort au lâcher** qui termine ou ramène selon la vitesse.
- **Gain** : vraie lumière, vrai papier, vraie ombre ; c'est ce qui manque à toutes les tentatives CSS.
- **Le texte reste en HTML vivant** par-dessus le carton (le prénom, les noms, la date viennent du couple et de l'invité) : il faut faire coïncider le texte avec la perspective des dernières images, ou ne poser le texte qu'une fois le carton à plat.
- **Coûts à mesurer** [Likely] : 1 à 2 Mo avant le sceau ; une série d'images par couleur d'enveloppe et de sceau ; le prénom sur l'enveloppe ne peut pas être dans le rendu (texte superposé, ou rendu à la volée).
- **Critères du test** : première image affichée < 1 s en 4G ; 60 images/s au frottement sur un iPhone de 3 ans ; poids total ; rendu net en 3x.
- **Repli obligatoire** : si le film n'est pas chargé, version simple (image fixe + fondu), jamais d'écran vide.
- Pistes alternatives à comparer dans le test : vidéo encodée image-clé à chaque image (frottement par `currentTime`), suite d'images WebP en `<canvas>`, ou scène WebGL en temps réel. [Guessing] sur la meilleure ; c'est l'objet du test.

## 9. Mouvement façon Apple

- **Physique, pas minuté** : ressorts amortis (iOS a pour défaut une réponse d'environ 0,5 s et un amortissement d'environ 0,8 à 0,85 [Likely]). Le rabat a du poids, le carton freine en arrivant.
- **Le geste suit le doigt** et chaque animation **s'interrompt** sous le doigt pour repartir de là où elle est. C'est ce qui donne la sensation d'objet, plus que la texture.
- **Trois temps forts seulement** : briser le sceau, la sortie du carton, le retournement du carton réponse. Plus la transformation du carton en pass (plan 5), en continuité du retournement.
- **À ne pas refaire** : photo qui s'étire bord à bord, compte à rebours géant, dates en cascade, cartes qui se redressent, sceau final.
- N'animer que `transform` et `opacity`. Jamais un filtre ou un élément fondu animé (saccade sur iPhone).
- **Mouvement réduit** (`prefers-reduced-motion`) : fondus seulement, même parcours.
- Animations liées au défilement (`animation-timeline`) : prévoir un repli pour les Safari qui ne l'ont pas. [Guessing] sur la version exacte de Safari où c'est arrivé : à vérifier.

## 10. Son et inclinaison

- **Inclinaison** : sur iPhone, `DeviceOrientationEvent.requestPermission()` doit être appelé **pendant un toucher** [Likely]. Le toucher du sceau le demande. Refusé ou indisponible : lumière fixe, rien ne casse. Sur ordinateur : la souris remplace l'inclinaison.
- **Son** : papier qui se déchire au sceau, glissement du carton, retournement. Démarré **par le même toucher** (règle des navigateurs). Bouton pour couper, visible au plan 1, choix mémorisé. Sons réels enregistrés (pas synthétisés), très courts, mixés bas. Pas de musique de fond. [Avis]
- **Vibration** : pas de vibration web sur Safari iOS [Likely] ; ne pas compter dessus.

## 11. L'espace invité (plan 5)

Référence de structure : Luma après « accepter » (pass + statut + actions + lieu). Contenu, dans l'ordre :

1. **Le pass** : le carton réponse devenu billet (encoches, perforation). Noms du couple, dates, lieu exact, qui vient du foyer, statut (« Viennent » / « Peut-être, à confirmer avant le … »), « Modifier ».
2. **Actions** : Ajouter au calendrier (#177), Itinéraire, Navette (si elle existe).
3. **Programme** heure par heure, par jour : liste aux heures en marge (pas de blocs proportionnels).
4. **Le lieu** : nom, adresse exacte, carte, météo habituelle de la saison.
5. **Venir** : navette, train, voiture, covoiturage (quand il est réel).
6. **Où dormir**, **tenue**, **formulaires du couple**, **FAQ**.
7. **Menu** : « Revoir le faire-part », langue, changer sa réponse.

**Questions du couple après la réponse (décision 15).** Elles ne s'affichent pas à l'arrivée dans l'espace : l'invité atterrit d'abord. Elles apparaissent plus tard, en une carte « À compléter » sous le pass (« 2 petites questions des mariés »). Chaque question reste courte et a sa propre date limite. Elles apparaissent à la date d'ouverture du formulaire choisie par le couple (décision 20).

Pas de liste des autres invités. Pass dans le vrai Apple Wallet : plus tard (compte développeur Apple, coût). [Likely]

## 12. Changements Union proposés

| Changement | Pourquoi | Où |
| --- | --- | --- |
| **Image d'aperçu par lien invité** (plan 0) | Le courrier commence dans la conversation : enveloppe au prénom, sceau du couple, timbre | Image générée par le serveur pour `/guest/[token]` ; balises Open Graph ; ne jamais y mettre d'info réservée |
| **Second niveau d'adresse et « Visible par » par partie** | Règles 6 et 7 ; tableau section 3 | Migration + RPC `get_invitation` / `get_guest_page` ; pgTAP : un invité sans réponse n'a rien de réservé, un foyer qui vient l'a |
| **« Peut-être » compte comme venir** | Règle 7 | Même migration |
| **Accessoires du couple** (enveloppe, sceau, timbre, doublure) | La personnalisation des concurrents papier | Réglage couple + assets ; à chiffrer avec le film |
| **Questions du couple séparées de la réponse** (décision 15) | L'invité savoure son oui ; le couple obtient régime et navette plus tard | Le formulaire de réponse ne porte plus que la présence par personne et le mot facultatif au couple. Le régime en sort : **par défaut, le formulaire de réponse d'un nouveau mariage contient la question « Des allergies ou un régime particulier ? »** (`defaultPrimaryRsvpQuestions`, posée à la création du mariage dans `apps/web/lib/data.ts` et dans la démo `/guest/demo`). Le couple peut la supprimer et la reposer dans un formulaire secondaire, mais le défaut va contre la décision 15. À changer : la question par défaut part dans un formulaire secondaire « Repas », ouvert à la date choisie par le couple. Les mariages existants gardent leur configuration [Certain : code lu le 10/12 ; configuration des mariages en production non vérifiée]. Les questions deviennent des formulaires de l'espace invité, avec une date d'ouverture et une date limite, réservés à ceux qui viennent (#119). Côté couple : qui n'a pas encore complété. Touche aussi #83 (formulaire de réponse unifié). |
| **Relance par WhatsApp et par email** (décisions 19, 21) | Le faire-part part surtout par WhatsApp ; c'est là que la relance a le plus de chances d'être lue [Likely] | Deux relances : les non-répondants avant la date limite, puis ceux qui n'ont pas complété les questions du couple. Les relances restent **manuelles** : un lien `wa.me/<numéro>?text=…` par invité (numéro `phone_e164`, déjà en base), message prérempli avec son lien personnel, le couple envoie depuis son téléphone. L'envoi automatique passe par l'API WhatsApp Business : payante, modèles de message validés par Meta, à décider à part [Likely]. Même logique que les relances email actuelles (manuelles, #115, `apps/web/lib/reminders.ts`). Le lien de groupe utilise déjà `wa.me` (`guests/group-link/page.tsx`). **Email en un clic** pour les invités qui ont une adresse : un vrai « un clic » demande qu'Union envoie l'email lui-même, donc un expéditeur, pas encore choisi (#115, `reminderMode` renvoie toujours `manual`). D'ici là, le clic ouvre la messagerie du couple avec les invités en Cci [Certain : `apps/web/lib/reminders.ts`]. **Rappel aux organisateurs** : avant la date butoir de la réponse, des « peut-être » et de chaque formulaire, Union signale au couple qui relancer (Plan › Aujourd'hui accueille déjà la relance, `organiser-ia.md`). |
| **Modèle de message d'envoi** | Le texte qui accompagne le lien dans WhatsApp compte autant que l'aperçu | Proposer au couple un message chaleureux prérempli, modifiable, avec le lien personnel [Guessing : pas vérifié si un modèle existe déjà côté envoi] |
| **Aperçu par état d'invité côté couple** (#105) | Le couple vérifie ce que voient un invité sans réponse, qui vient, qui a dit non | Organisateur |

Migrations : suivre `CLAUDE.md` (fichier horodaté, pgTAP, RLS, `anon` fermé, RPC invité avec `p_token` en premier et une ligne dans `anon_function_grants.test.sql`). **Ne jamais appliquer une migration** sans que le propriétaire le demande.

## 13. Contraintes techniques et qualité

- **Surface** : web mobile d'abord (`CLAUDE.md`). Next.js 16 : lire `apps/web/AGENTS.md` et la doc embarquée avant d'écrire du code.
- **Routes** : `/guest/[token]` (lien personnel), `/join/[code]` (lien de groupe), `/guest/demo` (démo sans base, pour les tests). Composants actuels : `apps/web/app/guest/[token]/` (`GuestPortal`, `RsvpFlow`, sections), `apps/web/components/guest/` (`FairePartEnvelope`, `GuestWelcome`, `WelcomeGate`). Texte du carton : `apps/web/lib/fairePart.ts` + `@union/shared`.
- **Langues** : FR, EN au moins ; le texte du couple est par langue ; le carton doit rester lisible à 320, 360 et 390 px (`guest-faire-part-layout.spec.ts`).
- **Accessibilité** : vrais boutons, cibles ≥ 44 px, contraste AA, tout le parcours au clavier et au lecteur d'écran (le film a une alternative textuelle), mouvement réduit respecté.
- **Performance** : textures et polices du premier écran < 400 Ko [Avis] ; le film chargé en arrière-plan pendant que l'enveloppe fixe est déjà là.
- **Tests** (`CLAUDE.md`, `docs/testing/README.md`) : un changement d'écran vient avec un test Playwright ; les specs invité s'appellent `guest-*` / `join-*` / `invitation-*` (jouées en taille téléphone) ; mettre à jour `docs/testing/flows.md` ; tests de production `e2e-prod/guest.spec.ts` si l'arrivée change (enveloppe, titres de l'espace).
- **Exemples** : les données d'exemple du prototype sont marquées comme telles ; jamais de témoignage ou chiffre inventé présenté comme vrai.

## 14. Critères d'acceptation (à transformer en `docs/specs/<issue>/criteria.md`)

1. L'aperçu d'un lien invité dans une messagerie montre une enveloppe au prénom de l'invité et aucune info réservée.
2. À la première visite, l'enveloppe occupe l'écran seule ; toucher le sceau l'ouvre ; « Passer » mène au carton en moins d'une seconde.
3. La cérémonie (plans 1 et 2) dure au plus 4 s sans interaction, et ne se rejoue qu'à la demande.
4. Toute animation des plans 1, 2, 4 suit le doigt et s'interrompt.
5. Le carton ne montre que noms, prénom, dates, région, mot du couple.
6. « Répondre » depuis le carton amène au carton réponse en un geste.
7. Avant réponse, ni le HTML ni les réponses réseau ne contiennent adresse exacte, programme détaillé, navette, hôtels, tenue (sauf réglage « Tous » du couple).
8. Après oui ou peut-être, le carton réponse se retourne (célébration, « Ajouter au calendrier »), puis l'espace invité s'ouvre avec le pass en tête.
8 bis. La réponse ne demande que la présence de chaque personne du foyer : aucune question sur le régime, la navette ou les formulaires du couple, ni dans la réponse ni à la première arrivée dans l'espace invité.
8 ter. Avant la réponse, aucun « Ajouter au calendrier » n'est proposé.
9. Après un non, le carton se retourne sur un merci, sans logistique, avec « Changer d'avis » tant que c'est ouvert.
10. Les quatre états de réponse × répondu / pas répondu s'affichent comme le tableau section 3.
11. Inclinaison refusée ou absente : rien ne casse, lumière fixe. Son coupable, choix mémorisé.
12. Mouvement réduit : même parcours en fondus.
13. Aucun invité ne voit d'autres invités.
14. Vérifié à la main sur un iPhone (Safari) et un Android (Chrome) réels, captures fournies au propriétaire.

## 15. Méthode suggérée pour la session

1. Lire ce brief, `CLAUDE.md`, `apps/web/DESIGN.md`, `docs/squad/README.md` (le parcours peut passer par la squad : issue labellisée `squad`).
2. **Planche de direction** (matières, typo, palette, 3 images clés : enveloppe fermée, carton à plat, pass) → validation.
3. **Test du film** (section 8) sur iPhone réel → mesures → décision film / pas film.
4. **Prototype** des plans 0 à 5 en vrai, sur téléphone → vidéo au propriétaire → itérations.
5. **Spec squad** (`docs/specs/<issue>/`), migration + pgTAP, implémentation, tests, flows.md.
6. À chaque étape : montrer, demander, ne pas enchaîner.

À éviter : CSS dessiné pour imiter un objet ; animations ajoutées « pour faire vivant » ; livrer sans avoir vu sur téléphone ; tout faire dans un seul défilement.

## 16. Questions encore ouvertes

1. Film : enveloppe 3D modélisée et rendue, ou vraie enveloppe photographiée image par image ?
2. Accessoires du couple : dans la première version, ou plus tard ?
3. Lien de groupe (`/join/[code]`) : même cérémonie avant que l'invité soit reconnu, ou version courte ?
4. Tu/vous par invité (#88) et ordre des noms (#84) : à faire en même temps que le carton ?
5. Dans l'espace invité, un accès au carton papier en plus de « Revoir le faire-part » dans le menu ?
6. ~~Questions du couple : quand les montrer ?~~ Tranché : à la date choisie par le couple (décision 20).
7. ~~Le mot au couple : où ?~~ Tranché : il reste dans le formulaire de réponse, facultatif, comme aujourd'hui.
8. ~~Le « peut-être » : comment faire confirmer ?~~ Tranché : date butoir, et Union pousse les organisateurs à relancer avant (décision 21). Date butoir : la même que celle de la réponse.

## 17. Sources

- Apple, [présentation d'Apple Invites](https://www.apple.com/mt/newsroom/2025/02/introducing-apple-invites-a-new-app-that-brings-people-together) ; [TechCrunch](https://techcrunch.com/2025/02/04/apple-launches-invites-a-new-app-for-creating-custom-invitations) ; [MacRumors](https://www.macrumors.com/2025/02/04/apple-launches-new-invites-app/)
- [InVision, refonte de Paperless Post](https://invisionapp.com/inside-design/paperless-post) ; [Paperless Post](https://paperlesspost.com/online-invitations)
- [Greenvelope, enveloppes animées](https://card.greenvelope.com/resources/animated-envelope-invitations)
- [party.pro sur Partiful](https://party.pro/partiful/)
- [Zola, réponse des invités](https://www.zola.com/faq/115002259432-how-can-my-guests-rsvp-online-what-does-that-experience-look-like-to-them-) ; [Riley & Grey](https://rileygrey.com/about)
- [Framer, modèle Bordeaux](https://www.framer.com/marketplace/templates/bordeaux/) ; [Framer, Invitation Reveal](https://www.framer.com/marketplace/components/invitation-reveal/)
- [Codrops, textures avec feTurbulence](https://tympanus.net/codrops/2019/02/19/svg-filter-effects-creating-texture-with-feturbulence/)
- Mobbin : liens dans la section 6.
- Travail antérieur (décisions, pas finition) : `docs/product/guest-journey.md` sur `claude/affectionate-ptolemy-07fu6c` ; canvas du 06/12 (https://claude.ai/artifact/HaPYsU8TTUHw32x1A1bGNZ) ; benchmark du 08/12 (https://claude.ai/artifact/E6xSXRfc7uiEh4QGVvAGq8).
