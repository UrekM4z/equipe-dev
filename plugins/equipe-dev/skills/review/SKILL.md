---
name: review
description: Faire relire une ou plusieurs pull requests GitHub du dépôt par l'agent reviewer, sans rien publier. Utiliser quand on demande de relire une PR (ex. /equipe-dev:review #57 #56).
---
PR à relire : $ARGUMENTS (numéros `#n`, et éventuellement `--securite` pour ne regarder que sécurité et bugs).

1. Pour chaque PR, récupère ses infos avec `gh pr view <n> --json number,title,author,headRefName,baseRefName,statusCheckRollup`
   et son diff avec `gh pr diff <n>`. Ne fais aucun checkout qui écraserait des changements locaux non commités.
2. Lance l'agent `reviewer` avec le diff de la PR et sa description. Précise « sécurité et bugs uniquement » si `--securite` est présent.
   Dans sa réponse, le reviewer cite la PR (`#n`) au début, puis ses remarques classées BLOQUANT / À CORRIGER / SUGGESTION.
3. Rends le rapport dans la conversation. **Ne publie rien sur GitHub** (ni commentaire, ni review, ni approbation, ni merge),
   sauf si l'utilisateur le demande ensuite explicitement. C'est lui qui valide et qui écrit sur la PR.
   S'il te confie la publication, son accord vaut pour cette PR seulement : publie les remarques qu'il a retenues en simple commentaire
   (`gh pr review <n> --comment`). N'approuve et ne demande des changements que s'il l'a dit en toutes lettres.
4. S'il y a des points BLOQUANT sur une PR de l'équipe (branche créée par `/equipe-dev:feature`), propose de renvoyer
   le ticket à l'agent qui l'a réalisé (backend ou frontend). Attends le go de l'utilisateur avant de le faire.
