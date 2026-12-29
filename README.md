# Équipe d'agents dev pour Claude Code

Une équipe (Chef, backend, frontend, testeur, reviewer) qui prend tes tickets, travaille sur chacun dans sa propre copie du code
et te rend une branche prête à relire. Elle s'installe une fois, puis s'adapte à chaque projet.

## Démarrer

**Il te faut** : [Claude Code](https://code.claude.com), `git`, `jq` et [`gh`](https://cli.github.com) connecté (`gh auth login`).
Node.js est utile pour la vérification dans le navigateur. Sous Windows, utilise WSL ou Git Bash.

**1. Installer (une fois par machine)**
```bash
claude plugin marketplace add UrekM4z/equipe-dev
claude plugin install equipe-dev@urek-dev
```
Ou, pour tout installer d'un coup (navigateur, language servers, Jira), depuis une copie de ce dépôt :
`./scripts/installer.sh UrekM4z/equipe-dev --jira --lsp typescript,python`

**2. Adapter à ton projet (une fois par projet)** : ouvre `claude` dans ton projet et lance
```
/equipe-dev:configurer
```
L'équipe détecte ta stack, tes commandes et tes conventions, te pose quelques questions, fait un essai, puis écrit les règles de chaque rôle.
Rien n'est à modifier dans ce dépôt : tes réglages restent dans ton projet.

**3. Travailler**
- Un besoin précis : `/equipe-dev:feature "ajouter l'export CSV"` ou `/equipe-dev:feature ABC-51 ABC-52` (Jira) ou `GH-12` (issue GitHub)
- En autonomie : `claude --agent equipe-dev:chef "/equipe-dev:service"`. Le Chef surveille les tickets et les PR, et distribue le travail.
  Quand ta relecture est demandée sur une PR GitHub, il la fait relire et te rend un compte rendu. C'est toi qui valides et qui écris sur la PR, sauf si tu lui demandes de publier.

## Un ticket = un worktree

Trois tickets back en même temps ? Le Chef lance un agent `backend` par ticket. Chacun a son dossier (`.claude/worktrees/<clé>/`), sa branche et son port.

- **2 tickets en parallèle** par défaut (`ronde.parallele`), les autres attendent. Dès qu'une place se libère, le suivant démarre.
- Deux tickets qui touchent aux mêmes fichiers passent l'un après l'autre. Un ticket qui dépend d'un autre part de sa branche.
- Un hook empêche un agent d'écrire dans ton dossier principal ou dans le ticket d'un autre.
- Un worktree n'est jamais supprimé s'il contient du travail qui n'existe nulle part ailleurs.
- Tes fichiers locaux (`.env`…) sont copiés s'ils sont listés dans `.worktreeinclude`.

**Limite** : les worktrees séparent les fichiers, pas la base de données. Si tes tests modifient une base locale partagée, garde `ronde.parallele` à `1`
ou donne une base à chaque ticket dans `worktrees.preparer`.

## Des questions groupées, des petits tickets rapides

- **Un ticket qui a une question ne bloque que lui.** Le Chef le met de côté, continue les autres, puis pose toutes les questions dans un seul message quand plus rien n'avance sans toi.
  Tu réponds par numéro, ou « ok » pour suivre ses conseils. Pour les voir plus tôt, demande-lui « les questions ».
- **Circuit court** : un petit ticket sans risque (un libellé, une couleur) passe du développeur à la relecture, sans plan détaillé ni testeur.
  Un script contrôle le vrai changement : au-delà de 5 fichiers ou 80 lignes, ou s'il touche un fichier binaire ou sensible (contrat d'API, modèles de données, dépendances, migrations, authentification, CI…), le ticket reprend le circuit normal.

Par défaut, chaque plan attend quand même ton accord. Pour que le Chef enchaîne sans t'attendre, mets `regles.validation` à `"risque"` (voir Garde-fous).

`equipe-ticket liste` montre la file (demande-le à Claude, la commande est fournie par le plugin).

## Réglages

