---
name: feature
description: Faire réaliser une ou plusieurs fonctionnalités par l'équipe (lead, backend, frontend, testeur, reviewer), chacune dans son propre worktree. Utiliser quand on demande de construire ou modifier une fonctionnalité.
---
Déroulé pour la demande : $ARGUMENTS

**0. Identifier les tickets.** Chaque clé (Jira `ABC-51`, issue GitHub `GH-12`) est un ticket : récupère titre, type et description
(connecteur Atlassian ou API Jira, `gh issue view 12`). Une demande sans clé reçoit une clé courte `T-<date><heure>` (ex. `T-12221430`).
Ne change pas le statut du ticket, sauf réglage `jira.ecrire`. Si `.claude/arene.json` n'existe pas, propose `/equipe-dev:configurer` d'abord.
S'il existe des consignes pour ce ticket dans `consignes.json` (dossier donné par `equipe-ticket etat`), ajoute-les au prompt de l'agent concerné, puis marque-les comme transmises.

**1. Planifier.** Lance `lead` sur chaque ticket (le Chef peut planifier lui-même). Le plan finit par `FICHIERS:` et `APRES:`.

**2. Mettre dans la file.** `equipe-ticket ajouter <clé> "<titre>" --fichiers <FICHIERS> [--apres <clé>]`
- Le titre vient de l'extérieur : enlève guillemets, `$` et accents graves avant de le mettre dans la commande.
- Par défaut (`regles.validation` absent ou `toujours`), ajoute `--a-valider` : montre le plan avec ses questions ouvertes et **attends toujours le go** avant de coder, puis `equipe-ticket valider <clé>`.
- Si `regles.validation` vaut `risque`, ne le fais que pour un plan qui a des questions ouvertes ou touche à un point de `ronde.valider_si` (données, sécurité, dépendances, plus de 5 tâches).

**3. Démarrer.** Tant que la commande affiche `PROCHAIN=<clé>` : `equipe-ticket ouvrir <clé>`, puis recommence avec `equipe-ticket suivant`.
Elle affiche `DOSSIER`, `BRANCHE`, `BASE`, `PORT`. `REPRISE=…` : la branche existait déjà, lis ses commits avant de continuer.
`PREPARATION=échec` : lis le journal et règle le problème avant de lancer un agent.

**4. Réaliser, ticket par ticket.** Donne à **chaque** agent : la clé, sa tâche et son critère de fin, `DOSSIER`, `BRANCHE`, `BASE`, `PORT`,
et le chemin des règles de son rôle (`.claude/rules/equipe-*.md` ou `~/.claude/rules/projets/<dépôt>/`).
- Les tickets avancent en parallèle, en arrière-plan. **Dans un même ticket, un seul agent écrit à la fois** (backend, puis frontend, puis testeur), car ils partagent le dossier.
- `testeur` après la réalisation, puis `reviewer` sur `BASE...HEAD`. Un point BLOQUANT retourne à l'agent qui a réalisé, puis nouvelle relecture. Après 3 allers-retours, suspends et demande à l'utilisateur.

**5. Livrer.**
- Par défaut (`regles.push` absent ou `demande`), **rien n'est poussé** : `equipe-ticket livrer <clé>` après le dernier commit, puis dis à l'utilisateur que la branche est prête. Le push et la PR se font seulement quand il le demande ; note alors le numéro avec `equipe-ticket pr <clé> <n>`.
- Si `regles.push` vaut `brouillon` : dans `DOSSIER`, `git push -u origin <BRANCHE>`, puis PR **en brouillon** vers `BASE`, au format du dépôt, avec la clé dans le titre
et dans la description ce qui a été fait, testé et décidé. Puis `equipe-ticket livrer <clé> --pr <n>`.
- Une PR dont la `BASE` est la branche d'un autre ticket se merge après lui : écris-le dans sa description.

**6. Enchaîner.** `PROCHAIN=<clé>` après une livraison : retour à l'étape 3 tout de suite. Un ticket qui attend une réponse : `equipe-ticket suspendre <clé>`, puis `reprendre` quand il repart.

N'utilise jamais `--forcer` sans l'accord de l'utilisateur : il supprime du travail non sauvegardé.
