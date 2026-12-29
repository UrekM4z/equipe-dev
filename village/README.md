# Village de l'équipe

Un village fantasy qui montre en direct ce que font les agents : chacun a son bâtiment, et les tickets voyagent d'une étape à l'autre.

**État : carte cliquable, déroulé du travail, trajets, niveaux et saisons.** Le mod est dans `plugins/equipe-dev-arene`. Il montre qui travaille, sur quel ticket, et combien de tickets chacun a en main.
Le village se regarde : un clic sur un personnage ouvre le déroulé de son travail, étape par étape, puis son compte rendu. Un clic sur un ticket montre son chemin, ses renvois et ses questions.
Pour agir (lancer un ticket, valider un plan, répondre, faire relire), on parle au Chef dans la conversation. Le village n'envoie rien à l'équipe.
Une bulle au-dessus du château compte ce qui t'attend : questions, plans à valider, relectures demandées sur GitHub. Le détail est dans la fenêtre du Chef.
Un wagonnet part à chaque passage d'étape ; un renvoi revient en rouge.
Chaque mission rapporte de l'XP : niveaux, titres, badges et auras. Le décor suit la saison : arbres en fleurs, prairie d'été, forêt rousse, ou neige et flocons (`/arene saison <nom>` pour en choisir une).

La lave de la forge, les feux de l'arène et les lumières de l'arbre bougent en permanence. Les portes s'ouvrent au passage des wagonnets, et le bâtiment survolé s'entoure d'une lueur dorée.
Un dragon vole dans le ciel quand tout va bien. Bug critique ou prod en panne : il se pose, crache du feu et le village brûle.
L'onglet « Chroniques » du Chef garde les quêtes terminées : ticket, date, PR, agents et XP gagné.

- Ouvrir le village : `/arene`, en plein écran. Échap ou « Réduire » le ramène à côté de la discussion, « Plein écran » l'agrandit de nouveau. Il s'ouvre aussi tout seul, sans prendre l'écran, au premier agent de l'équipe lancé.
- Le décor du mod est calculé par Blender 5.3 : `CALQUES=1 python chemins.py rails <dossier>/<saison> 2400 24` depuis `blender/scripts`, une fois par saison (`SAISON=ete`, `printemps`, `automne`, `hiver`), avec `MASQUES=1` en plus pour l'été. Puis `python village/scripts/gares-mod.py ranger <dossier>`, `images-mod.py` et `python village/scripts/gares-mod.py mod plugins/equipe-dev-arene`.
- Les rails entrent dans les bâtiments par des portes (`blender/scripts/gares.py`). Chaque porte est rendue fermée dans le décor, et ouverte dans un petit morceau que le wagonnet découvre en passant. `hooks/gares.ts` est écrit par script : ne pas le modifier à la main.
- Une notification prévient quand une question, un plan ou une relecture arrive. Ce qui arrive ensemble n'en fait qu'une, après 10 secondes de calme. Les relectures ne sont guettées qu'une fois le village affiché dans la session.
- Le déroulé garde les 40 dernières actions d'un agent et ses 6 derniers travaux finis, sur la machine, projet par projet. Les travaux finis avant la v0.13.0 n'y sont pas.
- Jira et GitHub sont lus à l'ouverture d'une page si les données ont plus de 2 minutes, ou avec `/arene sync`. Le village n'y écrit jamais. Le jeton Jira de `secrets.json` ne part que vers `https://<espace>.atlassian.net`.
- Avec `github.relire_autres: false`, les PR des autres sont masquées ; un bouton les affiche. Celles où ta relecture est demandée sur GitHub restent visibles, en tête de liste.
- Un ticket bouge quand un agent arrive dessus (Sorcier, Forgeron, Aventurier, Marchand) ou quand il est livré. Un développeur rappelé après les tests ou la relecture = un renvoi.
- Le ticket suivi est mis en avant (étoile, clé dorée) : `/arene suivre <clé>` ; sans clé, le dernier qui a bougé.
- Sur les rails, chaque ticket a sa ligne : doré = déjà fait, pointillé = reste à faire, rouge = renvoi.
- L'XP est propre à la machine et partagée entre ses projets : 50 par mission terminée, un peu pour les modifications et les tests, 400 au plus par agent et par jour. L'onglet « Fiche » d'un personnage montre son niveau et ses badges.
- `/arene saison <printemps|ete|automne|hiver|auto>` force la saison, `/arene profil <nom>` renomme la machine, `/arene sync` relit Jira et GitHub, `/arene reset` remet les scores à zéro après confirmation.
- Une quête entre dans les Chroniques quand son ticket est livré, et en sort s'il est repris. Un ticket fermé sans livraison ni PR n'y est pas. Les 200 dernières sont gardées sur la machine, projet par projet ; `/arene reset` n'y touche pas.
- L'XP par quête est comptée depuis la v0.10.0, à la fin de chaque mission. Les tickets livrés avant y figurent sans XP, et sans date si aucun agent n'y est noté.
- Sans ticket en cours, `/arene demo` joue une minute de travail fictif, sans toucher aux vrais tickets.
- Le dragon attaque pour un ticket Jira de type bug (ou incident, anomalie…) à la priorité la plus haute, ou pour une issue GitHub avec un label comme `critical`, `incident` ou `P0`. Il repart quand le ticket est livré ou fermé, ou avec `/arene alerte fin`.
- Le village ne sait pas voir seul que la prod est en panne : `/arene alerte <raison>` donne l'alerte, `/arene alerte fin` la lève. Un script peut faire pareil en écrivant `{"raison": "prod en panne"}` dans `alerte.json`, dans le dossier d'état.
- Une fois le village affiché, Jira et GitHub sont relus toutes les 5 minutes, pour voir venir le dragon. `/arene demo dragon` montre l'attaque pendant 45 secondes.
- Le mod tient `agents.json` à jour dans le dossier d'état, et `/arene pause` y pose le fichier `pause`, que la veille respecte (`/arene reprendre` l'enlève).
- Les tickets viennent de la file `equipe-ticket` du projet ouvert.
- Un agent au travail montre le nombre de tickets qu'il a en main et trois points animés, sans réglage à faire. Le village ne compte pas les étapes : un agent en arrière-plan n'a pas la liste de tâches de Claude Code.
- Tests : `claude plugin test plugins/equipe-dev-arene`. Images : `python village/scripts/images-mod.py plugins/equipe-dev-arene/assets` (demande Pillow).

Le reste du dossier :

- `maquette/village.html` : ouvre-la dans un navigateur pour voir le rendu visé, avec des données d'exemple.
- `maquette/*-apercu.png` : aperçus des fenêtres interactives.
- `maquette/*.dc.html` : sources des planches. Leurs images sont hébergées ailleurs, elles ne s'affichent donc pas hors de l'outil d'origine.
- `PLAN-VILLAGE.md` : le plan complet. Pour continuer le mod, ouvre Claude Code dans ce dépôt et demande :
  « Lis village/PLAN-VILLAGE.md et réalise-le étape par étape. »
- `blender/` : rendus, modèles 3D et scripts pour les régénérer.
