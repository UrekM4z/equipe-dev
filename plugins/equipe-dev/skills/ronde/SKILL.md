---
name: ronde
description: Ronde du Chef - traite les nouveaux tickets (Jira ou issues GitHub) et les PR et distribue le travail à l'équipe. Lancée quand la veille (script sans IA) écrit une ligne VEILLE, à la prise de service, ou à la main.
---
Ronde de traitement. Si elle est lancée par une ligne `VEILLE`, ne regarde que les éléments cités (pas de recherche complète) ; sinon, fais le tour complet. Réglages : `.claude/arene.json` (sans secret) et
`~/.claude/arene/machine.json` (horaires et profil de cette machine). `<état>` = dossier affiché par `equipe-ticket etat`, propre à ce projet. Mémoire de la ronde : `<état>/ronde.json`
(dernière ronde, tickets et PR déjà vus, pause).

1. **Garde-fous** : si la ronde est en pause, ou hors des horaires de la machine,
   note-le dans `ronde.json` et arrête-toi sans rien écrire à l'utilisateur.
1 bis. **Contexte du projet** : s'il n'y a pas encore de contexte pour ce dépôt (`<état>/contexte.json`), ou si un fichier clé a changé
   depuis (dépendances, config de lint/tests, CI, CLAUDE.md, AGENTS.md), lance `/equipe-dev:decouvrir` avant de distribuer du travail.
   Toutes les 10 rondes, relis les mémoires des agents et propose les leçons qui reviennent comme nouvelles règles.
2. **Tickets**, selon `tickets.source` :
   - `jira` : JQL `ronde.jql` ; `github` : issues ouvertes avec le label `tickets.label` (`gh issue list --label …`), clé `GH-<n>` ; `aucune` : rien à chercher.
   - Garde ceux qui ne sont ni dans `ronde.json`, ni dans `equipe-ticket liste --json`.
   - Si une branche distante ou une PR porte déjà la clé, quelqu'un ou une autre machine s'en occupe : ne le démarre pas sans demander.
3. **GitHub** (`gh`) :
   - PR où la relecture de l'utilisateur est demandée → pour le `reviewer`, **quelle que soit la valeur de `github.relire_autres`** :
     `gh pr list --search "draft:false user-review-requested:@me" --json number,title,author,headRefOid`.
     Note dans `ronde.json` le numéro et le commit relu (`headRefOid`), et ne relis pas deux fois le même commit ;
   - autres PR ouvertes, pas en brouillon, pas créées par l'équipe et sans relecture de l'équipe → pour le `reviewer`.
     **Si `github.relire_autres` vaut `false`, ignore-les** : ni relecture, ni ligne dans le compte rendu ;
   - PR de l'équipe avec un nouveau commentaire de relecture ou une CI rouge → retour à l'agent qui l'a réalisée.
4. **Décider** :
   - **tous** les nouveaux tickets : fais le plan et mets-les dans la file (`/equipe-dev:feature`, étapes 1 et 2), même si aucune place n'est libre.
     Un ticket qui a une question ne retient pas les autres.
     La file applique la limite en parallèle, le plafond du jour, les dépendances et les fichiers en commun ;
   - démarre ce que `equipe-ticket suivant` propose (étapes 3 à 7), aussi quand la veille écrit `file : <clé> peut démarrer` ;
   - relecture demandée à l'utilisateur : lance `/equipe-dev:review #n` sans attendre son accord, car rien n'est publié. Au plus `ronde.parallele` relectures à la fois, puis enchaîne.
     Elles ne passent pas par la file et ne comptent pas dans le plafond du jour ;
   - autre nouvelle PR externe (sauf si `github.relire_autres` vaut `false`) : lance `/equipe-dev:review #n` ;
   - retour de relecture ou CI rouge sur une PR de l'équipe : `equipe-ticket reprendre <clé>`, puis `ouvrir` quand c'est son tour (même worktree, même branche),
     et envoie le détail à l'agent concerné (`SendMessage` ou nouvel agent avec `DOSSIER`) ;
   - `equipe-ticket nettoyer` supprime les worktrees des PR mergées.
5. **Compte rendu** : mets à jour `ronde.json` et `<état>/journal.json` (le village les lit).
   S'il y a du nouveau, écris 2 à 4 lignes : « 📯 Ronde 14:30 · VIL-53 → plan à valider · PR #58 → Marchand ». Sinon, rien.
   Des questions attendent (`equipe-ticket questions`) : pose-les si `equipe-ticket suivant` affiche `A_POSER`, sinon dis seulement combien il y en a.

Jamais : merger, pousser sur la branche principale, supprimer une branche distante, publier une relecture que l'utilisateur n'a pas demandé de publier,
changer Jira si `jira.ecrire` n'est pas true.
