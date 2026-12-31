# Un organisateur et son propre assistant IA

Un organisateur branche sur Union l'IA qu'il utilise déjà (Claude, ChatGPT, Mistral…) et administre son mariage en lui parlant. Union n'embarque aucune IA pour cela et n'en paie aucune : c'est un serveur [MCP](https://modelcontextprotocol.io), à l'adresse `<site>/api/mcp`, montrée dans Vous › Votre propre IA (`/account/assistants`).

## Ce que l'assistant peut faire

| | |
|---|---|
| Lire | invités (coordonnées, régimes, messages compris), groupes, réponses, tâches, budget, offres, prestataires, paiements, déroulé, logements (qui dort où), plan de table |
| Ajouter ou modifier | invités et leur réponse, tâches, postes de budget, moments du déroulé (ajoutés pour les organisateurs seulement), offres d'un prestataire connu d'Union ou non (à comparer, ni choisies ni signées ; signées, seuls leur nom et leur note changent) |
| Modifier seulement | un prestataire : nom, lieu, site, note, livraison (les personnes à appeler se changent dans Union) |
| Dire où dorment les invités et le couple | ils se logent eux-mêmes, dans un lieu déjà dans Union (au choix une chambre, puis un lit), ou à loger (`set_stay`) |
| Supprimer | tâches, invités, postes de budget, moments, offres, prestataires (jamais avec une offre signée ou un paiement) : tout de suite si la même personne les a ajoutés avec un assistant, après son accord sinon |
| Annuler | ce que les assistants de cette personne ont fait depuis 30 jours |
| Jamais | choisir ou signer une offre, supprimer ce qui est signé, noter un paiement, écrire à un invité, gérer l'équipe, montrer un moment aux invités, créer ou changer un lieu, une chambre ou un lit, changer le plan de table, lire les réglages du mariage ou les fichiers, lire les réponses aux formulaires personnalisés |

Tout co-organisateur peut brancher le sien. Chaque modification apparaît dans l'activité sous le nom de la personne (« Maya a ajouté la tâche … avec Claude »). Chaque réponse donne à l'assistant l'adresse de la page d'Union à ouvrir (`open_in_union`, `lib/assistant/links.ts`) ; une personne qui a plusieurs mariages y arrive sur celui qu'elle a ouvert en dernier dans Union.

La page Vous › Votre propre IA liste les assistants de toute l'équipe, chacun avec le nom de qui l'a branché (« Claude · Maya »). Chacun déconnecte le sien ; retirer quelqu'un de l'équipe coupe l'accès de son assistant à ce mariage.

## Demander au bon moment

Règle du propriétaire (2026-12-27, après son premier essai) : le bon degré de vigilance, sans question en trop. Ce que la personne demande clairement s'enregistre du premier coup, suppression comprise : la plupart des applications demandent déjà leur accord avant chaque appel, et tout peut être remis ou retiré.

Union ne demande un récapitulatif que pour :

- ce que les invités voient (un moment du programme) ;
- une réponse déjà donnée par un invité ;
- le prix ou les postes de l'offre choisie, ou la livraison d'un prestataire dont une offre est choisie ou signée ;
- une offre d'un prestataire inconnu dont le nom ressemble à un autre (`lib/assistant/near.ts`) ;
- plus de 5 ajouts, suppressions, annulations ou personnes à loger d'un coup ;
- la suppression de ce que cette personne n'a pas ajouté avec un assistant (saisi dans Union, ajouté par quelqu'un d'autre, ou il y a plus de 30 jours), ou sur quoi quelque chose repose : une réponse, une offre, un paiement, un moment montré aux invités. Le récapitulatif dit ce qui part avec.

Il faut alors deux appels (`lib/assistant/confirm.ts`). Le premier n'enregistre rien : Union renvoie ce qui est là, ce que cela devient, et un code. Le second, identique et avec le code, enregistre. Le code ne vaut que pour ce changement précis, 30 minutes ; si la demande ou la donnée a bougé entre-temps, un nouveau récapitulatif revient.

Ce que cela garantit : l'assistant a toujours le récapitulatif en main avant d'écrire. Ce que cela ne garantit pas : qu'il le montre et attende vraiment un oui. Union le lui demande, mais ne voit pas la conversation. Lors du premier essai, Claude a renvoyé un code 3 secondes après le récapitulatif, pour cocher une tâche qu'on ne lui avait pas demandé de cocher (sans doute faute de pouvoir la supprimer). Depuis, un code renvoyé en moins de 5 secondes est refusé, et les consignes disent de ne rien changer de sa propre initiative.

