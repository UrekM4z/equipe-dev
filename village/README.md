# Village de l'équipe

Un village fantasy qui montre en direct ce que font les agents : chacun a son bâtiment, et les tickets voyagent d'une étape à l'autre.

**État : carte cliquable, actions et trajets (lots 1 à 3).** Le mod est dans `plugins/equipe-dev-arene`. Il montre qui travaille, sur quel ticket, et les tâches faites sur le total.
Un clic sur un bâtiment ou un ticket ouvre sa fenêtre : discussion avec le Chef ou un agent, état de la veille, contexte du projet.
On peut y choisir des tickets (Jira ou issues GitHub) et des PR, puis lancer une quête, une relecture ou un test. Chaque envoi montre la commande et attend une confirmation.
Un wagonnet part à chaque passage d'étape ; un renvoi revient en rouge.
Pas encore d'XP, de niveaux, de saisons ni de dragon.

- Ouvrir le panneau : `/arene`. Il s'ouvre aussi tout seul au premier agent de l'équipe lancé.
- Parler au Chef écrit dans la conversation principale. Parler à un agent au travail lui parle en direct ; sinon, le message passe par `/equipe-dev:parler`.
- Jira et GitHub sont lus à l'ouverture d'une page si les données ont plus de 2 minutes, ou avec ⟳. Le village n'y écrit jamais. Le jeton Jira de `secrets.json` ne part que vers `https://<espace>.atlassian.net`.
- Avec `github.relire_autres: false`, les PR des autres sont masquées ; un bouton les affiche.
- Un ticket bouge quand un agent arrive dessus (Sorcier, Forgeron, Aventurier, Marchand) ou quand il est livré. Un développeur rappelé après les tests ou la relecture = un renvoi.
- Le ticket suivi a ses rails dorés : bouton « Suivre » de sa fiche ou `/arene suivre <clé>` ; sinon, le dernier qui a bougé.
- Sous la carte, le schéma du ticket suivi montre ses étapes : fait, en cours, à refaire, à venir. Sur les rails : doré = fait, pointillé = reste à faire, rouge = renvoi.
- Sans ticket en cours, le bouton « Voir un exemple » (ou `/arene demo`) joue une minute de travail fictif, sans toucher aux vrais tickets.
- Les discussions par ticket sont gardées sur la machine. Le fil général du Chef ne dure que le temps de la session.
- Le mod tient `agents.json` à jour dans le dossier d'état, et le bouton Pause de la veille y pose le fichier `pause`.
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
