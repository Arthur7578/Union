# Plan d'action : comment atteindre la finition du faire-part invité

Statut : plan, 2026-12-09. Complète `docs/product/guest-invitation-brief.md` (le *quoi*) par le *comment*. Rien n'est construit ici.

Étiquettes : **[Certain]** source primaire ou vérifié dans cette session ; **[Likely]** déduction solide ou source secondaire concordante ; **[Guessing]** hypothèse à vérifier.

---

## 0. Le défaut principal

**Le brief demande encore à un agent de code de produire la direction artistique et la matière.** Sa section 15 enchaîne « planche de direction → test du film → prototype » comme si Claude pouvait fabriquer les trois. Il ne peut pas fabriquer la matière : il n'a ni appareil photo, ni œil sur un écran de téléphone, ni GPU. Tant que les images (papier, enveloppe, sceau, timbre) et le jugement sur iPhone ne viennent pas d'ailleurs, une quatrième session donnera le même résultat que les trois premières. [Likely]

Conséquence pour ce plan : **le travail se coupe par nature, pas par écran**. Les assets réels et la validation visuelle sont faits par le propriétaire (ou un prestataire), avec des outils de création. Claude fait la plomberie : chaîne de rendu, encodage, mesures, code d'interaction, tests. Chaque passage de l'un à l'autre est une porte de validation.

