---
name: tester
description: Lancer l'agent testeur sur un ticket en cours, sur une PR ou sur toute la suite de tests. Utiliser quand on demande de tester (ex. /equipe-dev:tester VIL-51, /equipe-dev:tester #57, /equipe-dev:tester tout).
---
Cible : $ARGUMENTS

- Une clé de ticket (ex. `VIL-51`) : lance `testeur` sur les changements de ce ticket dans son worktree (`equipe-ticket liste --json` donne `dossier`, `branche`, `base`, `port` ; ticket déjà livré : `reprendre` puis `ouvrir`).
- Un numéro de PR `#n` : si c'est une PR de l'équipe, fais comme pour son ticket. Sinon, `testeur` analyse le diff (`gh pr diff <n>`) et dit quels tests manquent, sans exécuter ce code : lancer le code d'une PR extérieure demande l'accord de l'utilisateur.
- `tout` : lance `testeur` sur toute la suite du projet, dans le dossier principal, sans rien modifier.

Rends le résultat (tests lancés, réussis, échoués, erreurs) dans la conversation. Ne publie rien sur GitHub ni dans Jira.
