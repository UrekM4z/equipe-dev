# Village de l'équipe

Un village fantasy qui montre en direct ce que font les agents : chacun a son bâtiment, et les tickets voyagent d'une étape à l'autre.

**État : carte cliquable, actions, trajets, niveaux et saisons (lots 1 à 4).** Le mod est dans `plugins/equipe-dev-arene`. Il montre qui travaille, sur quel ticket, et les tâches faites sur le total.
Un clic sur un bâtiment ou un ticket ouvre sa fenêtre : discussion avec le Chef ou un agent, état de la veille, contexte du projet.
On peut y choisir des tickets (Jira ou issues GitHub) et des PR, puis lancer une quête, une relecture ou un test. Chaque envoi montre la commande et attend une confirmation.
Un wagonnet part à chaque passage d'étape ; un renvoi revient en rouge.
Chaque mission rapporte de l'XP : niveaux, titres, badges et auras. Le décor suit la saison : arbres en fleurs, prairie d'été, forêt rousse, ou neige et flocons (`/arene saison <nom>` pour en choisir une).

La lave de la forge, les feux de l'arène et les lumières de l'arbre bougent en permanence. Les portes s'ouvrent au passage des wagonnets, et le bâtiment survolé s'entoure d'une lueur dorée.
Un dragon vole dans le ciel quand tout va bien. Bug critique ou prod en panne : il se pose, crache du feu et le village brûle.
L'onglet « Chroniques » du Chef garde les quêtes terminées : ticket, date, PR, agents et XP gagné.

- Ouvrir le village : `/arene`, en plein écran. Échap ou « Réduire » le ramène à côté de la discussion, « Plein écran » l'agrandit de nouveau. Il s'ouvre aussi tout seul, sans prendre l'écran, au premier agent de l'équipe lancé.
- Le décor du mod est calculé par Blender 5.3 : `CALQUES=1 python chemins.py rails <dossier>/<saison> 2400 24` depuis `blender/scripts`, une fois par saison (`SAISON=ete`, `printemps`, `automne`, `hiver`), avec `MASQUES=1` en plus pour l'été. Puis `python village/scripts/gares-mod.py ranger <dossier>`, `images-mod.py` et `python village/scripts/gares-mod.py mod plugins/equipe-dev-arene`.
- Les rails entrent dans les bâtiments par des portes (`blender/scripts/gares.py`). Chaque porte est rendue fermée dans le décor, et ouverte dans un petit morceau que le wagonnet découvre en passant. `hooks/gares.ts` est écrit par script : ne pas le modifier à la main.
- Parler au Chef écrit dans la conversation principale. Parler à un agent au travail lui parle en direct ; sinon, le message passe par `/equipe-dev:parler`.
- Jira et GitHub sont lus à l'ouverture d'une page si les données ont plus de 2 minutes, ou avec ⟳. Le village n'y écrit jamais. Le jeton Jira de `secrets.json` ne part que vers `https://<espace>.atlassian.net`.
- Avec `github.relire_autres: false`, les PR des autres sont masquées ; un bouton les affiche.
- Un ticket bouge quand un agent arrive dessus (Sorcier, Forgeron, Aventurier, Marchand) ou quand il est livré. Un développeur rappelé après les tests ou la relecture = un renvoi.
- Le ticket suivi est mis en avant (étoile, clé dorée) : bouton « Suivre » de sa fiche ou `/arene suivre <clé>` ; sinon, le dernier qui a bougé.
- Sur les rails, chaque ticket a sa ligne : doré = déjà fait, pointillé = reste à faire, rouge = renvoi.
- L'XP est propre à la machine et partagée entre ses projets : 50 par mission terminée, un peu pour les modifications et les tests, 400 au plus par agent et par jour. L'onglet « Fiche » d'un personnage montre son niveau et ses badges.
- `/arene saison <printemps|ete|automne|hiver|auto>` force la saison, `/arene profil <nom>` renomme la machine, `/arene sync` relit Jira et GitHub, `/arene reset` remet les scores à zéro après confirmation.
- Une quête entre dans les Chroniques quand son ticket est livré, et en sort s'il est repris. Un ticket fermé sans livraison ni PR n'y est pas. Les 200 dernières sont gardées sur la machine, projet par projet ; `/arene reset` n'y touche pas.
- L'XP par quête est comptée depuis la v0.10.0, à la fin de chaque mission. Les tickets livrés avant y figurent sans XP, et sans date si aucun agent n'y est noté.
- Sans ticket en cours, le bouton « Voir un exemple » (ou `/arene demo`) joue une minute de travail fictif, sans toucher aux vrais tickets.
- Le dragon attaque pour un ticket Jira de type bug (ou incident, anomalie…) à la priorité la plus haute, ou pour une issue GitHub avec un label comme `critical`, `incident` ou `P0`. Il repart quand le ticket est livré ou fermé, ou avec « Éteindre le feu ».
- Le village ne sait pas voir seul que la prod est en panne : `/arene alerte <raison>` donne l'alerte, `/arene alerte fin` la lève. Un script peut faire pareil en écrivant `{"raison": "prod en panne"}` dans `alerte.json`, dans le dossier d'état.
- Une fois le village affiché, Jira et GitHub sont relus toutes les 5 minutes, pour voir venir le dragon. `/arene demo dragon` montre l'attaque pendant 45 secondes.
- Les discussions par ticket sont gardées sur la machine. Le fil général du Chef ne dure que le temps de la session.
- Le mod tient `agents.json` à jour dans le dossier d'état, et le bouton Pause de la veille y pose le fichier `pause`.
- Les tickets viennent de la file `equipe-ticket` du projet ouvert.
- « 3/5 » = étapes finies sur le total. Les agents les annoncent avec `equipe-ticket etape`, sans réglage à faire (il faut equipe-dev 0.11.1 ou plus). Tant qu'un agent n'a rien annoncé, le village montre une estimation d'après ses outils, marquée « ~ » (« ~40% »).
- Un agent lancé en arrière-plan n'a pas la liste de tâches de Claude Code, même avec `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` (vu sur la 2.1.358). Quand il l'a, elle passe avant ses annonces.
- Tests : `claude plugin test plugins/equipe-dev-arene`. Images : `python village/scripts/images-mod.py plugins/equipe-dev-arene/assets` (demande Pillow).

Le reste du dossier :

- `maquette/village.html` : ouvre-la dans un navigateur pour voir le rendu visé, avec des données d'exemple.
- `maquette/*-apercu.png` : aperçus des fenêtres interactives.
- `maquette/*.dc.html` : sources des planches. Leurs images sont hébergées ailleurs, elles ne s'affichent donc pas hors de l'outil d'origine.
- `PLAN-VILLAGE.md` : le plan complet. Pour continuer le mod, ouvre Claude Code dans ce dépôt et demande :
  « Lis village/PLAN-VILLAGE.md et réalise-le étape par étape. »
- `blender/` : rendus, modèles 3D et scripts pour les régénérer.
