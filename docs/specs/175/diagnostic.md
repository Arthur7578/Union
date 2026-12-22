# Plan de table (#175) : diagnostic et direction proposée

Statut : diagnostic du 2026-12-22, direction validée par Arthur avec amendements (voir « Décisions prises »), maquette à valider. Aucun code produit modifié.

Niveau de preuve : [Certain] = vu dans le code ou mesuré ; [Probable] = déduction solide ; [Hypothèse] = à vérifier.

## Verdict

L'écran actuel est un **dessin de salle auquel on a accroché des menus déroulants**. Le vrai travail du couple est ailleurs : répartir des gens par affinité, puis encaisser les changements jusqu'au jour J. Il faut inverser : **les tables et les personnes d'abord, la salle ensuite**, et laisser Union proposer un premier jet.

Point faible de cette direction : aucune donnée d'usage ne prouve que les couples font ce travail au téléphone. C'est un choix produit (`PRODUCT.md`), pas un fait observé.

## Méthode

- Lecture de `apps/web/app/(app)/guests/seating/page.tsx`, du schéma et des écrans liés.
- Écran lancé avec un mariage fictif : 80 invités, 11 tables de 8, 390 px et 1440 px ([capture téléphone](attachments/today-phone.png), une table ouverte). Les 8 tests existants passent.
- Bench par recherche web et Mobbin. **Limite : les sites des concurrents étaient bloqués, je n'ai testé aucun produit.** Je m'appuie sur des résumés de recherche, issus surtout de pages d'éditeurs.

## Ce qui ne va pas

### P0 : empêche de faire un plan juste

| # | Constat | Preuve |
| --- | --- | --- |
| 1 | **Les absents comptent comme à placer.** La page ne lit jamais la réponse RSVP : un invité qui a décliné est dans « unassigned » et peut être assis. « 30 of 80 placed » inclut les absents. Today, lui, ne compte que les présents (`guestAttention.ts`) : deux chiffres pour la même question. | [Certain] code + essai |
| 2 | **Un désistement ne se voit pas.** L'invité garde sa place, rien ne le signale. | [Certain] aucune règle en base ni dans la page |
| 3 | **La 13ᵉ table disparaît.** Avec la grille par défaut, elle est créée à 104 % de la hauteur, hors du plan. Un mariage de 100 personnes en tables de 8 a 13 tables. | [Certain] reproduit |
| 4 | **Tout l'écran est en anglais**, alors que le bilingue est un engagement ferme. | [Certain] textes en dur |

### P1 : rend le travail pénible

| # | Constat | Preuve |
| --- | --- | --- |
| 5 | **Un invité à la fois**, par menu déroulant. À 80 invités, la page fait environ 4 300 px, soit 5 écrans de téléphone. Chaque placement fait 4 requêtes et recharge tout. | [Certain] mesuré |
| 6 | **Placer un groupe est souvent impossible.** Le bouton se désactive si le groupe dépasse les places libres. Dans l'essai (groupes de 9-10, tables de 8), tous étaient désactivés. | [Certain] |
| 7 | **Les couples et familles sont ignorés**, alors que la base connaît `partner_of` et `parent_of`. Chaque ligne affiche « Party of 1 ». | [Certain] |
| 8 | **On ne voit pas qui est où** sans ouvrir les tables une par une. | [Certain] |
| 9 | **Au téléphone, le plan piège le doigt** : 340 px de haut sans défilement possible, et un geste en partant d'une table la déplace. | [Certain] code (`touch-action: none`) |
| 10 | **Ni annulation, ni historique.** Supprimer une table libère tous ses invités d'un coup. | [Certain] |
| 11 | **Rien ne prévient d'un problème** : régimes, enfants loin des parents, personnes à séparer, invité seul. | [Certain] |

### P2 : finition

