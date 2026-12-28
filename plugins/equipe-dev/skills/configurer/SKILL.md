---
name: configurer
description: Première configuration de l'équipe sur un projet ou une machine - détecte la stack, pose les quelques questions utiles, écrit les réglages et vérifie que tout marche. À lancer une fois par projet par tout nouvel utilisateur, ou pour changer les réglages.
---
But : qu'une personne qui vient d'installer le plugin ait une équipe adaptée à **son** projet en quelques minutes, sans éditer de JSON.
Modèles : `${CLAUDE_PLUGIN_ROOT}/modeles/`. Si `.claude/arene.json` existe déjà, pars de lui et ne change que ce qui est demandé.

1. **État des lieux** : lance `equipe-diagnostic`. S'il manque `git`, `jq` ou un premier commit, donne la commande d'installation adaptée au système et arrête-toi.
2. **Détecter sans demander** (montre ce que tu as trouvé, avec le fichier qui le prouve) :
   - dépôt GitHub (`git remote get-url origin`) et branche principale ;
   - format des branches et des commits, langue du dépôt (`git branch -r`, `git log -30 --format=%s`) ;
   - commande qui prépare une copie neuve du projet, d'après le lockfile ou la CI (`npm ci`, `pnpm install --frozen-lockfile`, `uv sync`, `composer install`, `bundle install`…) ;
   - fichiers locaux ignorés par git dont l'appli a besoin (`.env`, `.env.local`…) : leur **nom** seulement, n'affiche jamais leur contenu ;
   - ressources partagées entre deux copies : base de données locale, ports écrits en dur, docker compose.
3. **Demander seulement ce qui ne se devine pas**, en une fois, avec une réponse conseillée :
   - d'où viennent les tickets : Jira, issues GitHub (label `equipe-dev`), ou aucune source (l'utilisateur les donne à la main) ;
   - `local` (rien de visible pour les collègues, conseillé dans une entreprise) ou `depot` (réglages partagés avec l'équipe humaine) ;
   - autonomie, à choisir en connaissance de cause : `regles.validation` = `toujours` (conseillé : tu valides chaque plan) ou `risque` (seulement les plans sensibles),
     et `regles.push` = `demande` (conseillé : rien n'est poussé sans toi) ou `brouillon` (pousse la branche et ouvre une PR en brouillon) ;
   - jours et heures où l'équipe peut travailler sur cette machine, si `~/.claude/arene/machine.json` n'existe pas ;
   - `github.relire_autres` : `true` (le Chef fait relire les PR ouvertes par les autres, sans rien publier) ou `false` (conseillé sur un dépôt très actif : il les ignore, sauf celles où la relecture de l'utilisateur est demandée sur GitHub) ;
   - nombre de tickets en parallèle : 2 conseillé, **1 si les tickets partagent une base locale** que les tests modifient.
4. **Écrire** :
   - `.claude/arene.json` à partir du modèle : retire la section `jira` et `ronde.jql` si Jira n'est pas utilisé ; ne laisse aucun `<…>` ;
     `git.branche` accepte `{cle}` et `{titre}` et suit le format du dépôt ;
   - `.worktreeinclude` si des fichiers locaux sont nécessaires (un motif par ligne, syntaxe `.gitignore`) ;
   - `~/.claude/arene/machine.json` ;
   - en mode `local` : ajoute `/.claude/arene.json` et `/.worktreeinclude` à `.git/info/exclude`, sauf s'ils sont déjà suivis par git.
     En mode `depot` : laisse-les non commités et dis-le à l'utilisateur.
   - Jamais de secret dans ces fichiers. Pour Jira, l'utilisateur remplit lui-même `~/.claude/arene/secrets.json`
     (modèle `secrets.exemple.json`, puis `chmod 600`) ; ne lui demande pas de coller son jeton dans la conversation.
5. **Vérifier** : relance `equipe-diagnostic`, puis fais un essai réel :
   `equipe-ticket ajouter ESSAI "essai de configuration"`, `equipe-ticket ouvrir ESSAI`, lance les tests du projet dans le `DOSSIER` affiché,
   puis `equipe-ticket fermer ESSAI --forcer` (seul cas où `--forcer` est permis sans demander). Si la préparation ou les tests échouent, corrige `worktrees.preparer` ou `.worktreeinclude` et recommence.
6. **Apprendre le projet** : lance `/equipe-dev:decouvrir`.
7. **Résumer** en 6 lignes maximum : stack, source des tickets, tickets en parallèle, ce qui manque, et la commande pour démarrer
   (`claude --agent equipe-dev:chef "/equipe-dev:service"`, ou `/equipe-dev:feature <demande>` pour un seul ticket).
