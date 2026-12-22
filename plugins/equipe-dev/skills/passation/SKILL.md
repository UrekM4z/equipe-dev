---
name: passation
description: Écrire ou relire la note de passation du projet pour reprendre le travail sur une autre machine sans rien réexpliquer. Utiliser en fin et en début de session.
---
Emplacement de la note :
- si le CLAUDE.md du projet en indique un (ex. un fichier hors repo), l'utiliser ;
- sinon `docs/PASSATION.md` dans le dépôt.

Si on reprend le travail : lis la note, `git log -10 --oneline`, `git status` et `equipe-ticket liste`, puis résume où on en est et la prochaine action.

Si on termine une session : réécris la note avec exactement ces sections, en 30 lignes maximum :
- Objectif en cours
- Fait (avec hash des commits)
- En cours / bloqué
- Prochaines actions (dans l'ordre)
- Décisions prises et pourquoi

Les tickets faits dans un worktree n'y mettent qu'une ligne (clé, état, branche, PR) : leur détail est dans la description de leur PR, et une branche poussée se retrouve toute seule sur une autre machine avec `equipe-ticket ouvrir`.

Si la note est dans le dépôt : propose le commit (message selon les conventions du projet, à défaut `docs: passation`) et le push, et ne les fais qu'après accord de l'utilisateur. Ne jamais commiter une note de passation dans un dépôt d'équipe (ex. repos d'entreprise) : la garder hors repo.