- Couleurs figées (« Family », « Work & neighbors ») sans lien avec les groupes du couple.
- « Table Table 2 » : le préfixe se répète.
- La piste de danse recouvre des tables et n'est pas enregistrée.
- Sur ordinateur, la page reste dans une colonne étroite.
- Une table ordinaire ne peut pas être rectangulaire à la création.
- La cérémonie demande un second plan complet, invité par invité, au même niveau que le repas.

### À garder

Vocabulaire simple (table, places), places déjà partagées avec la fiche invité et l'export, lien depuis Today, accès des co-organisateurs, plan en pourcentages (se redimensionne bien).

## Ce que font les autres

| Pratique | Vu chez | Pour Union |
| --- | --- | --- |
| Placement automatique, retouché ensuite à la main | [Joy](https://withjoy.com/seating-chart/), [Tablee](https://tablee-app.com/logiciel-plan-de-table-mariage), [Lovely Seating](https://www.lovelyseating.com/features/relationship-aware-auto-seating) | **Reprendre.** C'est la promesse d'Union : il fait, le couple décide |
| Garder ensemble les foyers | Joy | **Reprendre**, données déjà en base |
| Règles « ensemble / séparés » | Tablee, avec poids par règle | **Simplifier** : pas de poids |
| Recalcul après désistement en bougeant peu de monde | Tablee | **Reprendre l'idée** : proposer, ne jamais bouger seul |
| Toucher une place puis choisir l'invité, glisser en option | [Lovely Seating](https://www.lovelyseating.com/features/mobile-seating-chart-app), [Planning.wedding](https://planning.wedding/android) | **Reprendre**, au niveau de la table |
| Choix multiple avec total dans le bouton | [Splitwise, « Assign 2 items »](https://mobbin.com/screens/b6aa841f-0ec4-47d8-b4ee-4b047e706053), [Slack, ajout de personnes](https://mobbin.com/flows/1dbbb37f-c971-41a1-bab1-0e51b5ae22e4) (Mobbin) | **Reprendre** : geste central au téléphone |
| Exports pour le lieu et le traiteur | Joy (CSV, PDF) | **Reprendre**, après le cœur |
| « Trouver ma table » par QR code | [Lovely Seating](https://www.lovelyseating.com/features/find-your-seat), payant | **Plus tard** : la page invité existe déjà |
| Salle à l'échelle, 3D | Outils pour professionnels | **Écarter** |

Mobbin ne contient pas d'écran de plan de table de mariage dans les résultats obtenus : seulement des analogies.

Plaintes trouvées dans les [avis App Store](https://apps.apple.com/us/app/wedding-seating-chart-planner/id1080012173) d'applications spécialisées : plantages en déplaçant quelqu'un, plan perdu, conflits entre toucher et glisser, tables trop petites. Certaines datent de plusieurs années.

[Seat Everyone](https://seateveryone.com/compare/best-seating-chart-app), qui vend un outil, dit avoir analysé 1 004 fils Reddit : stress 30,6 %, réponses tardives 21,0 %, conflits familiaux 12,5 %. Méthode non vérifiée : à lire comme un ordre d'idée.

## Trois approches

| | A. Salle interactive | B. Tables d'abord | C. Union propose, sur la base de B |
| --- | --- | --- | --- |
| Principe | Zoomer, glisser les invités sur le plan | Liste de tables ; toucher une table, cocher des invités | Union remplit un premier jet, le couple corrige avec les gestes de B |
| Au téléphone | Mauvais : cibles petites, gestes en conflit | Bon | Bon |
| Travail du couple | Élevé | Moyen | Faible |
| Risque | Fort coût, peu de valeur | Reste un outil à conduire | Un mauvais jet abîme la confiance |

**Recommandation : C, construit sur B.** B doit être excellent seul : il sert à corriger, et il reste si la proposition déçoit.

## Fonctionnement proposé

1. **Accueil : « Tables ».** Une carte par table avec les prénoms, le compte (6/8) et les alertes. En bas, une barre fixe « 24 à placer ». Un onglet « Salle » montre le plan.
2. **Démarrage.** « Combien de tables, de combien de places ? » crée tout d'un coup, avec une suggestion calculée sur les présents.
3. **Placer.** Toucher une table, cocher plusieurs invités classés par groupe, bouton « Placer 4 personnes ». Cocher quelqu'un propose son partenaire et ses enfants. Un groupe trop grand se place en partie, au lieu d'être refusé.
4. **Déplacer.** Toucher une personne, choisir la table d'arrivée. Chaque action affiche « Annuler ».
5. **Proposition d'Union.** Elle ne touche pas aux personnes déjà placées, garde les foyers ensemble, regroupe par groupe, respecte la capacité et les séparations. Aperçu avant d'appliquer, annulation en un geste. Calcul à règles fixes dans `packages/shared` : explicable, testable, sans envoyer les données des invités à une IA.
6. **Vie du plan.** Désistement : « Paul ne vient plus, 1 place libre à la table 3 ». Nouvelle réponse : « Inès vient, à placer ».
7. **Salle.** Regarder au téléphone ; glisser les tables sur ordinateur, avec une alternative au clavier.
8. **Ordinateur.** À placer à gauche, tables à droite, glisser-déposer en bonus. Aucune fonction réservée à l'ordinateur.

États à dessiner : aucune table, aucun présent, tout est placé, table trop pleine, plus d'invités que de places, erreur d'enregistrement, modification simultanée par deux personnes.

## Découpage

| Lot | Contenu | Base de données |
| --- | --- | --- |
| 1. Socle | Points 1 à 4 et 6, français/anglais, design system v2, découpe du fichier de 1 965 lignes | Une fonction pour placer plusieurs invités en une transaction |
| 2. Union propose | Point 5, règles de séparation | Une table pour les séparations |
| 3. Salle et ordinateur | Points 7 et 8, piste de danse enregistrée | Éléments de salle |
| 4. Transmettre | Feuille traiteur par table avec régimes, liste alphabétique, table visible par l'invité | Un réglage de visibilité |

Chaque lot se livre seul, avec ses tests. La cérémonie dépend de la décision D6.

## Hypothèses et test

- **H1 (la plus risquée)** : un couple peut et veut faire son plan au téléphone.
- **H2** : un premier jet automatique fait gagner du temps au lieu d'agacer.
- **H3** : la table suffit, la chaise précise est inutile.

Test proposé avant le lot 2 : 5 personnes, un prototype sur leur téléphone, 60 invités fictifs. Tâches : remplir trois tables, traiter un désistement, retrouver quelqu'un. Seuil proposé, à valider : 4 sur 5 réussissent tout sans aide. Sinon, on revoit B avant d'ajouter la proposition automatique.

## Décisions prises par Arthur (2026-12-22)

Elles remplacent ce que les sections plus haut disent de différent.

| # | Question | Décision |
| --- | --- | --- |
| D1 | Union propose-t-il un premier jet ? | Oui |
| D2 | Placer à une table ou sur une chaise ? | **Les deux.** La table des mariés se compose chaise par chaise. Ailleurs, on place à une table, Union met les couples côte à côte et choisit les voisins selon les affinités, puis on ajuste à la chaise |
| D3 | Qui est à placer ? | Les présents. « Peut-être » et sans réponse dans une section à part, non comptés ; on peut leur garder une chaise, en pointillé. Oui : ils passent dans « à placer » ou leur chaise devient ferme. Non : chaise signalée, à libérer |
| D4 | Des souhaits ? | « À séparer » **et « à rapprocher »**, visibles par les co-organisateurs |
| D5 | À quoi sert la salle ? | Un schéma simple pour le lieu |
| D6 | Que faire de la cérémonie ? | La réduire, mais **montrer les rangs et les chaises** : le nombre de présents donne les configurations possibles (rangs × chaises par côté), avec rangs réservés et chaises en réserve |
| D7 | Que transmet-on, à qui ? | Le traiteur **et la personne qui pose les étiquettes** (chaise par chaise) ; les invités ensuite, sur décision du couple |

Conséquences pour la suite :

- Il faut une colonne de chaise sur l'invité (unique par table) et de quoi noter une chaise gardée : une migration, non écrite.
- Les mariés ne sont pas des invités dans Union aujourd'hui, mais il leur faut deux chaises.
- `weddings` n'a pas de nombre de chaises par rang.
- À stocker aussi : côtés et bouts d'une table, rotation, note, éléments de la salle, souhaits « rapprocher » et « séparer ».

## Retours sur la maquette v1 (2026-12-22), repris dans la v2

| Retour d'Arthur | Réponse dans la v2 |
| --- | --- |
| Lien d'un couple invisible s'il n'est pas côte à côte | Trait pointillé à travers la table ; idem pour les souhaits ; légende limitée à ce qui est dessiné |
| Forme et nombre de places au choix | Ronde (12 max) ou rectangulaire (20 max), un ou deux côtés, chaises en bout |
| Ajouter, supprimer, renommer une table | « Ajouter » dans la liste ; crayon sur la table : nom, forme, chaises, table des mariés, note pour le lieu, dupliquer, supprimer |
| Être guidé | Guide en cinq étapes : groupes, souhaits, table des mariés, autres tables, répartition (groupes ensemble ou mélangés) |
| Cérémonie sous « Plan de table » incohérente | Modules séparés sous Accueil : Plan de table, Cérémonie, Hébergements, Traiteur |
| Salle modifiable, autres éléments, passages | Déplacer, tourner ; piste, bar, DJ, buffet, WC, entrée, sortie, fumeurs, cuisine ; alerte si une table est dans un passage ou un courant d'air |
| Coche incomprise | Cadenas, repris dans le bouton « Fixer sa place ». Glisser quelqu'un ne le fixe plus : c'est toujours un choix explicite |
| « Voisin de l'autre », pas de vis-à-vis | À sa gauche, à sa droite, en face |
| Comparer avant d'arranger | Vue Avant / Après avec ce qui change, puis Appliquer |
| « 40 chaises libres » incompris | « 31 à placer. Il reste 40 chaises libres à vos tables, c'est assez » ; dit combien il en manque sinon |
| Désistement : l'annulation semblait sans effet | Le bandeau découle de l'état : il revient à l'annulation. Il ouvre la table, où l'on libère la chaise |
| État de Lucas incompris | « Ne vient plus » sur sa carte, en haut de la table, dans la légende et dans sa fiche |
| Raisons des suggestions floues | Chaque raison cite sa source : « Même groupe que », « En couple avec », « selon vos souhaits ». Suggestions, autres et « à éviter » séparés |

Reporté : plusieurs versions du plan et leur comparaison (#204).

Règle retenue : Union ne déplace jamais quelqu'un déjà assis sans montrer l'avant / après.

## Retours sur la maquette v2 (2026-12-22), repris dans la v3

Le guide part des personnes, plus des tables : **groupes, table des mariés, souhaits, qui avec qui, tables**.

| Retour d'Arthur | Réponse dans la v3 |
| --- | --- |
| Groupes absents ou partiels | Jamais bloquant. Union propose un groupe seulement d'après un lien enregistré (partenaire, parent, enfant). Le reste se range en cochant plusieurs personnes. Sans aucun groupe : groupes de départ proposés. Les invités sans groupe sont placés en dernier et signalés |
| « Votre table » pas clair, places fixes | « Table des mariés » : chaises en plus ou en moins, un ou deux côtés, s'agrandit quand on coche quelqu'un |
| Trier par proximité | Parents, témoins, famille proche, autres rôles, puis le reste, d'après le rôle de la fiche. Ce rôle est aujourd'hui un texte libre, presque jamais rempli : #205 |
| « Les autres tables » vient trop tôt | Supprimé. On compose des tablées (déplacer, réunir, nouvelle tablée), puis chacune reçoit sa table |

Exception assumée : le nombre maximal de personnes par table est demandé dès les tablées, car le lieu l'impose souvent.

## Mariés et organisateurs : qui a une place (2026-12-22)

**Aujourd'hui** (vérifié dans le schéma) : les mariés sont deux prénoms sur le mariage (`partner_one`, `partner_two`), sans fiche invité ni lien avec un compte. Un co-organisateur est un e-mail et un compte, sans rôle. Rien ne dit si le propriétaire du mariage est l'un des mariés ou un wedding planner. Une liste lue dans `guests` oublierait donc les mariés et l'équipe.

**Principe proposé : organiser et être à table sont deux choses différentes.**

| Qui | Règle |
| --- | --- |
| Les mariés | Toujours à placer, même sans compte et même si quelqu'un d'autre organise. En tête de liste tant qu'ils n'ont pas de chaise |
| Mariés déjà saisis comme invités | Union le détecte au prénom et demande : « Est-ce le marié ? ». Reliés, ils ne comptent qu'une fois |
| Co-organisateur déjà invité | Relié à sa fiche par son compte ou son e-mail, compté une fois |
| Co-organisateur non invité (planner, ami) | Union demande une fois s'il aura une place. Oui : ajouté aux invités. Non : jamais proposé |
| Propriétaire | Une question, posée une fois : l'un des mariés, ou quelqu'un d'autre |

**Données, recommandation :** une place pointe vers un invité **ou** vers l'un des deux mariés, au lieu de créer deux faux invités : sinon il faudrait les exclure des invitations, relances, réponses et exports. Contrepartie : leur régime alimentaire doit être enregistré ailleurs, et le traiteur doit les compter.

**Textes :** ne jamais écrire « vous » pour parler des mariés, l'organisateur peut être un tiers.

## Retours sur la maquette v4 (2026-12-22), repris dans la v5

| Retour d'Arthur | Réponse dans la v5 |
| --- | --- |
| Un couple coché d'un bloc à la table des mariés, et le rôle de l'un attribué aux deux | Une ligne par personne. Le conjoint affiche « En couple avec… ». Si un seul des deux est coché, Union le signale : l'ajouter, ou « C'est voulu » (plus d'alerte ensuite). Une famille se sépare aussi entre deux tablées |
| Les personnes déjà assises restent fixes sans que ce soit dit | Cadenas et « Gardés à la table… » séparés de « Ajoutés par Union ». Choix « Garder » ou « Tout recomposer », ou libérer une seule table. Les chaises verrouillées et la table des mariés ne bougent pas |
| Étape « Les tables » : seule la dernière table modifiable | Bug de conception : les réglages ne touchaient que les nouvelles tables. Forme et nombre de chaises s'appliquent à toutes, puis table par table. Rien ne change avant « Créer le plan » |

## Maquette

`prototype.html` (v5 ; les précédentes sont dans l'historique git) : cliquable, téléphone d'abord, invités inventés, rien n'est enregistré. **Validée le 2026-12-22, puis codée** (`/guests/seating`, `/guests/ceremony`). Pas dessiné : la vue ordinateur (faite au développement), une salle de plus de dix tables environ. Les passages sont estimés en ligne droite, sans échelle. L'algorithme de la maquette était une démonstration ; le vrai est dans `packages/shared/src/seating.ts`.

Écarts du code avec la maquette :

- Étape « Groupes » : au lieu de demander à chaque organisateur s'il sera à table, un rappel mène à la création de sa fiche invité.
- Les étiquettes cochées dans « Transmettre » ne sont pas enregistrées : elles repartent de zéro à la visite suivante.
- Fusionner deux fiches en double perd la chaise et les souhaits de la fiche retirée.