Deuxième défaut, plus petit : la consigne cite les skills « impeccable » et « apple-design ». **Ils ne sont pas installés dans cette session** [Certain : `.claude/skills/` contient `animate`, `emil-design-eng`, `review-animations`, `ui-audit`, `mobbin-benchmark`, `product-designer`, `product-strategist` ; `SearchSkills` ne trouve rien d'autre]. `ui-audit` n'est qu'un extrait (`reference/audit.md`) d'Impeccable (`.claude/skills/README.md`). Voir section 3.

---

## 0 bis. Réponses du propriétaire (2026-12-09) et ce qu'elles changent

| Question | Réponse | Conséquence sur le plan |
| --- | --- | --- |
| Voie du film | Il le fait lui-même, avec des outils d'IA du web | Voie la plus risquée pour la cohérence image par image [Likely]. S2 compare **deux** essais : clip vidéo généré, et séquence en calques 2.5D à partir d'images générées. Le repli 2.5D est construit d'office, pas en dernier recours. |
| Photos d'objets réels | Possible, « nécessaire ? » | **Pas obligatoire, fortement conseillé** (~50 €, 1 h). Trois usages : (1) base des images générées (image vers image : la matière reste vraie), (2) **étalon** pour juger si une texture générée « fait vrai », (3) vidéo de référence du mouvement. Minimum : 1 enveloppe doublée, 1 carton coton, 1 sceau de cire, 1 timbre ; ~10 photos en ProRAW + 1 vidéo ralentie 4K 120 i/s sur l'iPhone 16 Pro [Certain : MacRumors, Apple]. |
| Téléphones | iPhone 16 Pro seulement | **Trou dans la vérification.** Puce récente, écran 120 Hz : il masque les saccades qu'un iPhone plus ancien montrerait [Likely]. Aucun Android, alors que le brief l'exige (critère 14). Parade : emprunter un iPhone 12/13 et un Android milieu de gamme, ou BrowserStack (iPhone anciens + Android réels) pour S2 et S6. |
| Figma | Non, abonnement possible | **Pas nécessaire.** S3 remplacée par un **panneau de réglage** dans le prototype : curseurs de raideur et d'amortissement visibles sur le téléphone, le propriétaire règle au doigt, Claude fige les valeurs. Mieux que Figma : on règle sur le vrai appareil, avec le vrai geste. |
| Budget | Pas de plafond fixé, budget disponible | Estimation [Guessing] : génération d'image ~20 à 50 €/mois, vidéo générée ~30 à 100 €/mois, objets ~50 €, BrowserStack un mois ~30 à 200 € selon l'offre. Ordre de grandeur total < 500 €. |
| Lieu du prototype | `apps/web` | Route isolée, non liée depuis l'app, derrière un drapeau. La CI `test-discipline` exige un test Playwright dès qu'on touche `apps/web/app/**` et une ligne dans `docs/testing/flows.md` : le prototype vient avec un spec `guest-*` minimal dès S4. |
| Skills « impeccable », « apple-design » | Installés dans son Claude local | Les sessions cloud ne voient que le dépôt et le compte claude.ai, pas `~/.claude` de son ordinateur [Likely]. À copier dans `.claude/skills/` du dépôt avant S1. Impeccable : `pbakaus/impeccable`, Apache 2.0 [Likely : guides tiers]. « apple-design » : source non trouvée, il faut le dossier ou son URL. |
| Temps de revue | Autant que nécessaire | Rien à changer. |
| Questions ouvertes du brief | Selon recommandations | Voir ci-dessous. |

Recommandations pour les questions ouvertes du brief (section 16) [Avis] :
1. **Film** : voie IA du propriétaire (ci-dessus), avec photos réelles comme base et étalon.
2. **Accessoires du couple** : **plus tard**. En V1, une seule enveloppe, un seul sceau (initiales posées en calque), un seul timbre. Chaque variante multiplie les rendus du film.
3. **Lien de groupe** (`/join/[code]`) : **version courte**. L'invité n'est pas encore reconnu : pas de prénom sur l'enveloppe, donc pas d'objet personnel à ouvrir. Carton direct, puis « c'est moi » dans la liste.
4. **Tu/vous (#88) et ordre des noms (#84)** : **à part**. Ils touchent le texte, pas la matière ; les faire en même temps rallonge les portes.
5. **Accès au carton dans l'espace invité** : **le menu seulement** (« Revoir le faire-part »). Le pass en tête de l'espace est déjà le carton transformé.

---

## 1. Pourquoi les sessions précédentes ont donné une finition moyenne

| Cause | Ce qui s'est passé | Ce qui change vraiment le résultat |
| --- | --- | --- |
| **La matière était dessinée en code** | Enveloppe, sceau, timbre en dégradés et `clip-path` ; même les calques `.webp` actuels (`apps/web/public/faire-part/`, 42 à 71 Ko chacun) ont été ajoutés en un seul commit sans éclairage commun [Certain : `git log`] | Des images faites par un humain avec une vraie lumière, une seule direction de lumière pour toute la scène, et le code qui ne fait que les **placer** |
| **Personne n'a regardé sur un vrai téléphone** | Captures Playwright en Chromium desktop émulé. Le moteur n'est pas WebKit iOS, l'écran n'est pas un OLED 3x, le doigt n'existe pas [Certain : Playwright ici = Chromium] | Une boucle de revue sur iPhone réel à chaque porte, vidéo d'écran à l'appui |
| **Mouvement minuté** | Courbes et `setTimeout` ; aucune bibliothèque de ressort ni de geste dans `apps/web/package.json` [Certain] | Ressorts pilotés par la vitesse du doigt, interruptibles. Ça se code ; il faut une référence de mouvement réelle à imiter (section 4, S1) |
| **L'agent jugeait son propre travail** | La même session concevait, construisait et validait. Un modèle de langage juge mal la finesse d'une ombre ou d'un ressort sur une capture fixe [Likely] | La validation visuelle est au propriétaire, sur des critères écrits d'avance ; Claude ne déclare jamais « c'est beau » |
| **Tout en une session** | Direction, assets, mouvement, intégration et tests dans un même défilement de travail. La pression du « livrable » écrase l'itération sur trois moments | Des sessions courtes à une seule sortie, avec une porte entre chacune |
| **Trop de temps forts** | Déjà diagnostiqué dans le brief (section 4) | Trois moments seulement, déjà décidé |

Ce qui **ne** change pas le résultat : un autre générateur d'interface (v0, Framer AI, Figma Make). Ils produisent la même classe de sortie que Claude : du HTML/CSS avec des dégradés. [Likely] Voir section 2.

---

## 2. Panorama des outils

Colonne « Depuis Claude cloud » : peut-on l'utiliser depuis une session Claude Code dans le cloud (API, CLI, MCP, export de code), ou seulement à la main par le propriétaire ?

### 2a. Génération d'interface

| Outil | Ce qu'il fait aujourd'hui | Depuis Claude cloud | Coût | Verdict |
| --- | --- | --- | --- | --- |
| **v0** (Vercel) | Génère des apps React/Next ; « Design Mode » pour retoucher couleurs et espacements à la souris ; lit un fichier Figma connecté depuis juillet 2026 [Likely, sources secondaires] | Connecteur MCP v0 listé sur le répertoire Claude [Likely] ; MCP Vercel présent dans cette session [Certain] | Gratuit (5 $ de crédits/mois) ; Plus 30 $/siège/mois [Likely, chiffres divergents] | **Non.** Même classe de sortie que Claude : mise en page, pas de matière. Doublon. |
| **Modèles OpenAI GPT-6.x : Astra, Sol (et Luna)** | Des **modèles de langage**, pas des outils de design. Astra (sorti le 3 sept. 2026) est le haut de gamme ; Sol, le modèle courant (6.2 Sol, 17 nov. 2026). Ils écrivent du code front comme Claude ; ils ne produisent pas d'image eux-mêmes (l'image passe par GPT Image 2) [Likely : OpenAI, TechCrunch, Artificial Analysis]. Sur les classements web, Astra est à peu près à égalité avec Claude : 1er sur Arena Image-to-WebDev, 23 points devant Claude Fable 5.1 ; tests à la main contradictoires [Likely, sources de blog] | API OpenAI avec clé ; ou Codex / ChatGPT à la main | Astra 10 $ / 50 $, 6.2 Sol 2 $ / 10 $ par million de jetons entrée / sortie [Likely] | **Pas de gain sur la matière** : même classe de sortie que Claude (du code). Usage possible : **second regard** sur le prototype S4 (un autre modèle critique les ressorts et la mise en page). Le vrai outil OpenAI utile ici est **GPT Image 2** (section 2c). |
| **Claude Design** (Anthropic) | Canvas de design ; import de design system ; exporte du HTML, envoyable vers v0/Vercel [Likely, sources secondaires] | Exports HTML importables par le MCP Vercel (`import-claude-design-from-url`) [Certain : outil listé dans la session] | Inclus selon l'abonnement [Guessing] | **Non pour la matière** (c'est la voie « canvas » qui a déjà échoué). Utile pour des planches de mise en page du plan 5 uniquement. |
| **Figma Make** | Prototype généré par IA dans Figma ; le serveur MCP Figma indexe le code d'un fichier Make ; export de code selon l'offre [Likely : blog Figma] | MCP Figma (plugin Figma installable ici) [Certain : `SearchPlugins`] | Selon l'offre Figma | **Non** pour la même raison que v0. |
| **Framer AI** | Construit des sites et des composants code dans Framer ; modèles « Invitation Reveal » / « Bordeaux » existent | Pas d'export React propre : les composants vivent dans le runtime Framer [Likely, sources divergentes] | ~13 à 49 $/mois selon région et offre [Likely, chiffres divergents] | **Prototype jetable seulement**, fait par le propriétaire s'il veut sentir un enchaînement. Rien de réutilisable dans `apps/web`. |

### 2b. Mouvement

