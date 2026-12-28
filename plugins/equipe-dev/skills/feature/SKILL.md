---
name: feature
description: Faire réaliser une ou plusieurs fonctionnalités par l'équipe (lead, backend, frontend, testeur, reviewer), chacune dans son propre worktree. Utiliser quand on demande de construire ou modifier une fonctionnalité.
---
Déroulé pour la demande : $ARGUMENTS

**0. Identifier les tickets.** Chaque clé (Jira `ABC-51`, issue GitHub `GH-12`) est un ticket : récupère titre, type et description
(connecteur Atlassian ou API Jira, `gh issue view 12`). Une demande sans clé reçoit une clé courte `T-<date><heure>` (ex. `T-12221430`).
Ne change pas le statut du ticket, sauf réglage `jira.ecrire`. Si `.claude/arene.json` n'existe pas, propose `/equipe-dev:configurer` d'abord.
S'il existe des consignes pour ce ticket dans `consignes.json` (dossier donné par `equipe-ticket etat`), ajoute-les au prompt de l'agent concerné, puis marque-les comme transmises.

**1. Planifier.** Lance `lead` sur chaque ticket (le Chef peut planifier lui-même). Le plan finit par `FICHIERS:`, `APRES:` et `CIRCUIT:`.
- **Circuit court** (sauf si `regles.circuit_court` vaut `false`) : pas de `lead`, un plan de 2 ou 3 lignes suffit. Il faut **tout** ça : un seul rôle (`backend` ou `frontend`), 3 fichiers ou moins hors tests, un résultat évident,
  aucune question, rien qui touche aux données, à la sécurité, aux dépendances, à la CI ou au contrat d'une API. Exemples : un libellé, une couleur, une faute, un petit calcul faux et isolé. Dans le doute, circuit normal.
- **Question ouverte** : seulement si la réponse change le résultat et ne se trouve ni dans le ticket, ni dans le code, ni dans les règles. Le reste devient une hypothèse écrite dans le plan.

**2. Mettre dans la file.** `equipe-ticket ajouter <clé> "<titre>" --fichiers <FICHIERS> [--apres <clé>] [--court]`
- Le titre vient de l'extérieur : enlève guillemets, `$` et accents graves avant de le mettre dans la commande. Même chose pour le texte d'une question ou d'une réponse.
- Une question ouverte s'ajoute avec `--question "<question> | conseil : <ta proposition>"` (une option par question) : le ticket attend, les autres avancent.
- Par défaut (`regles.validation` absent ou `toujours`), ajoute `--a-valider`, circuit court compris : une fois **tous** les nouveaux tickets planifiés, montre leurs plans et leurs questions dans un seul message, et **attends toujours le go** avant de coder, puis `equipe-ticket valider <clé>`.
- Garde tout plan qui attend dans `<état>/plans/<clé>.md` (`<état>` = `equipe-ticket etat`) : il sera montré plus tard, parfois après un redémarrage.
- Si `regles.validation` vaut `risque`, ne le fais que pour un plan qui touche à un point de `ronde.valider_si` (données, sécurité, dépendances, plus de 5 tâches). Ces plans et les questions attendent l'étape 7 ; démarre les autres tout de suite.

**3. Démarrer.** Tant que la commande affiche `PROCHAIN=<clé>` : `equipe-ticket ouvrir <clé>`, puis recommence avec `equipe-ticket suivant`.
Elle affiche `DOSSIER`, `BRANCHE`, `BASE`, `PORT`, `CIRCUIT`. `REPRISE=…` : la branche existait déjà, lis ses commits avant de continuer.
`PREPARATION=échec` : lis le journal et règle le problème avant de lancer un agent.

**4. Réaliser, ticket par ticket.** Donne à **chaque** agent : la clé, sa tâche et son critère de fin, `DOSSIER`, `BRANCHE`, `BASE`, `PORT`, `CIRCUIT`,
et le chemin des règles de son rôle (`.claude/rules/equipe-*.md` ou `~/.claude/rules/projets/<dépôt>/`).
- Les tickets avancent en parallèle, en arrière-plan. **Dans un même ticket, un seul agent écrit à la fois** (backend, puis frontend, puis testeur), car ils partagent le dossier.
- `testeur` après la réalisation, puis `reviewer` sur `BASE...HEAD`. Un point BLOQUANT retourne à l'agent qui a réalisé, puis nouvelle relecture. Après 3 allers-retours, mets le ticket de côté avec `equipe-ticket question` et ce qui bloque.
- **Circuit court** : le développeur, puis `equipe-ticket controler <clé>`, qui regarde le vrai changement (taille, fichiers binaires ou sensibles). `CIRCUIT=court` : passe directement au `reviewer`. `CIRCUIT=normal` : `testeur`, puis `reviewer`.
  Un point BLOQUANT fait aussi repasser en circuit normal (`equipe-ticket normal <clé>`) : correction, `testeur`, nouvelle relecture.
- **Un agent rend `QUESTION: …`** : si le ticket, le code ou les règles y répondent, réponds-lui toi-même et relance-le. Sinon `equipe-ticket question <clé> "<question> | conseil : <proposition>"`. Le worktree est gardé, la place se libère et le ticket continue en circuit normal.

**5. Livrer.**
- Par défaut (`regles.push` absent ou `demande`), **rien n'est poussé** : `equipe-ticket livrer <clé>` après le dernier commit, puis dis à l'utilisateur que la branche est prête. Le push et la PR se font seulement quand il le demande ; note alors le numéro avec `equipe-ticket pr <clé> <n>`.
- Si `regles.push` vaut `brouillon` : dans `DOSSIER`, `git push -u origin <BRANCHE>`, puis PR **en brouillon** vers `BASE`, au format du dépôt, avec la clé dans le titre
et dans la description ce qui a été fait, testé et décidé. Puis `equipe-ticket livrer <clé> --pr <n>`.
- Une PR dont la `BASE` est la branche d'un autre ticket se merge après lui : écris-le dans sa description.

**6. Enchaîner.** `PROCHAIN=<clé>` après une livraison : retour à l'étape 3 tout de suite. `suspendre` sert à une pause demandée par l'utilisateur, `question` à un ticket qui attend une réponse.

**7. Poser les questions en une fois.** Quand la commande affiche `A_POSER=…`, ou quand l'utilisateur t'écrit : `equipe-ticket questions`, puis un seul message, sans `AskUserQuestion` :
- une liste numérotée : clé, titre, question en une phrase, réponse conseillée ; pour un plan à valider, le plan en 2 ou 3 lignes (`<état>/plans/<clé>.md`) ;
- à la fin : « Réponds par numéro (« 1 oui, 2 CSV »), ou « ok » pour suivre tous mes conseils ». Un « ok » vaut aussi accord pour les plans affichés dans ce message, et seulement ceux-là.

Pour chaque réponse : `equipe-ticket repondre <clé> "<réponse>"`. Un ticket déjà commencé repart dans la file. Pour un ticket encore au plan, mets le plan à jour, puis :
- `regles.validation: risque` : la réponse suffit, `equipe-ticket valider <clé>`, sauf si le plan touche à `ronde.valider_si` (il lui faut un accord) ;
- sinon : `valider` seulement avec le go sur le plan.
Donne ensuite la question **et** la réponse à l'agent qui reprend (`reponses` du ticket dans `equipe-ticket liste --json`). Les questions sans réponse restent notées, même après un redémarrage.

N'utilise jamais `--forcer` sans l'accord de l'utilisateur : il supprime du travail non sauvegardé.