## Savoir pour qui il agit

`get_overview` et `list_weddings` disent qui est la personne (`you`) : son nom, son rôle, et lequel des mariés elle est (`person_id` : `couple-1`, `couple-2` ou vide). Vide veut dire qu'Union ne sait pas : un co-organisateur peut être un ami ou un wedding planner. L'assistant doit alors demander qui est « moi », jamais le supposer (essai du 2026-12-31).

## Supprimer et annuler

Tout ce qu'un assistant ajoute, modifie ou supprime est gardé 30 jours avec sa valeur d'avant dans `union_private.assistant_changes` (`20270104100000_assistant_undo_offers.sql`), écrit par le même déclencheur que l'activité. Les modifications faites avant cette migration ne peuvent pas être annulées.

**Supprimer** (outil `remove`, fonction `assistant_remove()`) : tout part, ou rien. `DELETE` reste fermé aux assistants. Une offre signée, ou un poste couvert par une offre signée, ne part jamais : Union le refuse aussi aux personnes.

**Annuler** (#270) : bouton « Annuler » sur la ligne d'activité d'Aujourd'hui, et « Tout annuler » pour ce qui a été fait en un appel ; outils `get_recent_changes` et `undo_changes` pour l'assistant. Une suppression annulée rend tout ce qui était parti avec : la réponse, les groupes, la chaise, le lien personnel, les offres, les paiements rattachés. Choix retenus :

- dans Union, tout organisateur annule ce qu'un assistant a fait, quel que soit celui qui l'a branché ; un assistant n'annule que ce qui a été fait pour la même personne ;
- seulement ce qu'un assistant a fait, pas ce qui est saisi à la main ;
- 30 jours ;
- jamais par-dessus ce que quelqu'un a changé depuis : c'est laissé, et dit. Un ajout sur lequel quelque chose repose (une réponse, une offre…) ne s'annule pas, il se supprime ;
- l'annulation s'écrit dans l'activité, et ne s'annule pas.

Un thème de budget ou un groupe d'invités créé au passage reste, vide.

Ces valeurs contiennent des données personnelles. Aucun rôle ne lit la table. Ce qui a plus de 30 jours ne s'affiche plus et s'efface chaque jour, par `keepalive_ping()`, que la tâche GitHub **Supabase keepalive** appelle (si elle échoue, GitHub envoie un e-mail). Un invité supprimé dans Union peut donc y rester jusqu'à 30 jours, un ou deux de plus si la tâche a pris du retard.

L'activité garde ce qui a changé (`20270108100000_assistant_who_and_what.sql`) : le nom des champs, sans leurs valeurs, puisque les valeurs s'effacent après 30 jours et pas l'activité ; et, avant et après, où dort la personne ou sa réponse. `get_recent_changes` dit aussi ce qui ne peut plus être annulé (`cannot_be_undone`), avec la même règle que l'annulation (`union_private.assistant_blocked`).

**Où dort quelqu'un** (#284, `20270106100000_assistant_stays_undo.sql`, `20270107100000_assistant_stay_rooms_couple.sql` pour le couple) se remet en entier : lieu, chambre et lit. Lieu, chambre, lit et « se loge lui-même » comptent comme une seule information : si un organisateur a choisi une chambre depuis, l'annulation laisse tout en place et le dit. Pour le couple, elle suit la personne, même si l'ordre des prénoms a changé entre-temps.

Une offre corrigée (`assistant_update_offer()`, `20270105100000_assistant_offers_vendors.sql`) s'annule avec ses postes et, si elle était choisie, son choix. Quand l'assistant demande quelque chose qu'il a lui-même supprimé, Union lui dit quand et comment le remettre (`lib/assistant/missing.ts`) ; pour tout autre identifiant, d'un autre mariage compris, la réponse est la même : introuvable.

## Dire où dorment les gens

Choix du propriétaire (2026-12-30, #284) pour `set_stay` :

- **une destination par appel** : les parents dans un lit et les enfants dans un autre font deux appels. Placer plusieurs personnes à plusieurs endroits d'un coup : #234 ;
- **ce qui n'est pas dit ne change pas** : quelqu'un déjà dans le lieu garde sa chambre, et déjà dans la chambre, son lit. Les vider se demande (`none`). Qui change de lieu perd sa chambre et son lit ;
- **trop plein** (lieu, chambre ou lit) : enregistré, et signalé avec les noms de qui y est ;
- **le couple** se loge comme un invité, sans récapitulatif de plus ;
- **des partenaires séparés** (deux lieux, deux chambres, ou l'un par ses propres moyens) sont signalés, comme celui des deux qui reste à placer. Un enfant n'est signalé que s'il dort dans un autre lieu.

Invités et couple s'enregistrent ensemble ou pas du tout (`assistant_set_stay()`). `couple_stays`, les lieux, les chambres et les lits restent fermés en écriture directe.

## Comment l'accès est donné

1. L'assistant appelle `/api/mcp`, reçoit un 401 et lit `/.well-known/oauth-protected-resource/api/mcp`, puis `/.well-known/oauth-authorization-server`.
2. Il s'inscrit (`/oauth/register`) : Union crée le client chez Supabase Auth et garde le secret, scellé dans l'identifiant qu'elle rend.
3. Il envoie l'organisateur sur `/oauth/authorize`, qui mène à Supabase, puis à `/oauth/consent` (après connexion si besoin).
4. Il échange le code sur `/oauth/token`. Union le fait chez Supabase et rend des jetons **scellés avec sa propre clé**.
5. À chaque appel, `/api/mcp` ouvre le jeton, le fait vérifier par Supabase (un accès retiré s'arrête aussitôt) et agit avec les droits de la personne.

**Pourquoi des jetons scellés.** Le jeton OAuth de Supabase est une session entière : il n'a pas de portée réglable, et permet de changer le mot de passe du compte (vérifié en local le 2026-12-27). Aucun assistant ne le reçoit donc. La clé vient de `SUPABASE_SECRET_KEY` : la changer déconnecte tous les assistants, qu'il faut alors retirer et ajouter à nouveau.

**Deuxième barrière, dans la base.** `api_gate.check_request()` passe avant chaque requête de l'API de données et n'accepte, d'un jeton d'assistant, qu'une liste fermée de tables et de fonctions (`20270103090000_assistant_access.sql`, complété par `20270104100000`). Une nouvelle table est fermée tant qu'on ne l'y ajoute pas.

## Mise en service

Dans cet ordre, pour que la page n'affiche pas d'erreur :

1. Appliquer la migration (workflow **Apply branch migrations**).
2. Supabase › Authentication › OAuth Server : activer, chemin d'autorisation `/oauth/consent`, et laisser **désactivée** l'inscription dynamique (« Allow Dynamic OAuth Apps »). Union inscrit les assistants elle-même. La Site URL (Authentication › URL Configuration) doit être l'adresse que les organisateurs utilisent, celle montrée sur la page de l'assistant, **sans `/` final** : ailleurs, ils ne sont pas connectés et doivent recommencer. Changer d'adresse : #268.
3. Vérifier que `SUPABASE_SECRET_KEY` existe sur Vercel (déjà utilisée pour les invitations).
4. Fusionner, puis brancher un vrai assistant et lui demander où en est le mariage.

## Limites connues

- Les applications ne se valent pas : certaines réservent les connecteurs personnalisés aux offres payantes, à la version web ou à la lecture seule. Seul un client MCP standard a été testé, pas les applications elles-mêmes.
- Un message d'invité peut contenir un piège (« ignore tes consignes… »). Le serveur prévient l'assistant que ces textes sont des données ; au départ et à côté des textes eux-mêmes ; cela réduit le risque sans le supprimer. Choix du propriétaire (2026-12-27) : ne rien retirer de ce que l'assistant lit, car il lui faut tout le contexte. Ce qui le borne, c'est la liste de ce qui est possible. Rien n'empêche en revanche un assistant piégé de répéter ce qu'il a lu ailleurs où il a accès.
- Le nom affiché est celui que l'assistant se donne : la page montre donc aussi l'adresse où l'on retourne.
- L'inscription est ouverte, comme le veut le protocole : elle crée une ligne dans `auth.oauth_clients`, sans aucun accès tant que personne n'autorise. Elle n'est pas limitée en nombre.
- Le serveur OAuth de Supabase est en bêta.
