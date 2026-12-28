# Plan complet : « Village de l'équipe »

Gamification temps réel d'une équipe d'agents Claude Code, sous forme de village fantasy.
Ce document est autonome. Avec le dossier qui l'accompagne, il suffit pour reproduire exactement
le même résultat, sans autre contexte. Il est écrit pour être donné tel quel à Claude Code.

---

## 0. Ce qu'on construit

Une équipe de 5 agents de développement (`lead`, `frontend`, `backend`, `testeur`, `reviewer`)
travaille dans Claude Code. Un **mod Claude Code** affiche à côté de la conversation un **village** :

- chaque agent est un **personnage** qui vit dans son **bâtiment** ;
- chaque demande ou PR est un **parchemin 📜** qui traverse le village d'étape en étape ;
- on voit **en direct** qui travaille, sur quel ticket, et à **combien de %** ;
- les agents gagnent de l'**XP**, des **niveaux**, des **titres** et des **badges**, calculés
  automatiquement, avec une progression lente (des mois) ;
- le village suit les **saisons** du calendrier ;
- il y a deux scores séparés : un profil « Travail » (PC pro) et un profil « Maison » (serveur perso).

**Référence visuelle à reproduire : `maquette/village.html`.** Ouvre-la dans un navigateur, sans
rien installer. Elle montre le rendu desktop final (planche des habitants + village + animations).
En cas de doute, la maquette fait foi.

### Contenu du dossier

```
village/                   dans le dépôt de l'équipe
  PLAN-VILLAGE.md          ce document
  README.md                comment utiliser le kit
  maquette/village.html    rendu desktop de référence (statique, données d'exemple)
  maquette/images/         sprites web utilisés par la maquette (à réutiliser dans le mod)
  blender/scripts/         scripts Python Blender qui génèrent tous les modèles
  blender/rendus/          rendus PNG transparents pleine résolution
  blender/modeles/         modèles 3D .glb (pour une future vue three.js rotative)
  blender/animations/      bandes d'animation 8 images des personnages
```

---

## 1. Prérequis

