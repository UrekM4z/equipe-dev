---
name: decouvrir
description: Découverte d'un projet par le Chef - repère la stack, les commandes, l'architecture et les conventions du dépôt, puis écrit les règles de chaque rôle pour que l'équipe s'intègre au projet. Lancé par la ronde à l'arrivée sur un projet ou quand les fichiers clés changent, ou à la main.
---
But : que chaque agent travaille **comme les gens de ce projet**, pas comme une équipe générique.

1. **Lire ce qui existe déjà** (ne jamais le contredire) : CLAUDE.md, AGENTS.md, `.claude/rules/`, README, CONTRIBUTING,
   docs/ d'architecture, modèle de PR (`.github/pull_request_template.md`), CODEOWNERS.
2. **Observer le dépôt** :
   - stack et versions : package.json / pyproject / go.mod / pom.xml…, frameworks et bibliothèques déjà utilisés (état, HTTP, ORM, validation, UI) ;
   - commandes : installer, lancer, lint, format, typer, tester, construire (scripts, Makefile, CI dans `.github/workflows/`) ;
   - architecture : dossiers, couches, où vont les nouveaux fichiers, comment les modules s'appellent ;
   - style : nommage, gestion des erreurs, logs, tests (outil, emplacement, fixtures, mocks), à partir de 3-4 fichiers récents de chaque type ;
   - Git : format des commits (`git log -30 --format=%s`), noms de branches, taille habituelle des PR ;
   - Tickets (Jira ou issues GitHub) : format des clés, types de tickets, ce que veut dire « prêt ».
3. **Écrire le contexte** (emplacement selon `contexte.emplacement` dans `.claude/arene.json`) :
   - `depot` : `.claude/rules/equipe-*.md`, proposés à l'utilisateur dans un worktree (`equipe-ticket ajouter contexte "règles de l'équipe"`, puis PR en brouillon si l'utilisateur la demande), jamais poussés sans son accord ;
   - `local` (par défaut) : mêmes fichiers dans `~/.claude/rules/projets/<dépôt>/`, importés depuis un `CLAUDE.local.md`
     ajouté à `.git/info/exclude` : rien n'apparaît pour les collègues.
   Dans les deux cas, ajoute `.claude/agent-memory-local/` à `.git/info/exclude` (mémoire des agents, propre à la machine).
   Fichiers, chacun court (moins de 80 lignes), avec des exemples tirés du dépôt (`chemin:ligne`) :
   - `equipe-projet.md` : stack, commandes exactes, architecture, interdits, format des commits et des PR ;
   - `equipe-frontend.md` (`paths:` les dossiers front) · `equipe-backend.md` (`paths:` les dossiers back) ·
     `equipe-tests.md` (`paths:` les tests) · `equipe-review.md` : ce qui compte en relecture dans ce projet.
4. **Résumer** dans la discussion Équipe : 5-6 lignes (stack, commandes, 3 conventions clés, ce qui manque ou est flou),
   et note dans `contexte.json` du dossier affiché par `equipe-ticket etat` : date, commit, empreinte des fichiers clés (pour savoir quand redécouvrir).
5. Vérifie que `worktrees.preparer` suffit pour lancer les tests dans une copie neuve ; sinon, propose la correction.
6. Si le projet n'a ni tests ni lint, ne les invente pas : signale-le à l'utilisateur et demande ce qu'il veut.
