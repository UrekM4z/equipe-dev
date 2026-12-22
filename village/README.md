# Village de l'équipe

Un village fantasy qui montre en direct ce que font les agents : chacun a son bâtiment, et les tickets voyagent d'une étape à l'autre.

**État : première version.** Le mod est dans `plugins/equipe-dev-arene`. Il montre qui travaille, sur quel ticket, et les tâches faites sur le total.
Pas encore d'XP, de niveaux, de menus, de wagonnets ni de dragon.

- Ouvrir le panneau : `/arene`. Il s'ouvre aussi tout seul au premier agent de l'équipe lancé.
- Les tickets viennent de la file `equipe-ticket` du projet ouvert.
- Pour voir « 3/5 », les agents ont besoin de la liste de tâches : démarrer Claude Code avec `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`. Sinon le village affiche « – ».
- Tests : `claude plugin test plugins/equipe-dev-arene`. Images : `python village/scripts/images-mod.py plugins/equipe-dev-arene/assets` (demande Pillow).

Le reste du dossier :

- `maquette/village.html` : ouvre-la dans un navigateur pour voir le rendu visé, avec des données d'exemple.
- `maquette/*-apercu.png` : aperçus des fenêtres interactives.
- `maquette/*.dc.html` : sources des planches. Leurs images sont hébergées ailleurs, elles ne s'affichent donc pas hors de l'outil d'origine.
- `PLAN-VILLAGE.md` : le plan complet. Pour continuer le mod, ouvre Claude Code dans ce dépôt et demande :
  « Lis village/PLAN-VILLAGE.md et réalise-le étape par étape. »
- `blender/` : rendus, modèles 3D et scripts pour les régénérer.