| Fichier | Contenu | Où |
|---|---|---|
| `.claude/arene.json` | source des tickets, branches, worktrees, limites | ton projet |
| `.worktreeinclude` | fichiers ignorés par git à copier dans chaque worktree | ton projet |
| `~/.claude/arene/machine.json` | jours et heures de travail de l'équipe | ta machine |
| `~/.claude/arene/secrets.json` | jeton Jira (droits 600) | ta machine, jamais dans un dépôt |
| `~/.claude/arene/projets/<dépôt>/` | file de tickets et état, séparés par projet | ta machine |

| Clé de `arene.json` | Rôle |
|---|---|
| `tickets.source` | `jira`, `github` (issues avec le label `tickets.label`) ou `aucune` |
| `github.relire_autres` | `false` : le Chef ignore les PR ouvertes par les autres, sauf celles où ta relecture est demandée (`true` par défaut) |
| `git.branche` | nom des branches, avec `{cle}` et `{titre}` |
| `regles.circuit_court` | `false` : tous les tickets suivent le circuit complet (`true` par défaut) |
| `worktrees.preparer` | commande lancée dans chaque nouvelle copie (`npm ci`, `uv sync`…) |
| `ronde.parallele`, `ronde.plafond_jour` | tickets en même temps, nouveaux tickets par jour |

`equipe-diagnostic` dit ce qui manque.

## Commandes

`configurer` · `feature` · `review #57` · `tester <clé>` · `parler <clé> <agent> "…"` · `decouvrir` · `service` · `ronde` · `passation` (toutes préfixées par `/equipe-dev:`)

## Garde-fous

Par défaut, **chaque plan attend ton accord** et **rien n'est poussé** sans que tu le demandes. Jamais de merge, jamais de push sur la branche principale.
Les règles de ton projet (CLAUDE.md, `.claude/rules/`) priment sur celles de l'équipe.

Pour plus d'autonomie, dans `arene.json` : `regles.validation: "risque"` (seuls les plans sensibles attendent) et `regles.push: "brouillon"` (pousse la branche et ouvre une PR en brouillon).

Jira est en lecture seule par défaut. Avec les issues GitHub, seules celles qui portent le label sont prises : sur un dépôt public, c'est toi qui choisis en posant le label.

## Plusieurs machines ou plusieurs comptes

Le compte Claude dépend de la machine : connecte-toi une fois avec `/login` sur chacune. Un ticket commencé ailleurs se reprend si sa branche a été poussée.
Deux comptes sur une même machine : `alias claude-perso='CLAUDE_CONFIG_DIR=~/.claude-perso claude'`.

## Modifier l'équipe

Fais un fork, édite `plugins/equipe-dev/`, lance `./tests/test.sh`, augmente `version` dans `plugin.json`, pousse, puis `./scripts/mettre-a-jour.sh` sur chaque machine.

## Le village

Un village fantasy qui montre l'équipe en direct : chaque agent a son bâtiment et les tickets voyagent de l'un à l'autre.
Un clic sur un personnage montre le déroulé de son travail, et une bulle dit ce qui t'attend. Pour agir, tu parles au Chef dans la conversation. Un dragon attaque en cas de bug critique.

C'est un plugin à part (`equipe-dev-arene`), facultatif, qui complète l'équipe. Il demande une version récente de Claude Code. Une fois la marketplace ajoutée (étape 1) :
```bash
claude plugin install equipe-dev-arene@urek-dev
```
Relance `claude` dans ton projet, puis tape `/arene`. Le village s'ouvre aussi tout seul, à côté de la conversation, au premier agent lancé.
Sans ticket en cours, `/arene demo` joue un exemple.

`installer.sh` et `mettre-a-jour.sh` ne s'occupent que de l'équipe. Pour mettre le village à jour :
```bash
claude plugin marketplace update urek-dev
claude plugin update equipe-dev-arene@urek-dev
```
Toutes les commandes et l'état d'avancement sont dans [`village/README.md`](village/README.md).

## Licence

[MIT](LICENSE) : utilise, copie et adapte l'équipe librement. Seul le propriétaire modifie ce dépôt ; pour ta propre version, fais un fork.