| Outil | Ce qu'il fait | Depuis Claude cloud | Coût | Verdict |
| --- | --- | --- | --- | --- |
| **Figma Motion** | Timeline dans le canvas Figma, lancée le 24 juin 2026, bêta ouverte ; ressorts physiques (nov. 2026) ; export CSS, JSON, React (motion.dev), MP4/WebM ; Lottie ajouté en sept. 2026 d'après le forum (l'aide dit « prévu ») [Certain : blog Figma ; Lottie : Likely] | Le plugin Figma ajoute les skills `figma-use-motion` et `figma-implement-motion` [Certain : `SearchPlugins`] ; lecture via MCP Figma | Siège Figma complet pour l'export complet [Likely] | **Oui, comme outil de référence de mouvement** si le propriétaire a Figma : il règle un ressort à l'œil, Claude lit les valeurs. Pas pour la matière. |
| **Rive** | Animations vectorielles et images déformées, machines à états interactives, runtime web | Claude ne peut pas créer un `.riv` (éditeur graphique) [Likely] ; il peut l'intégrer | Gratuit pour créer ; export runtime dès Cadet (9 $/mois, annuel) [Likely : doc Rive] | **Non pour le chemin critique.** Excellent pour des icônes vivantes ; ne rend pas un papier photographique avec une vraie lumière. |
| **Jitter** | Motion design d'interface, export vidéo, GIF, Lottie | Non (à la main) | Gratuit 720p30 avec filigrane ; payant ~15 $/mois [Guessing] | **Non.** Vectoriel, non interactif. |
| **Lottie / After Effects** | Animation vectorielle lue en JSON | Intégrable par Claude | AE : abonnement Adobe | **Non.** Le papier photographique dans du Lottie devient lourd et ne suit pas le doigt. |
| **motion.dev / ressorts maison** | Ressorts et gestes en code | Oui, c'est le travail de Claude | Gratuit | **Oui.** C'est ici que se joue « suit le doigt, s'interrompt ». |

### 2c. Matière, 3D et film

| Outil | Ce qu'il fait | Depuis Claude cloud | Coût | Verdict |
| --- | --- | --- | --- | --- |
| **Photo d'objets réels** (propriétaire) | La seule source de matière vraie : papier coton, enveloppe, cire, timbre | Le propriétaire dépose les fichiers dans le dépôt ; Claude les détoure, compresse, assemble (ImageMagick et ffmpeg présents ici [Certain]) | Papier + kit de cire + timbre : quelques dizaines d'euros [Guessing] | **Oui, base de tout.** Même si le film est en 3D, les textures et les références viennent de là. |
| **Blender** | Modélisation, simulation de pli, rendu photoréaliste (Cycles) | `bpy` 5.3.1 installable ici par pip [Certain : `pip index`] ; **CPU seulement, 4 cœurs, pas de GPU** [Certain] : un film de 90 images en Cycles prendrait des heures [Guessing sur la durée exacte]. Des serveurs MCP Blender existent mais sont communautaires et jeunes [Likely] | Gratuit | **Oui pour le film, mais l'art par un humain.** Un agent qui modélise une enveloppe par script retombe dans le « dessiné en code », en 3D cette fois [Likely]. Claude rend, encode et mesure. |
| **Artiste 3D freelance** | Scène Blender d'enveloppe qui s'ouvre, éclairée, rendue en séquence | Livre des fichiers | Quelques centaines à ~1 500 € [Guessing] | **Meilleur rapport qualité/temps pour le film** si le propriétaire ne fait pas de 3D. |
| **Génération d'image** (GPT Image 2, Nano Banana Pro, Firefly) | Textures de papier, doublures, sceau, timbre ; fond transparent inégal selon le modèle et l'hébergeur [Likely] | API avec clé ; outil `generate_ai_gateway_image` du MCP Vercel présent dans cette session [Certain : listé ; modèles et coût sur le compte du propriétaire : Guessing] ; plugin Adobe (Firefly) installable [Certain] | ~0,01 à 0,25 $ l'image [Likely, chiffres divergents] | **Oui pour les planches et les textures secondaires** (doublure, timbre). Le propriétaire choisit. Risque : lumière incohérente entre calques générés séparément. |
| **Vidéo générée** (Veo, Kling, Runway) | Plan d'enveloppe qui s'ouvre, caméra fixe | API avec clé | Variable | **Essai bon marché en S2**, en concurrence avec Blender. Contrôle image par image et cohérence non garantis [Guessing]. |
| **Image → 3D** (Meshy, Tripo, Rodin) | Maillage texturé depuis une photo | API | ~0,10 à 0,50 $ le modèle [Likely] | **Non.** Une enveloppe est une géométrie simple ; seul le sceau de cire pourrait en profiter. |
| **Spline** | 3D temps réel dans le navigateur, export React | Intégrable ; runtime ~500 Ko+, retards rapportés sur mobile [Likely] | ~12 à 15 $/mois [Likely, divergent] | **Non** pour le plan 1 : trop lourd et moins beau qu'un rendu pré-calculé. |

### 2d. Rendu sur téléphone et revue

| Outil | Ce qu'il fait | Depuis Claude cloud | Coût | Verdict |
| --- | --- | --- | --- | --- |
| **iPhone + Android du propriétaire** | Juge final : regard, doigt, fluidité, lumière | Le propriétaire filme l'écran (enregistrement d'écran iOS) et dépose la vidéo | Gratuit | **Obligatoire à chaque porte.** |
| **BrowserStack Automate** | Playwright sur de vrais iPhone avec Safari depuis juin 2025 [Certain : communiqué BrowserStack] | Oui, si le propriétaire fournit une clé et que l'hôte est autorisé dans l'environnement | Sur devis ou ~170 $/mois et plus [Guessing] | **Utile mais pas suffisant** : bon pour vérifier que ça marche sur WebKit iOS réel et le repli, pas pour juger la finition. À prendre seulement si les allers-retours vidéo deviennent le goulot. |
| **Prévisualisation Vercel** | Une URL par branche | MCP Vercel présent [Certain] | Compte existant | **Oui** : c'est le lien que le propriétaire ouvre sur son téléphone. |

Notes techniques vérifiées :
- **Animations liées au défilement dans Safari** : arrivées avec Safari 26 (annoncé « Safari 19 » à la WWDC 2025, renuméroté ensuite) [Likely : vidéo WWDC + blog WebKit]. Un repli reste nécessaire pour les iPhone non à jour.
- **Inclinaison** : `DeviceOrientationEvent.requestPermission()` exige une activation utilisateur, HTTPS, et échoue dans une iframe d'une autre origine [Certain : MDN + bugs WebKit]. Appeler depuis le `click` du sceau, sans passer par un worker.
- **Film par frottement** : séquence d'images décodées dans un `<canvas>` = méthode la plus recommandée ; vidéo tout en images-clés = moins de requêtes mais ~5x plus lourde qu'un encodage normal ; aucune mesure solide sur iOS Safari trouvée [Likely : Codrops, retours de praticiens]. D'où le test réel en S2.