- Claude Code récent (l'API ci-dessous a été constatée sur la **2.1.353**), sur chaque machine.
- Un compte Claude par machine (par exemple entreprise au travail, perso à la maison).
- Optionnel, seulement pour régénérer les modèles : Python 3.11+ et `pip install bpy`
  (Blender 5.3 en module Python). Un GPU n'est pas nécessaire, le rendu Cycles sur CPU prend environ 12 s par bâtiment.

---

## 2. Étape 1 : l'équipe d'agents (racine du dépôt)

1. L'équipe est à la racine de ce dépôt.
2. Sur chaque machine : `./scripts/installer.sh <url-git-du-depot>`, puis `claude` et `/login`.
3. Modifier l'équipe : éditer, **augmenter `version`** dans `plugins/equipe-dev/.claude-plugin/plugin.json`,
   pousser, puis lancer `./scripts/mettre-a-jour.sh` sur chaque machine.

Les agents :

| Agent | Modèle | Rôle | Outils |
|---|---|---|---|
| `lead` | opus | découpe et planifie, ne code pas | Read, Grep, Glob, Bash, WebSearch, WebFetch, TodoWrite |
| `backend` | sonnet | API, BDD, auth, jobs | Read, Edit, Write, Grep, Glob, Bash, TodoWrite |
| `frontend` | sonnet | UI, état, accessibilité | Read, Edit, Write, Grep, Glob, Bash, TodoWrite |
| `testeur` | sonnet | tests manquants + suite | Read, Edit, Write, Grep, Glob, Bash, TodoWrite |
| `reviewer` | opus | relit le diff, classe BLOQUANT / À CORRIGER / SUGGESTION | Read, Grep, Glob, Bash, TodoWrite |

Skills : `/equipe-dev:feature <demande>` (fait tourner toute l'équipe) et `/equipe-dev:passation`
(note `docs/PASSATION.md` pour reprendre sur l'autre machine).

**Nouveauté v0.2.0, nécessaire au village :** chaque agent a l'outil `TodoWrite` et la consigne
« commence par lister tes étapes avec l'outil de liste de tâches et coche chaque étape dès qu'elle est
finie ». C'est ce qui donne le vrai % d'avancement. Si la version de Claude Code nomme l'outil
autrement (par exemple `TaskCreate`/`TaskUpdate`), adapter `tools:` et la consigne.

**Nouveauté v0.3.0, pour le village interactif (§12 bis) :** `/equipe-dev:feature` accepte des clés Jira
(`VIL-51 VIL-52`), nouveaux skills `/equipe-dev:review #57 [--securite]` (relecture d'une PR, rien publié sur GitHub)
et `/equipe-dev:tester <clé | #PR | tout>`.

**Nouveauté v0.4.0 :** `/equipe-dev:parler <clé> <rôle> "<message>"` pour parler à un agent d'un ticket en cours, à venir ou terminé (§12 bis).

**Nouveauté v0.5.0 :** agent `chef` (agent principal de la session, `claude --agent equipe-dev:chef`) et skill `/equipe-dev:ronde` : le Chef surveille Jira et GitHub et distribue le travail tout seul (§12 ter).

**Nouveauté v0.6.0 :** skill `/equipe-dev:decouvrir`, consignes d'intégration et mémoire par projet (`memory: local`) dans chaque agent (§12 quater).

**Nouveauté v0.7.0 :** outils calibrés par agent (Playwright pour Forgeron et Aventurier, Atlassian pour le Chef, language servers, skills de relecture pour le Marchand) et script d'installation complet (§12 quinquies).

**Nouveauté v0.8.0 :** la veille, un script sans IA lancé par `/equipe-dev:service`, surveille Jira et GitHub et ne réveille le Chef que s'il y a du nouveau : 0 token quand rien ne bouge (§12 ter).

**Nouveauté v0.9.0 :** un worktree git par ticket, une file d'attente (`equipe-ticket`), une garde contre les écritures au mauvais endroit, et `/equipe-dev:configurer` pour que n'importe qui adapte l'équipe à son projet, avec Jira, les issues GitHub ou aucune source de tickets (§12 sexies). Les fichiers d'état sont maintenant séparés par projet : `<état>` = `~/.claude/arene/projets/<owner>_<repo>/` (affiché par `equipe-ticket etat`).

---

## 3. Étape 2 : le mod — avant de coder (obligatoire)

1. Charger le skill **`plugin-authoring`**. Il donne le dossier où écrire le mod, le chemin de
   `claude-code.d.ts` et des exemples (`examples/pane.tsx`, `pane-state.d.ts`, `pane.test.tsx`, `tool-call.ts`).
2. Lire `examples/pane.tsx` et `pane-state.d.ts`, qui servent de modèle au panneau.
3. Vérifier par grep dans `claude-code.d.ts` les noms suivants : `'agent.spawn'`, `'agent.report'`, `'tool.call'`,
   `AgentSpawnInput`, `AgentSpawnResult`, `AgentReportInput`, `AgentLoop`, `Pane: {`, `$.store`,
   `$.command.register`, `$.ui.open`, `$.ui.toast`, ainsi que le nom de l'outil de liste de tâches.
4. **Décision de rendu desktop.** Vérifier si le `Pane` desktop accepte du style libre (images,
   `position:absolute`, animations CSS, SVG) ou seulement `Box`/`Text`/`Button`/`Progress`.
   - **Style libre accepté** : le village de la maquette est dessiné directement dans le panneau.
   - **Sinon** : le panneau affiche la **vue grille** (§10) avec un bouton « Ouvrir le village ».
     Ce bouton ouvre `village.html`, une page locale livrée dans le mod et construite à partir de
     `maquette/village.html`. Le mod écrit l'état dans `~/.claude/arene/etat.json` à chaque événement,
     et la page le relit toutes les secondes. C'est un fichier local uniquement, sans serveur.

API constatée (2.1.353) :

| Événement | Ce qu'on en tire |
|---|---|
| `agent.spawn` | `subagentType` (ex. `equipe-dev:backend`), `description`, `prompt`. `await next(e)` renvoie `agentId` → mémoriser `agentId → agent`. |
| `tool.call` | `agentId` (absent dans la boucle principale), `tool` (`Edit`, `Write`, `Bash`, `Read`, `TodoWrite`…) et ses arguments. |
| `agent.report` | `agentId`, `subagentType`, `status` (`completed` / `failed` / `stopped`), `text` (rapport final). |

Ne compter que les `subagentType` qui commencent par `equipe-dev:`, et ignorer tout le reste ainsi que la boucle principale.

---

## 4. Structure du mod

À écrire d'abord dans le dossier de mods indiqué par le skill. Il se recharge à chaud. Quand l'app demande
« Turn on the mods Claude writes in this session? », répondre « Turn them on ».

```
equipe-dev-arene/
  .claude-plugin/plugin.json   { "name": "equipe-dev-arene", "version": "0.1.0",
                                 "description": "Village fantasy temps réel de l'équipe d'agents",
                                 "types": "./types/index.d.ts" }
  hooks/hooks.json             { "modules": ["./register.tsx"] }
  hooks/register.tsx           export const register: Register = (on, options) => { ... }
  hooks/arene.test.tsx         tests (claude plugin test)
  types/index.d.ts             contrat PluginState ($.state)
  assets/                      copie de maquette/images/ (15 PNG)
  village.html                 seulement si le Pane n'accepte pas le style libre (§3.4)
```

Une fois validé, copier le mod dans `plugins/equipe-dev-arene/` et l'ajouter comme 2e entrée de
`.claude-plugin/marketplace.json`. L'installer avec `claude plugin install equipe-dev-arene@urek-dev`
et l'ajouter à `scripts/installer.sh`.

---

## 5. Données

### Persistant : `$.store`, clé unique `arene.profil`, propre à chaque machine

```ts
type AgentNom = 'lead' | 'backend' | 'frontend' | 'testeur' | 'reviewer';
type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';
type Profil = {
  nom: string;                       // "Travail" par défaut, modifiable (/arene profil Maison)
  saison: 'auto' | Saison;           // défaut 'auto'
  quetesAccomplies: number;
  prochainNumero: number;            // pour numéroter les quêtes sans PR
  agents: Record<AgentNom, {
    xp: number; xpDuJour: number; jour: string;   // jour = 'AAAA-MM-JJ' local
    missions: number; echecs: number; serieSansEchec: number;
    bloquantsTrouves: number;        // reviewer
    testsLances: number;             // testeur
    badges: string[];
  }>;
};
```

Le store étant local, le PC pro et le serveur ont chacun leur score. Si le store suit `CLAUDE_CONFIG_DIR`,
un second compte sur la même machine a lui aussi son propre score, ce qui est voulu.

### Session : `$.state`, via `atom`, écrit avec `update($, atom, fn)`

Chaque écriture redessine le panneau, ce qui donne le temps réel.

```ts
type Direct = {
  actifs: Record<string /* agentId */, {
    agent: AgentNom; mission: string; action?: string; depuis: number;
    pourcent: number; estime: boolean; etapes?: { faites: number; total: number };
    tacheEnCours?: string;           // libellé de la tâche en cours de sa liste
    xpEditMission: number; xpTestsMission: number;   // pour les plafonds
  }>;
  tickets: Ticket[];                 // en cours, 6 max affichés
  suivi?: string;                    // id du ticket suivi (défaut : dernier qui a bougé)
  journal: { heure: string; agent: AgentNom; texte: string; xp?: number }[];   // 10 derniers
  dernierGain?: { agent: AgentNom; xp: number; quand: number; type: 'niveau' | 'titre' | 'badge' | 'mission' | 'echec' };
};
type Etape = 'plan' | 'realisation' | 'tests' | 'review' | 'livre';
type Ticket = {
  id: string; numero: string;        // "#42" = n° de PR si connue, sinon n° local
  titre: string;                     // description du spawn, coupée à 30 caractères
  realisateur?: 'backend' | 'frontend';
  detenteur?: AgentNom;              // vide = en route
  versBatiment?: AgentNom;           // si en route
  historique: { etape: Etape; agent: AgentNom; etat: 'fait' | 'encours' | 'avenir' | 'echec' | 'renvoye' }[];
  renvois: number; debut: number;
};
```

---

## 6. Règles de jeu

### Barème XP

| Fait | Qui | XP |
|---|---|---|
| Mission terminée (`completed`) | tous | +50 |
| Mission `failed` ou `stopped` | tous | +5 |
| `Edit` / `Write` | tous | +2, **plafond +20 par mission** |
| `Bash` contenant `pytest`, `make unittest`, `npm test`, `npm run test`, `vitest`, `flake8`, `lint` | l'agent qui lance la commande | +5, **plafond +25 par mission** |
| Point BLOQUANT dans le rapport du reviewer | reviewer | +10 chacun |

**Règle BLOQUANT :** on ne compte que les lignes qui *commencent* par `BLOQUANT`, éventuellement précédé de `-`, `*`,
`**` ou `1.`. On ignore une ligne contenant « aucun », « pas de » ou « rien de » (casse ignorée).

**Plafond journalier :** 400 XP maximum par agent et par jour local. Au-delà, les stats continuent mais sans XP,
et la carte affiche « 🌙 repos mérité ».

### Niveaux et titres

Le niveau n est atteint à `80 × n²` XP cumulés. On démarre au niveau 0, et le niveau maximum est 30
(1 = 80 · 5 = 2 000 · 10 = 8 000 · 15 = 18 000 · 20 = 32 000 · 30 = 72 000 XP). Avec le plafond,
il faut au moins 180 jours pour devenir Légende, environ un an en usage réel.

| Niveaux | Titre | Couleur du cadre de la carte | Objet de palier (badge à côté du nom) |
|---|---|---|---|
| 0-4 | Apprenti | gris `#2a3b5e` | Chef 🪵 · Forgeron 🔨 · Sorcier 🪄 · Aventurier 🎒 · Marchand 🧺 |
| 5-9 | Compagnon | bronze `#b87333` | 📜 · ⛏️ · 📖 · 🏹 · ⚖️ |
| 10-14 | Expert | argent `#b8c2cc` | 🗺️ · 🛡️ · 🔮 · 🧭 · 💎 |
| 15-19 | Maître | or `#f5c542` | 🎖️ · ⚔️ · ⚡ · 🐺 · 🐫 |
| 20-29 | Grand maître | violet `#a78bfa` | 🏰 · 🔥 · 🌌 · 🦅 · ⛵ |
| 30 | Légende | aura ✨ animée | 🐉 · 🌋 · 🌠 · 🐲 · 🏦 |

Le titre s'accorde au personnage : « Expert forgeron », « Maître sorcier », « Chef légendaire »…
Un changement de titre déclenche un toast (« ✨ Le Forgeron devient Maître forgeron et reçoit ⚔️ »),
une ligne au journal et un éclat de la carte pendant 3 s. Un simple niveau déclenche seulement un toast court.

### Badges

| Id | Nom | Condition |
|---|---|---|
| `premiere` | Première mission | 1 mission terminée |
| `dix` | Vétéran | 10 missions |
| `cinquante` | Pilier | 50 missions |
| `chasseur` | Chasseur de bugs | reviewer : 5 BLOQUANT au total |
| `sans-faute` | Sans faute | 5 missions d'affilée sans échec (`failed` remet à 0, `stopped` ne compte pas) |
| `testeur-fou` | Testeur fou | testeur : 25 lancements de tests |

---

## 7. Personnages, bâtiments, couleurs

| Agent | Personnage | Bâtiment | Étape | Couleur | Sprite bâtiment | Sprite perso | Animation de travail |
|---|---|---|---|---|---|---|---|
| `lead` | Le Roi (Chef) | Château (4 tours, donjon, bannières) | 1 · Plan | `#60a5fa` | `chateau.png` | `chef.png` | lève son sceptre d'or |
| `frontend` | Le Forgeron | Forge avec un grand four | 2 · Réalisation | `#f59e42` | `forge.png` | `forgeron.png` | lève et abat son marteau |
| `backend` | Le Sorcier | Arbre enchanté | 2 · Réalisation | `#a78bfa` | `arbre.png` | `sorcier.png` | main tendue, éclat et cristal qui pulsent |
| `testeur` | L'Aventurier (l'ombre) | Arène | 3 · Tests | `#34d399` | `arene.png` | `aventurier.png` | coups de dague |
| `reviewer` | Le Marchand | Grand marché | 4 · Review | `#fbbf24` | `marche.png` | `marchand.png` | tourne les pages de son registre |

Skins v3 (21/12), d'après un dessin de référence : style cubique low-poly, têtes en bloc, yeux en fente lumineux.
Roi en robe rouge, col d'hermine, couronne et sceptre d'or ; Forgeron trapu, barbe rousse tressée, lunettes sur le front,
tablier, marteau et pince ; Sorcier en robe bleue, chapeau pointu, longue barbe, bâton à cristal cyan ; Aventurier tout en
noir, capuche pointue, yeux rouges, cape à doublure rouge, dagues ; Marchand en long manteau bordeaux, gilet ocre, chapeau
à plume rouge, registre rouge et canne. Script : `blender/scripts/persos3.py` (portrait 600 px + 8 images de travail).

## 7 ter. Auras selon le niveau

Chaque personnage a son aura, qui grandit à chaque niveau (taille, éclat, nombre de particules) et gagne une couche
tous les 6 niveaux : lueur au sol (1-6), particules (7-12), motif propre (13-18), deuxième motif (19-24), légendaire (25-30).
- Roi : lumière dorée, étincelles, rayons royaux, halo au-dessus de la tête, colonne de lumière.
- Forgeron : braises, flammes au sol en cercle, anneau de métal en fusion, colonne de feu.
- Sorcier : particules cyan, cercle runique, second cercle inversé et orbes en orbite, colonne violette.
- Aventurier : flaque d'ombre rouge, volutes noires, étincelles rouges, lames d'ombre en orbite, colonne noire.
- Marchand : lueur émeraude, pièces d'or en orbite, éclats verts, anneau émeraude, pluie de pièces.
Rendu en CSS (pas d'image) : `maquette/aura.py` produit le HTML d'une aura pour (perso, niveau). Le niveau vient du profil
de la machine. `prefers-reduced-motion` coupe les animations.

## 7 bis. Le dragon : santé du projet

- Tout va bien : un dragon rouge sombre vole lentement dans le ciel, aller-retour avec un demi-tour incliné à chaque bout.
  Il est présent dans toutes les vues du village (calque CSS `maquette/dragon_ciel.py`, boucle de 46 s, coupé si `prefers-reduced-motion`).
- Bug critique ou prod en panne : il se pose dans la prairie, à droite de l'arbre, et crache du feu, des brasiers et de la fumée
  apparaissent sur les bâtiments, le ciel rougit et un bandeau d'alerte s'affiche en haut à gauche.
- Script : `blender/scripts/dragon.py` (modes vol, virage, alerte, brasier) ; bandes dans `blender/rendus/dragon/`.
- Détection : `hooks/incident.ts`. Bug Jira à la priorité la plus haute, issue GitHub avec un label critique, ou alerte à la main (`/arene alerte`, fichier `alerte.json`).

Phrases d'action, dans le ton du personnage, avec le fichier ou la commande en clair :
- Forgeron + `Edit src/Button.tsx` → « forge src/Button.tsx » ;
- Sorcier + `Edit` → « enchante <fichier> », et + `pytest` → « teste ses sorts (pytest) » ;
- Aventurier + test → « affronte <commande> » ;
- Marchand → « inspecte la marchandise » ;
- Chef → « trace les plans ».

Si une liste de tâches existe, afficher plutôt la tâche en cours (« écrit les tests du modèle »).

---

## 8. Tickets / PR et avancement

- **Quête** = une demande (`/equipe-dev:feature`). Elle commence au spawn de `lead` et se termine quand le `reviewer`
  rend son rapport `completed` sans BLOQUANT. Le ticket part alors en « ✅ Livré », `quetesAccomplies` augmente de 1,
  et le journal reçoit « ✅ Quête accomplie : <titre> (+XP de la quête) ».
- **Ticket** = chaque spawn `backend` ou `frontend` pendant une quête ouverte. Le testeur est rattaché au dernier
  ticket terminé par backend ou frontend, et le reviewer à la quête en cours.
- **Numéro** : quand un `tool.call` Bash contient `gh pr create`, ou qu'un résultat contient une URL `/pull/<n>`,
  le ticket prend le numéro `#<n>`. Sinon il prend `#<prochainNumero>`.
- **Renvoi** : un BLOQUANT renvoie le ticket au réalisateur, ajoute 1 à `renvois` et inscrit au journal
  « 💰 Le Marchand renvoie #42 à l'arbre ». Un `failed` marque le ticket 💥 ; il reste chez l'agent.
- **% d'avancement** :
  1. *Source principale* : `TodoWrite` de l'agent, avec `% = tâches terminées / total` et `estime = false`.
  2. *En arrière-plan* : l'agent n'a pas de liste, il annonce `equipe-ticket etape 1/4 "…"`, lu dans ses commandes Bash.
  3. *Secours* (marqué `~`) : lecture ~10-30 %, écriture ~30-70 %, tests ~70-95 %, rapport 100 %. Le % ne baisse jamais.
  4. `lead`/`reviewer` sans liste : lecture ~10-80 %, puis rapport 100 %.
- **Passage au suivant** : au `completed`, l'anneau passe à 100 %, puis un wagonnet emporte le ticket sur les rails
  jusqu'au bâtiment suivant en environ 1,5 s. Sans animation, il change simplement de bâtiment.

---

## 9. Rendu desktop (PC pro) : à reproduire comme `maquette/village.html`

### Disposition générale (largeur 1120 px)

1. **En-tête** : titre « Village de l'équipe » (Inter 700, 24 px), sous-titre « ❄️ Hiver · profil Travail · vue 3D »,
   et à droite des pastilles de compteurs : « 🟠 N en cours », « 📜 N en route · 🔴 N renvoyé », « ✅ N accomplies », « ⭐ XP ».
2. **Plateau** : bloc de 1080 × 780 px, coins arrondis de 16 px. Fond = **une seule image**, la vallée rendue dans Blender
   (`blender/rendus/vallee.png`, servie en JPEG : `maquette/vallee.jpg`), posée en `0 0 / 1080px 780px`. Le village est au creux
   **rond** d'une montagne (cirque) : prairie verte, voies ferrées entre les bâtiments, crête rocheuse et ciel au fond, collines devant.
   Choix de l'utilisateur : pas d'îles sous les bâtiments, pas de neige (sauf dans le décor d'hiver, depuis la v0.7.0), pas de numéros d'étape, peu de sapins dans le fond de vallée,
   bâtiments espacés pour que toutes les étiquettes se lisent. Rester épuré.
3. **Légende** des tracés.
4. **Carte du ticket suivi** : barre par étape (Plan 100 % → Réalisation 60 % (3/5) → Tests à venir → Review à venir),
   tâche en cours, renvois, et un badge « ↩ renvoyé » si besoin.
5. Sous la carte : **fiche du personnage** cliqué (missions, échecs, série, XP du jour / 400, badges) et
   **journal** des 10 dernières lignes, par exemple `10:42 🗡️ L'Aventurier affronte pytest +5 XP`.

### Plateau : parcours de gauche à droite

Les positions ne se devinent pas : `vallee.py` les calcule et les écrit dans `blender/rendus/vallee.json`
(bâtiments, bouche de la grotte « Livré », calque des ombres, points de chaque chemin, points des effets), en px dans le cadre 1080 × 780.
Le mod lit ce fichier : si on refait le décor, tout se recale tout seul.

| Bâtiment | Position (x, y) | Étape |
|---|---|---|
| Château | (196, 472) | 1 · Plan |
| Forge | (434, 342) | 2 · Réalisation (haut) |
| Arbre enchanté | (385, 603) | 2 · Réalisation (bas) |
| Arène | (581, 469) | 3 · Tests (au centre, entre la forge et l'arbre) |
| Grand marché | (810, 477) | 4 · Review (à droite, sous la grotte) |
| ✅ Livré (grotte contre la montagne, en haut à droite) | bouche (949, 403) | étiquette verte 26 px sous la bouche |

- **Grotte « Livré »** : la roche, l'entrée sombre, les yeux démoniaques (fentes blanches dans une lueur magenta) et les
  torches roses sont dans l'image de fond. Les **bras d'ombre** (noirs à liseré magenta, griffes courtes) et les volutes noires
  sont un calque à part : `rendus/grotte_ombres.png`, bande de 8 images rendue avec la même caméra (le décor y est en
  « holdout », donc il cache les bras là où il faut). Position et taille dans `vallee.json` → `grotte.calque` = [x, y, l, h]
  en px 1080 × 780 ; l'image fait 1,25 × cette taille (rendu 1350 px), on l'affiche à l'échelle avec `background-size`.
  Animation : `steps(8)`, 1,2 s, en boucle. Script : `blender/scripts/grotte2.py` (essai seul : `python grotte2.py <sortie> 8`).
- **Étiquettes** (choix de l'utilisateur, épuré) : **jamais sur un bâtiment**. Sous le bâtiment par défaut (Chef, Sorcier,
  Aventurier) ; Forgeron **en haut à gauche** de la forge, Marchand un peu à droite ; « ✅ Livré » **sur la grotte, au-dessus de l'entrée**.
  Le panneau « Tickets / PR en cours » est **en haut à droite** (sous les boutons « Veille » et « Parler au Chef » en vue interactive).
  Pas de petites pastilles flottantes (ni « #44 … → Forge » ni « renvoyé : BLOQUANT ») : l'état des tickets se lit dans
  l'étiquette de l'agent et dans le panneau « Tickets / PR en cours ».
- **Bâtiments** : ils font partie de l'image de fond (plus de sprites séparés). Un bâtiment actif reçoit un halo
  `radial-gradient(<couleur>55 → transparent)` de 220 × 170 px en `mix-blend-mode: screen`, centré au-dessus de sa position.
- **Tracés** : les rails sont dessinés dans le décor. Le SVG par-dessus colore seulement les rails du ticket suivi (or) et
  ceux d'un renvoi (rouge). Voir « Rails et wagonnets ».
- **Personnage** : 70 × 70 px, posé à (centre − 100, centre − 18). En mission, il joue l'animation de travail
  (bande 8 images, `steps(8)`, 0,9 s). Au repos, il affiche l'image fixe avec une respiration (±2 px, 3 s).
- **Carte de l'agent** sous chaque bâtiment (centre + 58 px, largeur 250) contient :
  - un anneau de progression conique de la couleur de l'agent, avec le % ;
  - « Rôle · Titre niv. N » ;
  - l'action ou la tâche en cours, avec `3/5` ;
  - la pastille du ticket tenu (« 📜 #43 Bouton export ») ou « 💤 au repos · aucun ticket ».
  Le ticket suivi a une pastille dorée (fond `#3a2e0b`, bord `#fbbf24`).
- **Pas de numéros d'étape** (retirés à la demande de l'utilisateur) : les chemins et la carte du ticket suivi suffisent.

### Rails et wagonnets (choix de l'utilisateur)

- **Voies** fixes, dans le décor : Château→Forge, Château→Arbre, Forge→Arène, Arbre→Arène, Arène→Marché, Marché→Livré.
- **Un ticket en route = un wagonnet**, avec sa clé au-dessus (pastille de verre, dorée pour le ticket suivi). Le chargement dit d'où il vient :

| Trajet | Ticket back (Sorcier) | Ticket front (Forgeron) |
|---|---|---|
| Château → Arbre ou Forge | parchemins | parchemins |
| Arbre ou Forge → Arène | potions magiques | armes, armure, bouclier |
| Arène → Marché → Livré | potions magiques | armes, armure, bouclier |

- Le chargement suit l'agent qui a réalisé le ticket. Ticket back **et** front : un wagonnet par partie, avec la même clé
  (validé par l'utilisateur) : un de potions et un d'armes.
- **Quand il roule** : seulement au passage d'une étape à l'autre. Il fait le trajet une fois, puis disparaît dans le bâtiment.
  Dans la maquette il tourne en boucle pour la démonstration. Pendant le travail, le ticket se lit dans l'étiquette de l'agent.
- **Ticket suivi** : les rails deviennent or `#ffc83d` derrière lui et le restent jusqu'à la livraison.
- **Renvoi BLOQUANT** : le wagonnet repart en sens inverse avec le même chargement, un fanion et une lanterne rouges, et la pastille
  « ↩ #42 ». Les rails du retour passent au rouge `#ff5148`, puis s'éteignent quand il est arrivé.
- **Images** : `blender/rendus/wagons/wagon_{parchemins,potions,armes,potions_retour,armes_retour}.png`, bandes de 16 cases de 160 px, une par
  direction (affichées en 84 px). Case = `round(((atan2(-dy/0,53, dx) + 45°) mod 360) / 22,5) mod 16`, dx et dy en px écran.
  Le code de référence est `maquette/rails.py` (voie, wagonnets, parties du décor qui passent devant) ; voyage complet : `maquette/rails.dc.html`.
- **Panneau « Tickets / PR en cours »** en haut à droite, même verre que les étiquettes (290 px, 7 lignes maximum) :
  clé, titre, où il est, mini-barre à la couleur de l'agent et tâches faites/total (« 3/5 », « ~ » = estimé).
  Un clic choisit le ticket suivi, mis en évidence en doré.

### Animations (toutes coupées si `prefers-reduced-motion`)

- Personnages : bandes de travail en mission, respiration au repos.
- Forge : 3 bouffées de fumée qui montent de la cheminée (décalées de 0, 1 et 2 s) et lueur du four qui vacille.
- Arbre : 8 étincelles qui scintillent et halo violet qui respire.
- Arène : flammes des 2 torches de l'entrée.
- Marché : 3 gouttes à la fontaine.
- Château : fenêtres du donjon qui vacillent doucement.
- Rails : wagonnets qui roulent et rails qui se dorent derrière le ticket suivi (sans animation : pas de wagonnet, les rails gardent leur couleur).

Les effets sont des calques posés sur le sprite fixe, à des positions calculées depuis les coordonnées 3D
du script Blender. En unités monde × (largeur / ortho) :
- décalage à droite = `(x + y) × 0,707` ;
- décalage vers le bas = `0,375·x − 0,375·y − 0,848·z`.

| Effet | Coordonnées monde (x, y, z) |
|---|---|
| Cheminée de la forge | (2.1, 1.0, 7.0) |
| Four | (2.65, −0.45, 1.15) |
| Feuillage de l'arbre | (0, 0.6, 5), rayon 1,6–2,8 |
| Torches de l'arène | (±0.9, −4.7, 1.65) |
| Fontaine | (0, 0.3, 1.9) |
| Fenêtres du donjon | x ∈ {−0.6, 0, 0.6}, y = −0.95, z ∈ {1.6, 3.2} |

---

## 10. Rendu terminal (serveur maison)

Pas d'image ni d'animation. Une grille 3 × 3 de `Box`, avec le Château au centre et les quatre autres
bâtiments aux coins (Forge, Arbre, Arène, Marché).

- Chaque case montre :
  - le nom du bâtiment ;
  - « emoji + objet de palier + Titre » ;
  - `niv. N ███░░ 60 %` ;
  - l'action, ou « 💤 au repos ».
- Un agent en mission a un cadre épais de sa couleur, avec 📜 et le numéro de ticket.
- Sous la grille :
  - le tableau des quêtes, une ligne par ticket (3 maximum), par exemple `📜 #42 Fix auth 👑✓ → 🧙⏳ 60 % → 🗡️· → 💰·  25 min`.
    Légende : `✓` fait, `⏳` en cours, `·` à venir, `↩n` renvois, `💥` échec ;
  - le journal.

Ce sont les mêmes données et le même code de calcul que sur desktop. Seul le rendu change, selon `e.surface`.

---

## 11. Saisons

Calculées sur la date de la machine (hémisphère nord) à `session.start` et à chaque ouverture du panneau :

| Saison | Dates | Décor | Couleur d'accent |
|---|---|---|---|
| Printemps | 20 mars → 20 juin | 🌸 🌱 🐝 | vert tendre |
| Été | 21 juin → 21 sept | 🌻 ☀️ 🌾 | or |
| Automne | 22 sept → 20 déc | 🍂 🍄 🎃 | roux |
| Hiver | 21 déc → 19 mars | ❄️ 🌲 ⛄ | bleu glacé |

- La saison change le sous-titre (« ❄️ Hiver »), la couleur d'accent, les décors emoji du plateau et de la
  grille terminal, et ajoute une phrase d'ambiance au journal, une fois par quête au maximum
  (« ❄️ Le Forgeron forge au coin du feu »).
- Elle ne change ni les personnages, ni les tickets, ni les XP.
- Les rendus Blender fournis sont en version **hiver** (neige). Pour avoir les quatre versions, ajouter un paramètre
  `saison` à `lib.plateau()` et `lib.pine()` : neige seulement en hiver, fleurs roses en printemps, herbe plus jaune
  en été, feuilles orange en automne. Régénérer ensuite les 5 bâtiments par saison (`<batiment>_<saison>.png`).
  En attendant, on garde la version hiver toute l'année.
- `/arene saison <printemps|ete|automne|hiver|auto>` force une saison.

---

## 12. Commandes

Enregistrées dans `session.start` via `$.command.register` et traitées par `command.run` :

| Commande | Effet |
|---|---|
| `/arene` | ouvrir le panneau (il s'ouvre aussi tout seul au premier spawn `equipe-dev:` de la session) |
| `/arene profil <nom>` | renommer le profil de la machine |
| `/arene saison <…>` | forcer la saison ou revenir au calendrier |
| `/arene suivre <clé>` | choisir le ticket suivi (ex. `VIL-51`) |
| `/arene sync` | relire les tickets Jira et les PR GitHub (§12 bis) |
| `/arene reset` puis `/arene reset oui` | remise à zéro, avec confirmation |

---

## 12 bis. Utilisation et village interactif

Maquette de référence : `maquette/village-interactif-apercu.png` et sa source `maquette/village-interactif.dc.html` (planche « Village interactif · fenêtres en verre » du canvas).
La planche « Village interactif : menus » ne sert plus que de liste des actions.

### Fenêtres intégrées au village, style verre

- **Une seule police partout : Inter** (400, 500, 600, 700), titres compris ; les commandes affichées aussi (pas de police à chasse fixe).
  Seule exception : la vue terminal (§10), qui utilise forcément la police du terminal.

- Les menus s'ouvrent **dans la vue du village**, en surimpression à côté du bâtiment cliqué, avec une petite pointe vers lui.
  Pas de fenêtre séparée. Le village reste visible et animé derrière.
- Zones cliquables : chaque bâtiment avec son personnage (≈ 210 × 190 px autour du bâtiment), et chaque parchemin
  (liste en bas à gauche ou parchemin sur la carte). Au survol, halo bleu doux sous le bâtiment. Clic à côté ou ✕ = fermer.
  Une seule fenêtre ouverte à la fois.
- Placement : Chef → à droite du château ; Forgeron et Sorcier → à droite de leur bâtiment ; Aventurier et Marchand → à gauche ;
  parchemin → au-dessus de la liste des tickets.
- **Style verre (glassmorphism)**, appliqué à toutes les fenêtres, à la liste des tickets, aux étiquettes et aux bandeaux :
  ```css
  .glass{background:linear-gradient(140deg,rgba(255,255,255,.17),rgba(255,255,255,.04) 55%,rgba(255,255,255,.08)),rgba(12,20,40,.52);
    backdrop-filter:blur(20px) saturate(170%);border:1px solid rgba(255,255,255,.24);border-radius:20px;
    box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.38)}
  ```
  Lignes de liste : fond blanc à 6 %, coche et bord bleu clair quand elles sont choisies. Bouton principal : verre teinté bleu.
  Étiquettes des personnages (style A « verre », choisi le 22/12, `maquette/etiquette.py`) : verre dépoli comme les
  fenêtres, anneau = avancement global de l'agent, puis une ligne par ticket (clé, titre, mini-barre, tâches faites « 2/5 »).
  Un agent peut avoir plusieurs tickets en même temps : 2 lignes affichées au plus, puis « +N autres ». L'avancement
  s'écrit en tâches faites / total de sa liste ; « ~ » = estimation tant que l'agent n'a pas écrit sa liste.
- Ouverture : petite apparition de 0,18 s, coupée si l'utilisateur a demandé moins d'animations.
- Après l'envoi : bandeau en verre en haut au centre (« ✅ Quête lancée : VIL-51, VIL-52… »), fermé par ✕.
- Si le `Pane` n'accepte pas `backdrop-filter` (voir §3), le même rendu se fait dans `village.html`, sinon un fond
  `rgba(20,30,55,.85)` sans flou sert de repli.

### Utilisation (choix retenus)

1. **Ouverture** : le panneau s'ouvre tout seul au premier spawn `equipe-dev:` de la session, et `/arene` le rouvre.
2. **Ticket suivi par défaut** : le plus récent qui est en cours. Un clic sur un autre parchemin le suit à la place (`/arene suivre`).
3. **Interactif** : un clic sur un personnage ou un parchemin ouvre un menu (détail plus bas).
4. **Notifications** (toasts) seulement pour : ticket livré, point BLOQUANT (renvoi), passage de niveau ou de titre, badge gagné.
5. **Historique** : un onglet « Chroniques » liste les quêtes terminées (tickets, PR, XP gagnés), gardé dans `$.store`.
6. **Clic sur un bâtiment** : même menu que son personnage.

### Sources de données

- **Tickets : le Jira du projet.** Clés Jira partout (ex. `VIL-51`) à la place des `#n` de ticket. Les PR gardent `#n`.
- **PR : le dépôt GitHub du projet.**

Configuration du projet, commitée dans le dépôt, **sans aucun secret** : `.claude/arene.json`

```json
{
  "jira":   { "site": "https://<espace>.atlassian.net", "projet": "VIL",
              "jql": "project = VIL AND statusCategory != Done AND sprint in openSprints() ORDER BY rank" },
  "github": { "depot": "<owner>/<repo>" }
}
```

Secrets, propres à chaque machine (PC pro = Jira de l'entreprise, serveur maison = Jira perso), jamais dans le dépôt :
variables d'environnement `JIRA_EMAIL` et `JIRA_API_TOKEN` (jeton créé sur id.atlassian.com),
ou `~/.claude/arene/secrets.json` en droits 600. GitHub passe par `gh` déjà connecté sur la machine.

Requêtes :

| Quoi | Requête | Champs gardés |
|---|---|---|
| Tickets Jira | `GET {site}/rest/api/3/search/jql?jql=…&fields=summary,issuetype,status,priority,assignee&maxResults=50` (auth Basic email:jeton, pagination par `nextPageToken`) | clé, titre, type, statut, priorité |
| PR GitHub | `gh pr list --repo <depot> --state open --json number,title,author,headRefName,isDraft,statusCheckRollup,reviewDecision` | n°, titre, auteur, branche, CI ✓/✗, brouillon |

- Rafraîchissement : à l'ouverture d'un menu si le cache a plus de 2 minutes, et par un bouton ⟳. Cache dans `<état>/sources.json`.
- Hors ligne ou jeton absent : le menu affiche le dernier cache avec sa date, ou le message « Jira non configuré : voir .claude/arene.json ».
  Le reste du village marche sans Jira.
- Le village **lit seulement** Jira et GitHub. Il ne change aucun statut Jira et ne publie rien sur GitHub.
- Auteur de la PR : si sa branche vient d'une quête, afficher le personnage (Forgeron, Sorcier), sinon « externe ».

### Menus

| Clic sur | Menu | Commande envoyée |
|---|---|---|
| Chef / château | Fenêtre à **onglets façon navigateur** (voir « Fenêtre du Chef » plus bas). Page 1 **💬 Discussion** : deux menus déroulants en en-tête pour choisir le sujet (🎟️ fil général ou un ticket Jira, 🔎 une PR GitHub), puis la conversation avec le Chef. Page 2 **🔭 Veille** : résultat du script. Page 3 **📚 Projet** | message au Chef ; bouton contextuel : `/equipe-dev:feature VIL-52`, `/equipe-dev:review #56`, valider = « go » |
| Marchand / marché | **PR à inspecter** : PR ouvertes à cocher, avec CI. Choix « Relecture complète / Seulement sécurité et bugs » | `/equipe-dev:review #57 [--securite]` |
| Forgeron, Sorcier | Confier un ticket directement, voir les fichiers modifiés, voir sa liste de tâches | `/equipe-dev:feature VIL-48` (consigne « frontend seul » / « backend seul ») |
| Aventurier / arène | Tester le ticket en cours, une PR, ou toute la suite | `/equipe-dev:tester VIL-51` · `#57` · `tout` |
| Personnage (tous) | 💬 Parler : discussion par ticket (voir plus bas) | `/equipe-dev:parler VIL-42 sorcier "…"` |
| Parchemin | Parler à l'agent du ticket, suivre, ouvrir le ticket dans Jira ou la PR sur GitHub (lien navigateur), envoyer en review, renvoyer au réalisateur | `/arene suivre VIL-51`, `/equipe-dev:review #57` |

Règles :
- chaque action affiche la commande exacte et demande une confirmation avant l'envoi ; « Annuler » ne fait rien ;
- après l'envoi, bandeau « ✅ Quête lancée : VIL-51, VIL-52… » et les parchemins apparaissent au château ;
- pas d'action pendant qu'une quête tourne sur le même ticket (bouton grisé avec la raison).

### Parler à un agent, ticket par ticket

Chaque fenêtre de personnage a un bouton **💬 Parler**, et chaque parchemin a « 💬 Parler à <agent> de ce ticket ».
La fenêtre de discussion (même style verre, près du bâtiment) a un onglet par ticket de cet agent,
avec une pastille de couleur : **en cours** (bleu), **à venir** (or), **terminé** (vert).
Chaque fil (agent + ticket) est gardé dans `$.store` et rechargé à la réouverture. La réponse de l'agent s'affiche
aussi en petite bulle au-dessus du personnage pendant 6 s.

Ce que fait l'envoi (commande `/equipe-dev:parler <clé> <rôle> "<message>"`, skill `parler` de dev-team v0.4.0) :

| Ticket | Mécanisme Claude Code | Ce que voit l'utilisateur |
|---|---|---|
| **En cours** | `SendMessage` à l'`agentId` de l'agent qui travaille : il le lit comme une consigne en cours de route. On peut aussi taper directement dans le transcript de l'agent dans le panneau des sous-agents de Claude Code. | « En direct : il lit ton message entre deux étapes » |
| **Terminé** | Même session et transcript encore là : `SendMessage` à son `agentId`, l'agent reprend avec **toute sa mémoire** (transcripts dans `~/.claude/projects/<projet>/<session>/subagents/`, effacés après `cleanupPeriodDays`, 30 jours par défaut). Sinon : nouvel agent du même rôle avec une fiche du ticket (Jira, plan, rapport, fichiers, PR, PASSATION). | « Reprise avec toute sa mémoire » ou « Reprise sur résumé » |
| **À venir** | Pas encore d'agent : le message devient une **consigne** du ticket (`<état>/consignes.json`), donnée à l'agent par `/equipe-dev:feature` au lancement. Une question (« comment tu comptes faire ? ») lance l'agent en **lecture seule** pour répondre. | « Pas encore lancé : ton message devient une consigne » |

Données à garder dans le mod pour ça : `<état>/agents.json` = pour chaque ticket et chaque rôle,
`agentId`, `statut`, `session`, `date` (rempli par `agent.spawn` et `agent.report`). Le texte des réponses vient de
`agent.report` (et du résultat de `SendMessage`).

À vérifier avant de coder : la version de Claude Code a l'outil `SendMessage` (v2.1.304 ou plus récent pour une reprise fiable
juste après la fin d'un agent). Sans `SendMessage`, « en cours » devient « consigne remise à l'agent à sa prochaine étape »
via le Chef, et « terminé » passe toujours par la reprise sur résumé.

Limites : un agent arrêté à la main (x dans `/tasks`) ne peut plus être repris ; une correction demandée à un agent
terminé se fait sur la branche du ticket et rien n'est poussé sans le go de l'utilisateur.

### À vérifier dans `claude-code.d.ts` avant de coder (en plus du §3)

1. **Envoyer une commande** dans la conversation depuis le panneau (ex. une API du genre `$.prompt.submit` / `$.input.set`).
   Sinon, le bouton copie la commande et l'affiche : « Colle-la dans la conversation ».
2. **Réseau / shell depuis le mod** (`fetch`, exécution de `gh`). Sinon, `/arene sync` demande à Claude de lancer
   `scripts/sync-sources.sh` (fourni dans le mod) qui écrit `<état>/sources.json`, et le panneau relit ce fichier.
3. **Éléments cliquables et champs** dans le `Pane` (boutons, cases, champ texte). Sinon, menus dans `village.html` (§3 point 4),
   qui écrit l'action choisie dans `~/.claude/arene/action.json`, lue par le mod.

Tests à ajouter (§15) : la sélection VIL-51 + VIL-52 produit `/equipe-dev:feature VIL-51 VIL-52` ; la PR #57 en mode sécurité produit
`/equipe-dev:review #57 --securite` ; sans jeton Jira, le menu du Chef affiche le message de configuration sans erreur ;
une réponse Jira simulée donne 4 tickets avec clé, titre et type.

---

## 12 ter. Chef autonome : la ronde

**Principe** : l'utilisateur ne parle qu'au Chef (sauf s'il choisit d'écrire à un autre agent, §12 bis). Le Chef surveille
Jira et GitHub en continu, planifie ce qui est nouveau et distribue le travail au Forgeron, au Sorcier, à l'Aventurier et au Marchand.

### Comment ça tourne dans Claude Code : la veille sans IA (v0.8.0)

Pour économiser les tokens, ce n'est **pas** le Chef qui vérifie Jira et GitHub en boucle : c'est un petit script sans IA,
la **veille** (`scripts/veille.sh` du plugin). Il ne réveille le Chef que s'il y a du nouveau.

- **La veille** est un *moniteur* du plugin (`monitors/monitors.json`, `"when": "on-skill-invoke:service"`) : Claude Code le lance
  en arrière-plan quand le Chef prend son service, et chaque ligne qu'il écrit arrive au Chef comme une notification.
  - Toutes les 120 s (`ronde.veille_secondes`), elle interroge Jira (API REST `/rest/api/3/search/jql`, JQL `ronde.jql`)
    et GitHub (`gh api repos/<dépôt>/pulls`). Aucun appel à l'IA : **0 token quand rien ne bouge**.
  - Elle retient ce qu'elle a déjà vu dans `<état>/veille-vu.json` (premier passage silencieux = état de départ).
  - S'il y a du nouveau (ticket, PR où ta relecture est demandée, autre PR externe à relire, PR de l'équipe qui a bougé : relecture, commentaire, CI), elle écrit une seule ligne :
    `VEILLE 2 nouveauté(s) : ticket VIL-53 «Export PDF» · PR #58 «Doc» de lea à relire → lance /equipe-dev:ronde`.
  - En cas d'erreur, une seule ligne `VEILLE problème : Jira|GitHub`, puis silence jusqu'au retour à la normale.
  - Elle respecte la pause (`~/.claude/arene/pause` pour toute la machine, `<état>/pause` pour un projet) et les horaires de la machine, et écrit son état dans `<état>/veille.json` (lu par le village).
- **La session du Chef** : `claude --agent equipe-dev:chef "/equipe-dev:service"`. Le skill `service` démarre la veille,
  vérifie les prérequis (jq, gh, jeton Jira), fait une première ronde complète puis attend. Le Chef ne boucle jamais lui-même :
  il ne travaille que sur les lignes `VEILLE …` et sur ce que l'utilisateur lui écrit.
  Les sous-agents (Forgeron, Sorcier…) sont lancés par le Chef, donc le village les voit avec les mêmes hooks qu'avant.
- **Serveur maison** : `claude --bg --name chef --agent equipe-dev:chef "/equipe-dev:service"`.
  `claude attach chef` pour lui parler dans le terminal, `claude logs chef` pour voir ce qu'il fait.
- **PC du travail** : la même commande dans le terminal, ou une session dans l'onglet Code de Claude Desktop avec l'agent `chef`, puis `/equipe-dev:service`.
- **Jeton Jira de la veille** : le script n'a pas accès à la connexion OAuth du Chef (connecteur Atlassian). Il lit `JIRA_EMAIL` et
  `JIRA_API_TOKEN` dans l'environnement, sinon `~/.claude/arene/secrets.json` (`chmod 600`, exemple `plugins/equipe-dev/modeles/secrets.exemple.json`).
  Jamais dans le dépôt. Sans jeton, la veille ne surveille que GitHub et le signale une fois.
- **Secours** si les moniteurs ne sont pas disponibles (mode `-p`, politique de l'entreprise) : `/loop 15m /equipe-dev:ronde`.
  Ça marche, mais chaque passage coûte des tokens même quand rien ne change : à éviter.
- Plus tard, si on veut réagir à l'instant (PR ouverte → Marchand) : GitHub Actions ou « Channels » de Claude Code. Pas nécessaire pour la v1.

### Consommation de tokens

- Le **mod du village** (panneau, XP, rendu) ne fait aucun appel à l'IA : il lit les événements et des fichiers JSON. 0 token.
- La **veille** : 0 token.
- Le **Chef** ne consomme que lorsqu'il est réveillé (nouveauté ou message de l'utilisateur), puis les agents qu'il lance pour le travail lui-même.
- Avec l'ancienne boucle `/loop 5m`, une journée de 9 h faisait environ 108 rondes, presque toutes pour « rien de nouveau ».

### Ce que fait une ronde (`/equipe-dev:ronde`)

Lancée par une ligne `VEILLE …` (elle ne traite alors que les éléments cités), par `service` au démarrage ou à la demande.

1. Garde-fous : pause, horaires de la machine, plafond du jour → sinon rien.
2. Jira : tickets de la JQL `ronde.jql` pas encore vus.
3. GitHub : PR où ta relecture est demandée, même avec `github.relire_autres: false` ; autres PR externes à relire ; PR de l'équipe avec nouveau commentaire de relecture ou CI rouge.
4. Décision : nouveau ticket → plan (à valider si données, sécurité, dépendances ou plus de 5 tâches, sinon lancé direct) ;
   PR externe → Marchand ; retour de relecture / CI rouge → agent qui a fait la PR. Le reste attend la ronde suivante.
5. Compte rendu : `<état>/ronde.json` et `journal.json` (lus par le village) ; message de 2 à 4 lignes seulement s'il y a du nouveau.

### Réglages par défaut (modifiables)

Dans `.claude/arene.json` (section `ronde`, exemple dans `plugins/equipe-dev/modeles/arene.json`) et `~/.claude/arene/machine.json` (exemple dans `plugins/equipe-dev/modeles/machine.json`) :

| Réglage | Par défaut |
|---|---|
| Veille | toutes les 120 s, sans IA (`ronde.veille_secondes`) |
| Horaires | PC du travail : lun-ven 9h-18h · serveur maison : sam-dim 10h-20h |
| Plafond | 5 nouveaux tickets par jour, 2 quêtes en parallèle |
| Validation | plan à valider si données, sécurité, dépendances ou plus de 5 tâches |
| GitHub | PR en brouillon, jamais de merge, jamais de suppression de branche distante |
| Jira | lecture seule (`jira.ecrire: true` pour passer les tickets en « En cours » / « En revue » et commenter le lien de la PR) |

Ces valeurs sont des propositions : l'utilisateur ne les a pas encore confirmées.

### Dans le village

- Étiquette du Chef : « 🔭 de garde · veille Jira + GitHub » ; en haut à droite, une pastille en verre « 🔭 Veille active · vérifié il y a 40 s »
  (clic = page Veille) et un bouton **💬 Parler au Chef**, toujours visible.
- **Fenêtre du Chef, onglets façon navigateur** (demandé par l'utilisateur) : rangée d'onglets en haut de la fenêtre en verre,
  l'onglet actif se fond dans la page (pas de trait dessous), les autres sont plus sombres. Le menu déroulant ouvert est plus opaque
  que la fenêtre pour rester lisible.
  - **💬 Discussion** (page par défaut, la plus utilisée) : c'est la conversation avec le Chef, rien d'autre ne s'empile au-dessus.
    En-tête : deux menus déroulants côte à côte qui choisissent **le sujet** de la conversation (un seul à la fois) :
    « 🎟️ Fil général / VIL-48 · Mode sombre ▾ » (groupes : fil général, tickets suivis avec leur statut, nouveaux dans Jira via `ronde.jql`)
    et « 🔎 Review / PR #56 · Endpoint /tasks ▾ » (PR ouvertes, auteur, état). Le fil change avec le sujet (un fil par ticket ou PR).
    Une seule ligne d'action apparaît au-dessus de la saisie quand le sujet le demande : « ▶ Lancer la quête VIL-52 » (nouveau ticket),
    « 🔎 Envoyer #56 au Marchand » (PR pas encore relue), « ✓ Valider le plan » (plan en attente). Sinon, on écrit simplement au Chef.
    Le bouton « 💬 Parler au Chef » du village ouvre cette page. Pas de cases à cocher ni de liste des éléments choisis (trop chargé, retour utilisateur).
  - **🔭 Veille** (point vert si active, orange si problème) : état et bouton ⏸ / ▶, prochain passage, une carte par source
    (Jira, GitHub : OK ou erreur, nombre suivi, nouveautés), la dernière ligne `VEILLE …` envoyée au Chef avec l'heure,
    « Ce que le Chef en a fait » (journal), passages sans nouveauté regroupés, et en pied : tokens de la veille (0), réveils du Chef, plafond du jour.
    Données : `<état>/veille.json`, réécrit par le script à chaque passage (`etat`, `derniere`, `intervalle`,
    `jira {etat, suivis}`, `github {etat, prs_ouvertes}`, `derniere_ligne {texte, heure}`, `passages_sans_nouveaute`, `tokens: 0`),
    et `journal.json` (écrit par la ronde).
  - **📚 Projet** : inchangé (§12 quater).
- Discussion avec le Chef : un fil **Équipe · général** en premier (comptes rendus de ronde, consignes générales),
  puis un onglet par ticket. Les messages du fil Équipe vont directement dans la session du Chef.
- Maquettes : `maquette/village-chef-apercu.png` (discussion), `maquette/village-chef-menu-apercu.png` (menu sujet ouvert), `maquette/village-chef-veille-apercu.png` (veille).

---

## 12 quater. S'adapter à chaque projet : contexte, règles, leçons

But : chaque agent travaille comme les gens du projet (stack, conventions, commandes), et s'améliore avec les retours.

**1. Ce que Claude Code charge déjà pour chaque agent** : CLAUDE.md (toute la hiérarchie), AGENTS.md, CLAUDE.local.md et
`.claude/rules/*.md`. Une règle avec un champ `paths:` (ex. `paths: ["src/api/**/*.py"]`) n'est chargée que quand l'agent
touche ces fichiers : c'est ce qui donne des règles par rôle.

**2. Découverte du projet par le Chef** (`/equipe-dev:decouvrir`, lancée par la ronde à l'arrivée sur un dépôt ou quand un fichier
clé change : dépendances, lint, tests, CI, CLAUDE.md) :
- lit l'existant sans le contredire ; observe stack, commandes, architecture, style (3-4 fichiers récents par type), format des commits et des PR ;
- écrit `equipe-projet.md`, `equipe-frontend.md`, `equipe-backend.md`, `equipe-tests.md`, `equipe-review.md` (courts, exemples `chemin:ligne`) ;
- emplacement (`contexte.emplacement` dans `.claude/arene.json`) :
  - `local` (défaut, conseillé au travail) : dans `~/.claude/rules/projets/<dépôt>/`, importés par un `CLAUDE.local.md` exclu de Git : rien pour les collègues ;
  - `depot` : dans `.claude/rules/` du dépôt, proposés en PR brouillon, jamais poussés sans accord ;
- résume en 5-6 lignes dans le fil Équipe, et signale ce qui manque (pas de tests, pas de lint) au lieu de l'inventer.

**3. Consignes d'intégration dans chaque agent** (dev-team v0.6.0) : imiter 2-3 fichiers voisins, réutiliser l'existant,
aucune nouvelle dépendance sans accord, lancer lint / format / tests du projet, commits et PR au format du dépôt.

**4. Mémoire par agent et par projet** : `memory: local` dans chaque agent → dossier `.claude/agent-memory-local/<agent>/`
(propre à la machine, exclu de Git). L'agent y note une leçon seulement s'il a été corrigé (relecture, CI, utilisateur) ou a découvert
une convention non écrite. Le Chef relit les mémoires toutes les 10 rondes : une leçon vue 2 fois devient une règle proposée.
Le Marchand n'écrit que dans sa mémoire.

**5. Dans le village** : onglet **📚 Projet** du Chef (stack, règles par rôle, dernières leçons, bouton ⟳ Redécouvrir) et une ligne
« 📚 n règles · n leçons · dernière : … » dans la fenêtre de chaque agent. Maquette : `maquette/village-projet-apercu.png`.

Changer de projet = changer de dépôt : règles, mémoires et contexte suivent automatiquement le dépôt ouvert.

---

## 12 quinquies. Outils de chaque agent (validé par l'utilisateur)

| Agent | Indispensable | Optionnel |
|---|---|---|
| 👑 Chef (`chef`) | `gh` ; connecteur **Atlassian** (`atlassian`, OAuth) ; skills `ronde`, `decouvrir`, `feature`, `parler` ; skill `service` (lance la veille) ; `Agent`, `SendMessage`, `CronCreate/List/Delete` (secours `/loop` seulement) | Confluence (même connecteur) pour lire les specs |
| ⚒️ Forgeron (`frontend`) | language server de la stack (ex. `typescript-lsp`) ; **Playwright** (MCP, navigateur sans écran) | `frontend-design` (nouvelle UI seulement), Figma, Context7 |
| 🧙 Sorcier (`backend`) | language server de la stack (ex. `pyright-lsp`) | serveur MCP de base **en lecture seule**, Sentry, Context7 |
| 🗡️ Aventurier (`testeur`) | commandes de test du projet ; **Playwright** pour le bout en bout | rapport de couverture |
| 💰 Marchand (`reviewer`) | skills intégrés `/code-review` et `/security-review` ; `gh` en lecture | `pr-review-toolkit`, `security-guidance` |

Principes :
- **Le minimum par agent** : chaque agent a une liste `tools:` explicite. Playwright est déclaré dans le `.mcp.json` du plugin
  (serveur `npx @playwright/mcp@latest --headless --isolated`) et seuls `frontend` et `testeur` ont `mcp__plugin_equipe-dev_playwright`
  dans leurs outils. Attention : dans un agent **de plugin**, Claude Code ignore les champs `mcpServers`, `hooks`, `permissionMode`
  et `initialPrompt` (d'où le `.mcp.json` et le lancement du service par la ligne de commande).
  Le connecteur Atlassian est ajouté au niveau utilisateur et seul le Chef a `mcp__atlassian` dans ses outils.
- **Language server choisi par projet** : à la découverte, le Chef vérifie que celui de la stack est installé et propose la commande sinon.
- **Installation** (une fois par machine) : `./scripts/installer.sh <url-du-dépôt> --lsp typescript,python [--options frontend-design,pr-review-toolkit,…]`
  installe l'équipe, ajoute le connecteur Atlassian, le navigateur de Playwright, les language servers (plugin officiel + binaire) et les options.
  Puis, dans Claude Code : `/mcp` → connecter `atlassian` (une fois par machine, compte de l'entreprise au travail, compte perso à la maison).
- Au travail, vérifier que la politique de l'entreprise autorise le connecteur Atlassian et les plugins officiels ; sinon, Jira passe par l'API REST (§12 bis).

À vérifier avant de coder (avec `/agents` et `/mcp`) :
1. la syntaxe du `when` du moniteur (`on-skill-invoke:service` ou `on-skill-invoke:equipe-dev:service`) : la veille doit démarrer avec `/equipe-dev:service` ;
2. que `mcp__plugin_equipe-dev_playwright` / `mcp__atlassian` dans `tools:` donnent bien tous les outils du serveur ; sinon, enlever `tools:` et utiliser `disallowedTools:` ;
3. que `/code-review` et `/security-review` sont appelables depuis un sous-agent (outil `Skill`) ; sinon, le Marchand suit ses propres consignes de relecture.

---

## 12 sexies. Worktrees, file d'attente et réutilisation (v0.9.0)

**Un ticket = un worktree = une branche = une PR.** `backend`, `frontend`, etc. sont des rôles : trois tickets back donnent trois agents `backend`,
chacun dans `.claude/worktrees/<clé>/`. Les agents d'un même ticket partagent ce dossier et y écrivent l'un après l'autre.
C'est pour cela que l'on n'utilise pas `isolation: worktree` de Claude Code, qui donnerait un dossier par agent : le testeur ne verrait pas le code du backend.

- **`equipe-ticket`** (`bin/`, sans IA) : `ajouter`, `valider`, `suivant`, `ouvrir`, `livrer`, `suspendre`, `reprendre`, `fermer`, `nettoyer`, `liste [--json]`, `etat`.
  Il applique `ronde.parallele`, `ronde.plafond_jour`, les dépendances (`--apres`) et les fichiers en commun (`--fichiers`), copie `.worktreeinclude`,
  lance `worktrees.preparer` et donne un port par ticket. Il refuse de supprimer du travail non sauvegardé.
- **Enchaînement** : `livrer`, `suspendre` et `fermer` affichent `PROCHAIN=<clé>`. Si le Chef l'oublie, la veille le signale au 2e passage (`file : <clé> peut démarrer`).
- **Garde** (`hooks/hooks.json`, `scripts/garde.sh`, sans IA) : un agent n'écrit que dans le worktree de son ticket ; `git stash` interdit ; un seul agent à la fois dans le navigateur Playwright.
  C'est un filet contre les erreurs, pas une barrière de sécurité : une commande shell qui écrit un fichier sans passer par git n'est pas détectée.
- **Autonomie réglable** : par défaut, chaque plan attend le go de l'utilisateur et rien n'est poussé sans sa demande .
  `regles.validation: "risque"` et `regles.push: "brouillon"` dans `.claude/arene.json` donnent l'autonomie décrite au §12 ter. Les agents ne poussent jamais eux-mêmes (bloqué par la garde).
- **Adaptation** : `/equipe-dev:configurer` détecte la stack, pose les questions qui restent, écrit les réglages (modèles dans `modeles/`), fait un essai, puis lance `decouvrir`.
  `equipe-diagnostic` dit ce qui manque. `tickets.source` vaut `jira`, `github` (issues avec le label `equipe-dev`, clés `GH-<n>`) ou `aucune`.
- **Tests** : `tests/test.sh` (dépôt jetable, sans réseau).

**Pour le village** :
- la file se lit dans `<état>/tickets.json` : `tickets.<clé>` = `{cle, titre, etat, ordre, fichiers, apres, branche, base, dossier, port, pr, demarre_le}` ;
  `etat` = `a-valider`, `attente`, `encours`, `livre`, `suspendu` ou `termine` ;
- plusieurs agents du même rôle peuvent être actifs : le ticket d'un agent est dans `<état>/garde/<agentId>` dès sa première écriture (le contenu est la clé) ;
- `source_tickets` et `github.issues_suivies` s'ajoutent à `<état>/veille.json` ;
- **liste de tâches** : sur les modèles récents, `TaskCreate`/`TaskUpdate` (et `TodoWrite`) sont absents par défaut, sauf en session d'arrière-plan (`--bg`).
  Un agent lancé en arrière-plan ne les a pas, même avec `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` : il annonce ses étapes avec `equipe-ticket etape`, et le village estime tant qu'il n'a rien annoncé. Le mod écoute aussi `TaskCreate`/`TaskUpdate` et `TodoWrite`.

---

## 13. Logique des hooks

```
on('agent.spawn', async ($, e, next) => {
  const r = await next(e);                         // toujours laisser passer
  if (!e.subagentType?.startsWith('equipe-dev:') || !r.agentId) return r;
  try { actifs[r.agentId] = {...}; rattacher au ticket / créer la quête ; journal ; ouvrir le panneau } catch {}
  return r;
});
on('tool.call', async ($, e, next) => {
  const r = await next(e);                         // ne jamais bloquer un outil
  try { si agent suivi : action lisible ; TodoWrite → % ; XP (plafonds) ; n° de PR } catch {}
  return r;
});
on('agent.report', async ($, e, next) => {
  const r = await next(e);
  try { XP mission, BLOQUANT, série, badges, niveau/titre, plafond du jour ;
        déplacer le ticket (suivant / renvoi / livré) ; journal ; toasts ; sauvegarder $.store } catch {}
  return r;
});
```

Règles :
- ne jamais modifier ni refuser un événement ;
- toute erreur du mod reste silencieuse pour l'équipe ;
- les `Read`/`Grep`/`Glob` ne donnent ni XP ni ligne de journal ; ils mettent seulement à jour l'action en cours.

---

## 14. Modèles 3D (`blender/`)

Tout est déjà généré. Ne régénérer que pour retoucher un modèle.

```bash
python -m venv venv && ./venv/bin/pip install bpy
cd blender/scripts
../../venv/bin/python chateau.py  ../rendus      # idem forge.py arbre.py arene.py marche.py
../../venv/bin/python persos.py   ../rendus      # 5 personnages (PNG 600×600 + .glb)
../../venv/bin/python persos_anim.py forgeron ../animations   # 8 images forgeron_0..7.png
../../venv/bin/python vallee.py ../rendus 1350 24      # positions (vallee.json) et ombres de la grotte (≈ 3 min sur 4 cœurs)
../../venv/bin/python chemins.py rails /tmp/voies 1350 24   # le décor avec les rails : copier /tmp/voies/rails.png vers ../rendus/vallee.png
../../venv/bin/python transports.py /tmp/wagons wagonnets   # images des wagonnets, à assembler en bandes de 16
# assembler une bande : convert forgeron_{0..7}.png +repage +append +repage forgeron_strip.png
```

- Style : low-poly, sapins enneigés. Les rendus seuls (`rendus/<bâtiment>.png`) gardent leur plateau octogonal pour les fiches ;
  dans le village, `vallee.py` rejoue chaque script **sans** plateau et pose les bâtiments sur le sol de la vallée.
- `vallee.py` : terrain 110 × 105 unités, cuvette ronde (rayon 28,5) entourée d'un cirque de montagnes **façon Alpes** (photo de
  référence choisie par l'utilisateur), dans le même style low-poly que les bâtiments : maillage en triangles d'environ 1 unité,
  sommets légèrement décalés, ombrage plat (facettes). Un grand pic dentelé à gauche du fond et un second à droite (`PIC1`, `PIC2`,
  réglables par variable d'environnement), faces de roche claires éclairées par le soleil, neige au-dessus de z ≈ 8 et sur les
  faces peu pentues au-dessus de z ≈ 5,3. Forêts serrées de sapins sur le bas des pentes (~900 copies d'un même modèle, moins
  denses devant pour la lisibilité), quelques sapins seulement dans la cuvette. Brume en blocs low-poly blancs à moitié
  transparents au pied des pics. Herbe sur le plat (les plaques et chapeaux de neige des scripts de bâtiments sont supprimés
  au montage). Chemins en rubans qui suivent le sol, quelques lanternes, grotte « Livré » contre la montagne en haut à droite (le chemin Arène → Marché → Grotte
  file sans demi-tour), avec une petite clairière devant (variables `GROTTE_ROT`, `GROTTE_ECH`), ciel bleu
  dégradé. Disposition en (u, v) : u vers la droite de l'écran, v vers le fond.
- Rendu : Cycles CPU, 48 échantillons avec débruitage, fond transparent, AgX « Medium High Contrast »,
  soleil chaud + ciel bleuté.
- Caméra : orthographique, inclinaison 58°, azimut 45°.
- Sprites web (dans `maquette/images/`) :
  - bâtiments réduits à 560 px ;
  - personnages à 320 px ;
  - bandes d'animation à 1280 × 160 (8 images de 160 px).
- Couleurs principales (`lib.py`) : pierre `#b8bfc9`, toits du château `#2f5fd0`, herbe `#3c7a4a`, neige `#f4f7fb`,
  fenêtres émissives `#ffb347`.

---

## 15. Vérification

1. `claude plugin validate <mod>` ne renvoie aucune erreur. `tsc -p <mod>` passe.
2. `claude plugin test <mod>` (`arene.test.tsx`) vérifie :
   - un spawn `equipe-dev:backend` apparaît dans `actifs` ; un spawn `Explore` est ignoré ;
   - 15 `Edit` donnent +20 XP maximum, et 10 `pytest` donnent +25 XP maximum ;
   - un report `completed` donne +50, `missions` = 1 et le badge `premiere` ;
   - un reviewer avec 2 lignes `BLOQUANT` donne +70 ; avec « Aucun point BLOQUANT », +50 seulement ;
   - `stopped` ne change pas la série ; `failed` la remet à 0 ;
   - une quête lead → backend → testeur → reviewer avec BLOQUANT renvoie le ticket au backend (`renvois` = 1) ;
     sans BLOQUANT, le ticket est livré et `quetesAccomplies` augmente de 1 ;
   - `gh pr create` suivi d'une URL `/pull/57` donne le numéro `#57` au ticket ;
   - `TodoWrite` avec 5 tâches dont 3 faites donne 60 % (`estime` = false) ; sans liste, le % estimé ne baisse jamais ;
   - 80 XP donnent le niveau 1 ; 2 000 XP donnent le titre Compagnon ; 500 XP gagnés dans la journée n'en comptent que 400 ;
   - le 21 décembre donne Hiver, le 20 mars Printemps, et `/arene saison ete` force Été.
3. **Test réel** : `/equipe-dev:feature` sur une petite demande d'un projet perso. Comparer le panneau
   à `maquette/village.html` : même disposition, mêmes couleurs, mêmes tracés.

---

## 16. Étapes et commits

1. `Update equipe-dev agents with task lists for progress tracking` et `Add review and tester skills, Jira keys in feature` et `Add parler skill to talk to agents per ticket` et `Add autonomous chef agent and ronde skill` et `Adapt agents to each project with rules and memory` et `Calibrate tools per agent` et `Add token-free veille that wakes the chef` et `Add per-ticket worktrees, ticket queue and guided setup` (dev-team v0.9.0, déjà fait dans ce kit)
2. `Add arene mod skeleton with pane, assets and commands`
3. `Track equipe-dev agents live from agent and tool events`
4. `Add XP, levels, titles and badges stored per machine`
5. `Track tickets and PRs through the village with progress`
6. `Draw the village view (desktop) and grid view (terminal)`
7. `Add animations and seasons`
8. `Add interactive menus with Jira tickets and GitHub PRs`
8 bis. `Add per-ticket chat with each agent`
8 ter. `Show the chef's ronde in the village`
9. `Add arene tests`
10. `Move arene mod into the dev-team marketplace`

Ne rien pousser sans la demande de l'utilisateur.
