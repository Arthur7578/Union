# Un organisateur et son propre assistant IA

Un organisateur branche sur Union l'IA qu'il utilise déjà (Claude, ChatGPT, Mistral…) et administre son mariage en lui parlant. Union n'embarque aucune IA pour cela et n'en paie aucune : c'est un serveur [MCP](https://modelcontextprotocol.io), à l'adresse `<site>/api/mcp`, montrée dans Vous › Votre assistant IA (`/account/assistants`).

## Ce que l'assistant peut faire

| | |
|---|---|
| Lire | invités (coordonnées, régimes, messages compris), groupes, réponses, tâches, budget, offres, prestataires, paiements, déroulé |
| Ajouter ou modifier | invités et leur réponse, tâches, postes de budget, moments du déroulé (ajoutés pour les organisateurs seulement) |
| Supprimer | seulement ce que la même personne a ajouté avec un assistant, et tant que rien n'en dépend : ni réponse d'un invité, ni offre ou paiement sur un poste, ni moment montré aux invités |
| Jamais | supprimer ce qui a été saisi dans Union, signer ou choisir une offre, noter un paiement, écrire à un invité, gérer l'équipe, montrer un moment aux invités, lire les réglages du mariage ou les fichiers, lire les réponses aux formulaires personnalisés |

Tout co-organisateur peut brancher le sien. Chaque modification rend la valeur d'avant à l'assistant, qui peut donc la remettre, et apparaît dans l'activité sous le nom de la personne (« Maya a ajouté la tâche … avec Claude »).

La page Vous › Votre assistant IA liste les assistants de toute l'équipe, chacun avec le nom de qui l'a branché (« Claude · Maya »). Chacun déconnecte le sien ; retirer quelqu'un de l'équipe coupe l'accès de son assistant à ce mariage.

## Demander au bon moment

Règle du propriétaire (2026-12-27, après son premier essai) : le bon degré de vigilance, sans question en trop. Ce que la personne demande clairement s'enregistre du premier coup, suppression comprise : la plupart des applications demandent déjà leur accord avant chaque appel, et tout peut être remis ou retiré.

Union ne demande un récapitulatif que pour :

- ce que les invités voient (un moment du programme) ;
- une réponse déjà donnée par un invité ;
- plus de 5 ajouts ou suppressions d'un coup.

Il faut alors deux appels (`lib/assistant/confirm.ts`). Le premier n'enregistre rien : Union renvoie ce qui est là, ce que cela devient, et un code. Le second, identique et avec le code, enregistre. Le code ne vaut que pour ce changement précis, 30 minutes ; si la demande ou la donnée a bougé entre-temps, un nouveau récapitulatif revient.

Ce que cela garantit : l'assistant a toujours le récapitulatif en main avant d'écrire. Ce que cela ne garantit pas : qu'il le montre et attende vraiment un oui. Union le lui demande, mais ne voit pas la conversation. Lors du premier essai, Claude a renvoyé un code 3 secondes après le récapitulatif, pour cocher une tâche qu'on ne lui avait pas demandé de cocher (sans doute faute de pouvoir la supprimer). Depuis, un code renvoyé en moins de 5 secondes est refusé, et les consignes disent de ne rien changer de sa propre initiative.

## Supprimer ce qu'il a ajouté

L'outil `remove_added` passe par `assistant_remove_added()` (`20270104090000_assistant_remove_added.sql`). La base retient ce que chacun ajoute avec un assistant (`union_private.assistant_additions`) et refuse le reste : un message piégé ne peut donc pas faire effacer la liste d'invités. Tout part, ou rien. `DELETE` reste fermé aux assistants. Ce qui a été ajouté avant cette migration se supprime dans Union. Un bouton « Annuler » dans l'activité : #270.

## Comment l'accès est donné

1. L'assistant appelle `/api/mcp`, reçoit un 401 et lit `/.well-known/oauth-protected-resource/api/mcp`, puis `/.well-known/oauth-authorization-server`.
2. Il s'inscrit (`/oauth/register`) : Union crée le client chez Supabase Auth et garde le secret, scellé dans l'identifiant qu'elle rend.
3. Il envoie l'organisateur sur `/oauth/authorize`, qui mène à Supabase, puis à `/oauth/consent` (après connexion si besoin).
4. Il échange le code sur `/oauth/token`. Union le fait chez Supabase et rend des jetons **scellés avec sa propre clé**.
5. À chaque appel, `/api/mcp` ouvre le jeton, le fait vérifier par Supabase (un accès retiré s'arrête aussitôt) et agit avec les droits de la personne.

**Pourquoi des jetons scellés.** Le jeton OAuth de Supabase est une session entière : il n'a pas de portée réglable, et permet de changer le mot de passe du compte (vérifié en local le 2026-12-27). Aucun assistant ne le reçoit donc. La clé vient de `SUPABASE_SECRET_KEY` : la changer déconnecte tous les assistants, qu'il faut alors retirer et ajouter à nouveau.

**Deuxième barrière, dans la base.** `api_gate.check_request()` passe avant chaque requête de l'API de données et n'accepte, d'un jeton d'assistant, qu'une liste fermée de tables et de fonctions (`20270103090000_assistant_access.sql`). Une nouvelle table est fermée tant qu'on ne l'y ajoute pas.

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