---

## 3. Skills : ce qui est installé, sous-utilisé, à ajouter

| Skill | Statut | Usage recommandé |
| --- | --- | --- |
| `animate` (Emil Kowalski) | Installé | **Une fois par moment fort** (sceau, sortie du carton, retournement) : décider propriétés, ressort, interruption, sortie. Sous-utilisé : les sessions passées l'appliquaient à la page entière. |
| `review-animations` (Emil) | Installé | **Porte de S4** : critique de chaque moment avant de montrer au propriétaire. |
| `emil-design-eng` | Installé | Détails invisibles : cibles, états de pression, retours tactiles. |
| `ui-audit` (extrait d'Impeccable) | Installé | **Porte de S5** : audit accessibilité, performance, mouvement réduit, score par dimension. |
| `mobbin-benchmark` + MCP Mobbin | Installé, MCP présent | Déjà fait le 08/12 pour les patterns (brief section 6). **Plus utile ici** : Mobbin ne montre ni matière ni mouvement. À rouvrir seulement pour le plan 5 (espace invité) si sa structure change. |
| `product-designer` | Installé | Rédiger `criteria.md` et les états (S5). |
| `impeccable` (complet) | **Ajouté le 09/12** | Critique et passes `polish` / `quieter` sur les trois images clés (S1) et le prototype (S4). Ses règles par défaut cèdent à `CLAUDE.md` et `apps/web/DESIGN.md`. |
| `apple-design` (Emil) | **Ajouté le 09/12** | Référence principale du mouvement : ressorts, gestes, interruption, matières. À charger en S3–S4. |
| `gestures`, `interrupt-ui`, `choreograph`, `animation-performance` (Emil) | **Ajoutés le 09/12** | Geste du sceau et du carton au doigt (`gestures`) ; tout interrompre (`interrupt-ui`) ; enchaînement carton réponse → pass (`choreograph`) ; tenir 60/120 i/s (`animation-performance`). |
| `prototype` (Emil, commande `/prototype`) | **Ajouté le 09/12** | Pour toi en S4 : plusieurs versions d'un moment derrière un sélecteur, à comparer sur téléphone. |
| `animation-vocabulary` (Emil) | **Ajouté le 09/12** | Pour toi : nommer un effet vu ailleurs, pour le demander précisément. |
| Plugin **Figma** (`figma-use-motion`, `figma-implement-motion`, `figma-shaders`, `figma-3d-transforms`) | Disponible au catalogue [Certain] | **À ajouter si le propriétaire utilise Figma** : permet à Claude de lire les réglages de mouvement qu'il a validés à l'œil. |
| Plugin **Adobe** (Firefly, détourage, « match style ») | Disponible [Certain] | **À ajouter s'il a Creative Cloud** : détourage des photos d'objets, harmonisation de lumière entre calques. |
| `audit-suite` (contient `web-animation-design`, `make-interfaces-feel-better`) | Disponible [Certain] | Recoupe largement Emil. Pas prioritaire. |
| Codesign, AnimatedWebs, Tweenkit, Social Media Skills | Disponibles | **Non** : impression, modèles génériques, vidéos marketing, guides de prompt. |

---

## 4. Le pipeline recommandé

Sept étapes, **une session Claude par étape au plus**, et une porte de validation du propriétaire entre chaque. Ne jamais enchaîner deux étapes dans une même session.

### S0 · Décisions et collecte (propriétaire seul, ~2 h, pas de session Claude)

- **Entrée** : ce plan, le brief.
- **Fait par le propriétaire** : répondre aux questions de la section 7 ; acheter et photographier les objets (protocole ci-dessous) ; filmer au ralenti (240 i/s) une vraie enveloppe qu'on ouvre et un carton qu'on retourne, posés sur une table : c'est **la référence de mouvement** à laquelle on comparera tout.
- **Sortie** : un dossier `design/guest-invitation/source/` (photos RAW ou PNG 16 bits, vidéos de référence), déposé sur la branche ou dans un Drive partagé.
- **Porte** : les photos existent, la lumière est la même sur toutes.

Protocole photo [Avis] : lumière du jour indirecte ou une seule boîte à lumière, toujours du même côté (en haut à gauche, comme le brief le fixe) ; appareil à la verticale, sur pied ; une prise rasante en plus pour le relief du papier ; une carte grise dans une prise ; papier coton 300 g ou plus, enveloppe doublée, sceau de cire aux initiales, un vrai timbre et un vrai cachet.

### S1 · Planche de direction (Claude + propriétaire, 1 session)

- **Entrée** : les photos de S0.
- **Fait par Claude** : détourer et nettoyer (ImageMagick), tirer une tuile de papier sans jointure, générer 2 ou 3 variantes de doublure et de timbre (génération d'image, si une clé est fournie), composer **trois images fixes** en taille iPhone réelle (1179 × 2556) : enveloppe fermée, carton à plat avec le texte en HTML vivant, pass. Proposer typographie et palette à partir des photos, pas l'inverse.
- **Outil** : ImageMagick, une page HTML statique par image, pas d'animation.
- **Sortie** : `design/guest-invitation/board/` + un lien de prévisualisation.
- **Porte** : le propriétaire ouvre les trois images **sur son iPhone**, en plein écran, luminosité max, et répond oui/non à : « est-ce que ça ressemble à un objet ou à une illustration ? ». Non → retour en S0 (photos) ou S1, pas en S2.

### S2 · Test du film (Claude, avec un rendu fait par un humain)

- **Entrée** : planche validée ; une scène 3D (artiste ou propriétaire) **ou** un clip vidéo généré, **ou** une série de photos image par image.
- **Fait par Claude** : rendre ou recevoir 60 à 90 images ; encoder trois variantes (séquence WebP/AVIF dans un `<canvas>`, vidéo H.264 tout en images-clés, repli image fixe + fondu) ; une page de test isolée qui affiche ce qui compte : première image, poids total, images perdues au frottement.
- **Fait par le propriétaire** : ouvrir la page sur son iPhone (si possible un modèle de 3 ans) en 4G réelle, frotter, enregistrer l'écran, noter les chiffres affichés.
- **Critères (brief section 8)** : première image < 1 s en 4G ; 60 i/s au frottement ; < 2 Mo avant le sceau ; net en 3x.
- **Porte** : **décision film / pas de film**, écrite dans le dépôt. Pas de film → plan 1 en calques photographiques 2.5D (déplacés en `transform`), qui reste mieux que le CSS dessiné.

### S3 · Réglage du mouvement (propriétaire, sur téléphone, intégré à S4)

- Décidé le 09/12 : pas de Figma. Le prototype de S4 a un **panneau de réglage** caché (curseurs raideur, amortissement, seuil de vitesse) pour les trois moments : sceau, sortie du carton, retournement.
- Le propriétaire règle au doigt sur l'iPhone, en comparant à sa vidéo ralentie de S0, et envoie les valeurs (bouton « copier »).
- **Porte** : un tableau de valeurs par moment, validé, figé dans le code ; le panneau est retiré avant S6.

### S4 · Prototype jouable des plans 1 à 4 (Claude, 1 à 2 sessions)

- **Entrée** : assets validés, décision film, valeurs de ressort.
- **Fait par Claude** : un prototype **hors de `apps/web`** (route isolée ou petit projet à part, à décider en question 6), sans base de données, avec des données d'exemple marquées comme telles. Trois moments seulement. Gestes au doigt, interruptibles, mouvement réduit, son et inclinaison derrière le toucher du sceau. Passer `animate` sur chaque moment, puis `review-animations` sur l'ensemble avant de montrer.
- **Revue** : le propriétaire joue le parcours sur iPhone **et** sur Android, enregistre l'écran, commente au time-code (« 0:04, le carton arrive trop vite »).
- **Porte** : trois allers-retours au plus par moment ; si un moment ne passe pas après trois, on le simplifie (fondu) plutôt que de s'acharner.

### S5 · Spec, serveur et espace invité (Claude, sessions squad)

- **Entrée** : prototype validé.
- **Fait par Claude** : `docs/specs/<issue>/criteria.md` et `tests.md` (critères du brief section 14), migration + pgTAP (réservé retenu par le serveur, « peut-être » compte comme venir, second niveau d'adresse), image d'aperçu Open Graph (plan 0), plan 5 en design system v2. Peut passer par la squad (issue labellisée `squad`).
- **Porte** : CI verte ; `ui-audit` sans dimension sous 3/4 [Avis sur le seuil] ; le propriétaire valide l'espace invité sur téléphone.
- La migration n'est **pas** appliquée sans demande du propriétaire (`CLAUDE.md`).

### S6 · Intégration dans `apps/web` et vérification réelle (Claude + propriétaire)

- Remplacer `FairePartEnvelope` par le prototype validé ; tests Playwright `guest-*` en taille téléphone ; `flows.md` ; `e2e-prod/guest.spec.ts` (l'arrivée change).
- **Porte finale** : critère 14 du brief, vérifié à la main sur iPhone Safari et Android Chrome réels, vidéos jointes à la PR.

### Résumé qui fait quoi

| Étape | Claude | Propriétaire | Prestataire |
| --- | --- | --- | --- |
| S0 | — | Décisions, achats, photos, vidéo de référence | — |
| S1 | Détourage, textures, 3 images fixes | Juge sur iPhone | — |
| S2 | Encodage, page de test, mesures | Joue et filme sur iPhone en 4G | Scène 3D si choisie |
| S3 | Lit les valeurs | Règle les ressorts (Figma) ou choisit | — |
| S4 | Prototype, gestes, son | Joue, filme, commente au time-code | — |
| S5 | Spec, migration, tests, espace invité | Valide | — |
| S6 | Intégration, tests, prod | Vérifie sur 2 téléphones | — |

---

## 4 bis. Guide outils pour le propriétaire (voie « je le fais moi-même par IA »)

Principe : **l'IA ne doit jamais inventer la matière seule.** On lui donne tes photos d'objets réels comme référence, on lui fait produire des **images fixes** d'abord (faciles à juger), puis on lui fait **interpoler** le mouvement entre deux images fixes déjà validées. Jamais de texte dans les images : le prénom, les noms et la date restent en HTML vivant.

### Les outils retenus, et pourquoi

| Rôle | Outil principal | Pourquoi celui-là | Coût | Alternative |
| --- | --- | --- | --- | --- |
| Images fixes à partir de tes photos | **Nano Banana Pro** (appli Gemini, mode « Thinking », ou Flow) | Accepte jusqu'à 14 images de référence et garde la cohérence entre images [Certain : blog Google] ; c'est ce qu'il faut pour que l'enveloppe fermée et l'enveloppe ouverte soient « la même » | Inclus dans **Google AI Pro, 19,99 $/mois** [Likely : page Google ; quotas plus hauts qu'en gratuit] | GPT Image 2 (ChatGPT) |
| Objets détourés (sceau, timbre) | **GPT Image 2** (ChatGPT ou API) | Fond transparent possible (en aperçu, inégal selon l'hébergeur) [Likely] ; Nano Banana ne documente pas la transparence [Likely] | ChatGPT Plus, ou ~0,01 à 0,21 $ l'image par API [Likely] | Détourage par Claude (ImageMagick) si fond uni |
| Film : mouvement entre deux images | **Veo 3.1 dans Flow**, mode « première et dernière image » | Supporté en Fast et Quality, 4, 6 ou 8 s, portrait ou paysage ; agrandissement 1080p dans Pro, 4K dans Ultra [Certain : aide Google Flow] | Même abonnement Google AI Pro (crédits) | **Kling 3.0** (image de début et de fin, jusqu'à 15 s, ~0,11 $/s par API) [Likely] ; Runway Gen-4.5 (images-clés) en dernier recours |
| Agrandir à la taille de l'écran | **Krea** (Enhancer) ou **Magnific** | Ajoutent du détail crédible à l'agrandissement ; Krea fait aussi des motifs sans jointure [Likely, sources des vendeurs] | Krea dès ~5 $/mois, Magnific dès ~15 $/mois (annuel) [Likely] | — |
| Sons (sceau, glissement, retournement) | **Ton iPhone** : enregistre les vrais gestes sur les vrais objets | Le son réel est gratuit et toujours plus juste qu'un son synthétisé [Avis] | 0 € | ElevenLabs Sound Effects (dès ~6 $/mois) [Likely] |
| Transmettre les fichiers à Claude | **Google Drive** (un dossier partagé) ou dépôt via GitHub | Le connecteur Google Drive est branché sur cette session [Certain] : Claude lit les fichiers sans que tu les déplaces | 0 € | Upload GitHub dans `design/guest-invitation/source/` |

**Ce que tu as déjà** : ChatGPT Pro (images, détourage avec fond transparent, essai Sora possible). **À ajouter** : Google AI Pro + Krea, un mois, à prolonger si S2 continue.

**Panier minimal** : Google AI Pro (image + film) + Krea. Ajouter ChatGPT Plus seulement si le détourage pose problème, Kling seulement si Veo ne tient pas. Ordre de grandeur : 25 à 60 €/mois pendant 1 à 2 mois [Guessing].

À **ne pas** prendre pour ce projet : Midjourney (pas vérifié qu'il tienne des références d'objets réels aussi bien), Spline, Rive, Jitter, Lottie, v0, Framer (section 2).

### Étape par étape : qui fait quoi, comment

**S0 · Photos et sons (toi, iPhone 16 Pro, ~1 h)**
1. Achète : une enveloppe doublée, un carton coton épais, un kit de cire + cachet aux initiales, un vrai timbre.
2. Photo : réglages → Appareil photo → Formats → **ProRAW** activé. Près d'une fenêtre, lumière indirecte, **toujours venant du haut à gauche**. Téléphone à la verticale au-dessus de la table (pile de livres ou pied). Fond : une table en bois mat ou un lin clair (ce sera « la table »).
3. Prends : enveloppe fermée avec sceau ; enveloppe ouverte, carton à moitié sorti ; carton seul à plat (recto, verso) ; gros plans papier, cire, timbre ; une prise à lumière rasante pour le grain.
4. Vidéo de référence : mode Ralenti en **4K 120 i/s** [Certain : MacRumors] : toi qui ouvres l'enveloppe et retournes le carton.
5. Sons : dictaphone, téléphone à 20 cm : casser le sceau, sortir le carton, le retourner. Plusieurs prises.
6. Dépose tout dans un dossier Drive et donne-moi son nom.

**S1 · Les trois images clés (toi génères, Claude assemble et vérifie)**
1. Dans Gemini (Nano Banana Pro), joins 3 à 6 de tes photos et demande une image verticale, vue de dessus, **même lumière haut gauche**, **sans aucun texte** :
   - A : l'enveloppe fermée, sceau intact, sur la table ;
   - B : le carton seul, posé à plat, face visible vierge (zone de texte vide) ;
   - C : le pass (carton réponse plus petit) sur la table.
   Modèle de consigne : « Photo réaliste vue de dessus, même enveloppe et même papier que les références, lumière douce du jour venant du haut à gauche, ombre de contact nette, table identique à la référence, cadrage vertical, l'objet centré avec de la table autour, aucun texte ni écriture. »
2. Génère 4 à 8 variantes par image ; garde la meilleure ; fais des variantes de **la même** image plutôt que de repartir de zéro (cohérence).
3. Agrandis dans Krea jusqu'à au moins 1206 × 2622 px (écran du 16 Pro, [Likely]).
4. Claude : place le texte en HTML sur B, compose les trois écrans à la taille réelle, publie une prévisualisation. Tu juges **sur ton iPhone** : « objet ou illustration ? ». C'est la porte.

**S2 · Le film (toi génères, Claude découpe et mesure)**
1. Dans Flow : Veo 3.1 **Quality**, « première et dernière image » = **A** (enveloppe fermée) et une image **A'** (enveloppe ouverte, carton sorti, même cadrage) que tu génères en S1 comme A. Format portrait, 6 ou 8 s.
2. Consigne : « Caméra fixe vue de dessus, aucun mouvement de caméra. Le sceau de cire se brise, le rabat s'ouvre, le carton glisse vers le haut hors de l'enveloppe. Aucune main. Lumière constante. » Génère 4 à 8 essais ; agrandis le meilleur en 1080p.
3. Même chose dans Kling 3.0 si Veo déforme le papier.
4. **Comment juger un essai** : regarde-le au quart de la vitesse. Rejette si la texture « bout » (le grain change d'une image à l'autre), si le rabat se déforme comme du tissu, si la lumière change, si l'objet change de taille.
5. Claude : extrait les images (ffmpeg), compare au plan A validé, construit la page de test du frottement, mesure poids et fluidité. Tu testes sur iPhone en 4G. **Décision film / calques 2.5D.**
   - Attention : la vidéo sort en 9:16 (1080 × 1920), l'écran de l'iPhone est plus allongé (~19,5:9). D'où la consigne « table autour de l'objet » : Claude prolonge la table avec une texture fixe en haut et en bas.

**S3 + S4 · Mouvement et prototype (Claude construit, toi règles)**
- Claude code le prototype avec le panneau de curseurs ; tu règles au doigt en regardant ta vidéo ralentie de S0 ; tu ajoutes les sons enregistrés.

### Comment savoir si un outil ne convient pas

Trois essais ratés sur la même consigne = changer d'outil, pas insister. Un échec en S1 (images) ne se rattrape jamais en S2 (film) ni en code.

---

## 5. Ce dont j'ai besoin du propriétaire

1. **Objets et photos** (S0) : papier, enveloppe doublée, kit de cire aux initiales, timbre ; photos selon le protocole ; vidéo au ralenti d'une vraie ouverture.
2. **Temps de revue** : ~30 min par porte, 6 portes, sur iPhone (idéalement un modèle de 3 ans) et un Android. Sans ce temps, le plan ne marche pas.
3. **Choix de la voie du film** et, si 3D, un budget pour un artiste ou du temps Blender à lui.
4. **Clés d'API, seulement si on les utilise** (chacune ajoutée comme secret de l'environnement, jamais collée dans le chat) : génération d'image (OpenAI ou Google, ou passer par sa passerelle Vercel déjà connectée), éventuellement vidéo générée, éventuellement BrowserStack.
5. **Accès réseau** : les hôtes de ces API à autoriser dans l'environnement cloud, au moment où on en a besoin.
6. **Plugins** : Figma s'il l'utilise ; Adobe s'il a Creative Cloud. Copier « impeccable » et « apple-design » dans `.claude/skills/` s'il les a.
7. **Droits** : une police d'écriture manuscrite ou calligraphique sous licence web pour le prénom sur l'enveloppe, si on en change.

---

## 6. Risques et incertitudes

| Risque | Probabilité | Parade |
| --- | --- | --- |
| Les photos du propriétaire n'ont pas une lumière cohérente : le collage se voit | Moyenne [Guessing] | Porte S1 sur iPhone ; refaire les photos plutôt que corriger en code |
| Le film ne tient pas 60 i/s sur un iPhone de 3 ans, ou dépasse 2 Mo | Moyenne [Guessing] | S2 décide ; repli en calques 2.5D prévu dès le départ |
| Le prénom en HTML ne colle pas à la perspective des images du film | Élevée si le texte apparaît pendant le mouvement [Likely] | Ne poser le texte qu'une fois le carton à plat (déjà évoqué dans le brief) |
| Les accessoires du couple multiplient les rendus (couleur × sceau × doublure) | Certaine si on les fait en V1 [Likely] | Repousser les variantes, ou ne varier que les calques 2D (doublure, timbre), pas le film |
| Les allers-retours vidéo propriétaire → Claude sont lents | Élevée [Likely] | Commentaires au time-code ; trois itérations max par moment |
| Rendu Blender sur le conteneur cloud trop lent (CPU, 4 cœurs) | Élevée pour Cycles [Guessing] | Rendu chez l'artiste ou le propriétaire ; Claude ne fait que l'encodage |
| Prix et fonctions des outils (v0, Framer, Rive, Jitter, génération d'image) | — | Chiffres de sources secondaires souvent divergentes ; vérifier la page tarifs avant d'acheter |
| Le jugement « façon Apple » reste subjectif | Certaine | Porte S1 fixe le niveau sur trois images ; tout le reste se compare à elles |

Ce que je ne sais pas : si GPT Image 2 ou Nano Banana Pro rendent un papier coton crédible à 3x sans artefacts ; combien coûte un artiste 3D pour ce plan précis ; si la vidéo générée tient un plan fixe propre sur 90 images ; le contenu des skills « impeccable » et « apple-design ».

---

## 7. Questions à poser au propriétaire avant S0

Réponses reçues le 09/12 : voir section 0 bis. Suite du 09/12 :
- **Téléphones** : iPhone 16 Pro + un Android milieu de gamme d'environ 3 ans (téléphone pro). L'Android couvre à la fois le critère Android du brief et le test « appareil lent » : il passe en premier en S2 et S6. Un vieil iPhone reste facultatif (il attraperait seulement les limites propres à WebKit sur un iPhone moins puissant) ; BrowserStack seulement si un bug n'apparaît que là.
- **Skills** : ajoutés au dépôt le 09/12 : `impeccable` (4.13.1), et d'Emil Kowalski `apple-design`, `gestures`, `interrupt-ui`, `choreograph`, `animation-performance`, `animation-vocabulary`, `prototype` (`.claude/skills/README.md`).
- **Abonnements** : Claude Pro et ChatGPT Pro déjà pris. ChatGPT Pro donne la création d'images (GPT Image 2 non nommé par OpenAI, à vérifier dans l'appli) et un accès vidéo Sora dont la version n'est pas confirmée [Likely : aide OpenAI]. À ajouter pour 1 à 2 mois : **Google AI Pro** (Nano Banana Pro + Veo 3.1 dans Flow) et **Krea**.

Questions initiales (archivées) :

1. **Voie du film** : (a) artiste 3D freelance, (b) toi dans Blender, (c) essai de vidéo générée par IA d'abord, (d) pas de film, calques photographiques seulement ?
2. **Photos** : peux-tu acheter et photographier les objets toi-même (papier, enveloppe doublée, cire aux initiales, timbre), ou faut-il partir de textures générées et accepter le risque ?
3. **Téléphones** : quels modèles exacts as-tu sous la main (iPhone et Android) ? Un iPhone de 3 ans est-il disponible ?
4. **Figma** : l'utilises-tu, avec un siège complet ? Sinon, on règle les ressorts par choix sur téléphone (S3 bis).
5. **Budget** : plafond pour l'artiste 3D, la génération d'image et un éventuel BrowserStack ?
6. **Où vit le prototype de S4** : une route isolée dans `apps/web` derrière un drapeau, ou un petit projet à part hors du dépôt ? (La première réutilise le déploiement Vercel ; la seconde évite les règles de test du dépôt pendant l'exploration.)
7. **Skills** : as-tu « impeccable » et « apple-design » quelque part ? Si oui, où, pour que je les copie ?
8. **Temps de revue** : peux-tu garantir ~30 min par porte, et sous quel délai ?
9. **Questions ouvertes du brief** (section 16) à trancher avant S1 : accessoires du couple en V1 ou plus tard ; lien de groupe avec la même cérémonie ou une version courte.

---

## Sources

- OpenAI, [Accelerating engineering for the physical world](https://openai.com/index/accelerating-engineering-for-the-physical-world/) ; [TechCrunch, GPT-6 Sol et Luna](https://techcrunch.com/2026/09/22/openai-launches-gpt-6-sol-and-luna/) ; [Artificial Analysis, GPT-6.2 Sol](https://artificialanalysis.ai/models/gpt-6-2-sol) ; [Powerdrill, Sol vs Astra](https://powerdrill.ai/blog/gpt-6-2-sol) ; [Remio, Astra en tête d'Image-to-WebDev](https://www.remio.ai/post/gpt-6-astra-image-to-webdev-lead-puts-claude-within-23-points) ; [MindStudio, Astra vs Fable 5.1](https://www.mindstudio.ai/blog/gpt6-astra-vs-claude-fable-51-websites) ; [IBTimes sur GPT-6 Astra](https://www.ibtimes.co.uk/openai-gpt6-astra-ai-design-tool-1818412) ; [Sketchto, usages image et design d'Astra](https://www.sketchto.com/posts/ai-research/gpt-6-astra-use-cases-image-design)
- Vercel, [Updated v0 pricing](https://vercel.com/blog/updated-v0-pricing) ; [UI Bakery sur les prix v0](https://uibakery.io/blog/vercel-v0-pricing-explained-what-you-get-and-how-it-compares) ; [import-claude-design-from-url](https://vercel.com/docs/agent-resources/vercel-mcp/tools/deployments/import-claude-design-from-url) ; [connecteur v0](https://claude.com/marketplace/connectors/v0)
- Figma, [Introducing Figma Motion](https://www.figma.com/blog/introducing-figma-motion/) ; [aide Figma Motion](https://help.figma.com/hc/en-us/articles/39582753756695) ; [forum : export Lottie](https://forum.figma.com/product-updates-3/motion-adds-custom-styles-audio-text-animations-and-lottie-export-58554) ; [forum : ressorts physiques](https://forum.figma.com/product-updates-3/new-figma-motion-updates-physics-based-springs-style-and-lottie-export-previews-59976) ; [Design context everywhere you build (MCP et Make)](https://www.figma.com/blog/design-context-everywhere-you-build/) ; [TechCrunch, Config 2026](https://techcrunch.com/2026/06/24/figma-adds-code-layers-support-for-animations-more-ai-features-in-new-update)
- Framer, [Framer AI](https://framer.com/ai) ; [revue Superdesign](https://www.superdesign.dev/blog/framer-ai-review)
- Claude Design : [dev.to, premier regard](https://dev.to/kalyna_pro/claude-design-first-look-at-anthropics-ai-design-tool-4f48) ; [AICoder, v0 dans Claude Design](https://www.aicoder.com/news/news-20260831-v0-claude-design)
- Rive, [doc tarifs](https://rive.app/docs/account-admin/pricing.md) ; [rive.app/pricing](https://rive.app/pricing)
- Spline, [react-spline](https://www.github.com/splinetool/react-spline) ; [pricing](https://www.spline.design/pricing) ; [Tuts+ sur les performances](https://webdesign.tutsplus.com/how-to-optimize-spline-3d-scenes-for-speed-and-core-web-vitals--cms-108749a)
- Jitter, [pricing](https://jitter.video/pricing) ; [LottieFiles, outils de motion 2026](https://lottiefiles.com/blog/design-guides-and-tips/best-motion-design-tools-ranked-by-use-case)
- Génération d'image : [fal.ai sur GPT Image 2](https://fal.ai/learn/tools/gpt-image-2-review) ; [Segmind, comparatif de prix](https://blog.segmind.com/ai-image-gen-pricing-compared-nano-banana-2-vs-seedream-5-0-vs-gpt-image-2-2026/) ; [Nano Banana Pro vs GPT Image 2](https://www.aifreeapi.com/en/posts/nano-banana-pro-vs-gpt-image-2.md)
- Image → 3D : [3D AI Studio, état 2026](https://3daistudio.com/state-of-ai-3d-generation-2026) ; [Meshy, API image vers 3D](https://www.meshy.ai/th/tutorials/api-quickstart-image-to-3d)
- Blender MCP : [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) ; [sandraschi/blender-mcp](https://github.com/sandraschi/blender-mcp)
- Film par frottement : [Codrops, OPTIKKA, de la vidéo aux séquences d'images](https://tympanus.net/codrops/2025/10/16/creating-smooth-scroll-synchronized-animation-for-optikka-from-html5-video-to-frame-sequences/) ; [muffinman.io, scrubbing vidéo](https://muffinman.io/blog/scrubbing-videos-using-javascript/) ; [scrolly-video](https://www.npmjs.com/package/scrolly-video)
- Safari : [WebKit, scroll-driven animations](https://www.webkit.org/blog/17101/a-guide-to-scroll-driven-animations-with-just-css/) ; [WWDC 2025, session 233](https://developer.apple.com/videos/play/wwdc2025/233/)
- Inclinaison : [MDN, requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static) ; [WebKit bug 269706](https://bugs.webkit.org/show_bug.cgi?id=269706)
- BrowserStack, [Playwright sur iOS réel](https://www.browserstack.com/press/browserstack-becomes-the-first-platform-to-enable-playwright-testing-on-real-ios-devices-with-safari) ; [pricing](https://www.browserstack.com/pricing)
- Outils de génération : [Google Flow, modèles et fonctions](https://support.google.com/flow/answer/16352836) ; [Flow, tarifs](https://labs.google/fx/tools/video-fx/pricing) ; [Google, Nano Banana Pro](https://blog.google/technology/ai/nano-banana-pro/) ; [Kling, tarifs](https://kling.ai/explore/kling_ai_pricing) ; [fal.ai, Kling 3.0](https://fal.ai/models/fal-ai/kling-video/v3/turbo/standard/image-to-video) ; [Runway, tarifs](https://runway.com/en/pricing) ; [Krea, meilleurs agrandisseurs 2026](https://www.krea.ai/blog/best-ai-image-upscalers-in-2026) ; [Magnific](https://magnific.com/ai/image-upscaler) ; [ElevenLabs, coût des effets sonores](https://elevenlabs.io/docs/help-center/product/core-capabilities/sound-effects/how-much-does-it-cost-to-generate-sound-effects.md)
- Vérifié dans cette session : `.claude/skills/`, `apps/web/package.json`, `apps/web/public/faire-part/`, `git log`, `pip index versions bpy`, outils présents (`ffmpeg`, ImageMagick, 4 cœurs, pas de GPU), `ListSkills`, `SearchSkills`, `SearchPlugins`.
