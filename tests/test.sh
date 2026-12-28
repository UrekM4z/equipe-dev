#!/usr/bin/env bash
# Tests des scripts, sur un dépôt jetable et sans réseau (gh et curl sont simulés). Usage : ./tests/test.sh
set -uo pipefail
P="$(cd "$(dirname "${BASH_SOURCE[0]}")/../plugins/equipe-dev" && pwd)"
T=$(mktemp -d); T=$(cd "$T" && pwd -P); trap 'rm -rf "$T"' EXIT
export EQUIPE_ARENE="$T/arene" GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t GIT_CONFIG_GLOBAL=/dev/null
mkdir -p "$T/faux" "$EQUIPE_ARENE"
printf '#!/bin/bash\ncase "$*" in *pulls/*) cat "%s/pr" ;; *issues*) cat "%s/issues";; *pulls*) cat "%s/prs";; *user*) echo moi;; esac\n' "$T" "$T" "$T" > "$T/faux/gh"; chmod +x "$T/faux/gh"
export PATH="$T/faux:$PATH"; echo '[]' > "$T/issues"; echo '[]' > "$T/prs"; : > "$T/pr"
OK=0; RATE=0
oui() { if [ "$2" = "$3" ]; then OK=$((OK+1)); echo "✓ $1"; else RATE=$((RATE+1)); echo "✗ $1"; echo "   attendu : $2"; echo "   obtenu  : $3"; fi; }
contient() { case "$3" in *"$2"*) oui "$1" 1 1;; *) oui "$1" "…$2…" "$3";; esac; }
et() { "$P/bin/equipe-ticket" "$@" 2>&1; }
chemin() { cygpath -m "$1" 2>/dev/null || printf '%s' "$1"; }   # sous Windows, jq reçoit les chemins en C:/...
val() { et liste --json | jq -r --arg k "$1" ".tickets[\$k].$2"; }

git init -q --bare -b main "$T/distant.git"; git clone -q "$T/distant.git" "$T/projet avec espace" 2>/dev/null; cd "$T/projet avec espace" || exit 1
git checkout -q -b main 2>/dev/null; mkdir -p api .claude
printf '.env\nnode_modules/\nautre.log\n' > .gitignore; echo a > api/a.txt; echo '.env' > .worktreeinclude
git add . && git commit -qm init && git push -q -u origin main 2>/dev/null; git remote set-head origin main
echo SECRET=1 > .env; echo x > autre.log
cat > .claude/arene.json <<'J'
{"tickets":{"source":"github","label":"equipe-dev"},"github":{"depot":"o/r"},"worktrees":{"preparer":"echo $PORT > node_modules_ok && mkdir -p node_modules && mv node_modules_ok node_modules/"},"ronde":{"parallele":2,"plafond_jour":10,"veille_secondes":0}}
J
R=$PWD; W="$R/.claude/worktrees"

echo "— Trois tickets back en même temps"
et ajouter ABC-1 "Écrire l'API d'export" --fichiers api/export/ >/dev/null
et ajouter ABC-2 'Titre $(touch pirate) `x`' --fichiers api/b.txt >/dev/null
et ajouter ABC-3 "Trois" --fichiers api/c.txt >/dev/null
contient "ouvre le 1er" "PREPARATION=ok" "$(et ouvrir ABC-1)"
et ouvrir ABC-2 >/dev/null
contient "le 3e attend" "limite de 2" "$(et ouvrir ABC-3)"
oui "branches distinctes" "equipe/ABC-1-ecrire-l-api-d-export" "$(git -C "$W/ABC-1" branch --show-current)"
oui "titre hostile inoffensif" "non" "$([ -e pirate ] && echo oui || echo non)"
oui "ports distincts" "4110 4120" "$(val ABC-1 port) $(val ABC-2 port)"
oui "préparation avec le bon port" "4120" "$(cat "$W/ABC-2/node_modules/node_modules_ok")"
oui ".env copié, autre.log non" "SECRET=1 non" "$(cat "$W/ABC-1/.env") $([ -e "$W/ABC-1/autre.log" ] && echo oui || echo non)"
oui "dossier principal propre" "?? .claude/arene.json" "$(git status --porcelain -uall)"
echo 1 > "$W/ABC-1/api/n.txt"
oui "fichiers isolés" "non non" "$([ -e api/n.txt ] && echo oui || echo non) $([ -e "$W/ABC-2/api/n.txt" ] && echo oui || echo non)"

echo "— Livraison et file"
contient "refuse de livrer sans commit" "non commités" "$(et livrer ABC-1)"
git -C "$W/ABC-1" add . && git -C "$W/ABC-1" commit -qm un
contient "livrer libère la place" "PROCHAIN=ABC-3" "$(et livrer ABC-1 --pr '#7')"
contient "refuse de supprimer un travail non poussé" "que sur cette machine" "$(et fermer ABC-1)"
oui "worktree toujours là" "oui" "$([ -d "$W/ABC-1" ] && echo oui)"
et ajouter ABC-4 "Dépend de 1" --apres ABC-1 >/dev/null; et ajouter ABC-5 "Même dossier" --fichiers api >/dev/null
et suspendre ABC-2 >/dev/null; et ouvrir ABC-4 >/dev/null
oui "un ticket dépendant part de la branche du premier" "1" "$(cat "$W/ABC-4/api/n.txt")"
et ouvrir ABC-3 >/dev/null; et suspendre ABC-4 >/dev/null
contient "fichiers en commun : l'un après l'autre" "mêmes fichiers que ABC-3" "$(et ouvrir ABC-5)"
contient "correction : même worktree" "DOSSIER=$(chemin "$W/ABC-1")" "$(et suspendre ABC-3 >/dev/null; et reprendre ABC-1 >/dev/null; et ouvrir ABC-1)"
et livrer ABC-1 >/dev/null; git -C "$W/ABC-1" push -q -u origin HEAD 2>/dev/null; echo mergee > "$T/pr"
contient "nettoyer ferme une PR mergée" "ABC-1 fermé" "$(et nettoyer)"
oui "worktree supprimé" "non" "$([ -d "$W/ABC-1" ] && echo oui || echo non)"
et ajouter ABC-9 "A valider" --a-valider >/dev/null; contient "attend l'accord" "a-valider" "$(et ouvrir ABC-9)"
contient "clé invalide refusée" "invalide" "$(et ajouter ../x t)"

contient "PR notée après coup" "PR #12" "$(et pr ABC-3 "#12")"
oui "PR enregistrée" 12 "$(val ABC-3 pr)"

echo "— Reprise depuis une autre machine"
git push -q origin main:refs/heads/equipe/ABC-6-suite; et ajouter ABC-6 "suite" >/dev/null
contient "branche distante retrouvée" "autre machine" "$(et ouvrir ABC-6)"

echo "— Ajouts simultanés"
for i in 1 2 3 4 5 6 7 8; do et ajouter "P-$i" p >/dev/null & done; wait
oui "aucun ticket perdu" "8" "$(et liste --json | jq '[.tickets | keys[] | select(startswith("P-"))] | length')"

echo "— Garde"
g() { jq -n --arg t "equipe-dev:$1" --arg i "$2" --arg o "$3" --arg v "$4" --arg c "${5:-$R}" '{hook_event_name:"PreToolUse",agent_type:$t,agent_id:$i,tool_name:$o,cwd:$c,tool_input:(if $o=="Bash" then {command:$v} else {file_path:$v} end)}' | "$P/scripts/garde.sh" | jq -r '.hookSpecificOutput.permissionDecision // "?"' | grep . || echo permis; }
oui "écrire dans le dossier principal : bloqué" deny "$(g backend a1 Edit "$R/api/a.txt")"
oui "écrire dans son worktree : permis" permis "$(g backend a1 Write "$W/ABC-2/nouveau/x.txt")"
oui "écrire chez un autre ticket : bloqué" deny "$(g backend a1 Edit "$W/ABC-6/api/a.txt")"
oui "un autre agent, un autre ticket : permis" permis "$(g backend a2 Edit "$W/ABC-6/api/a.txt")"
oui "chemin avec .. : bloqué" deny "$(g backend a2 Edit "$W/ABC-6/../../../api/a.txt")"
oui "commit dans le dossier principal : bloqué" deny "$(g backend a1 Bash "git add . && git commit -m x")"
oui "git -C vers le dossier principal : bloqué" deny "$(g backend a1 Bash "git -C '$R' checkout main")"
oui "worktree puis git -C ailleurs : bloqué" deny "$(g backend a1 Bash "cd '$W/ABC-2' && git -C '$R' commit -m x")"
oui "git -C vers son worktree : permis" permis "$(g backend a1 Bash "git -C '$W/ABC-2' -c user.name=x commit -m 'fix: y'")"
oui "commit dans son worktree : permis" permis "$(g backend a1 Bash "cd '$W/ABC-2' && git commit -m x")"
oui "commit chez un autre : bloqué" deny "$(g backend a1 Bash "cd '$W/ABC-6' && git commit -m x")"
oui "lecture git : permis" permis "$(g backend a1 Bash "git log -3 && git status")"
oui "git stash : bloqué" deny "$(g backend a1 Bash "cd '$W/ABC-2' && git stash")"
oui "un agent ne pousse pas" "deny deny" "$(g backend a1 Bash "cd '$W/ABC-2' && git push -u origin HEAD") $(g reviewer a3 Bash "gh pr merge 7")"
oui "lecture GitHub : permis" permis "$(g reviewer a3 Bash "gh pr diff 7 && gh pr view 7")"
oui "mémoire de l'agent : permis" permis "$(g backend a1 Write "$R/.claude/agent-memory-local/backend/M.md")"
oui "reviewer ne modifie pas le code" deny "$(g reviewer a3 Edit "$W/ABC-2/api/a.txt")"
oui "autres agents non concernés" permis "$(jq -n --arg f "$R/api/a.txt" --arg c "$R" '{agent_type:"Explore",agent_id:"z",tool_name:"Edit",cwd:$c,tool_input:{file_path:$f}}' | "$P/scripts/garde.sh" | grep . || echo permis)"
N=mcp__plugin_equipe-dev_playwright__browser_navigate
oui "navigateur : un seul à la fois" "permis deny" "$(g frontend b1 $N x) $(g testeur b2 $N x)"
jq -n --arg c "$R" '{hook_event_name:"SubagentStop",agent_type:"equipe-dev:frontend",agent_id:"b1",cwd:$c}' | "$P/scripts/garde.sh"
oui "navigateur libéré à la fin de l'agent" permis "$(g testeur b2 $N x)"

mkdir -p "$T/espion"; printf '#!/bin/bash\necho x >> "%s/appels"\nexec "%s" "$@"\n' "$T" "$(type -P jq)" > "$T/espion/jq"; chmod +x "$T/espion/jq"
appels() { : > "$T/appels"; printf '%s' "$1" | PATH="$T/espion:$PATH" "$P/scripts/garde.sh" >/dev/null; grep -c . "$T/appels"; }
oui "hors équipe : jq jamais lancé" 0 "$(appels '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"git push"}}')"
oui "agent, commande sans git : un seul jq" 1 "$(appels '{"hook_event_name":"PreToolUse","agent_type":"equipe-dev:backend","agent_id":"a1","tool_name":"Bash","tool_input":{"command":"ls"}}')"
oui "git push sur une autre ligne : bloqué" deny "$(g backend a1 Bash "echo 'l'\''été'
git push")"
oui "valeur piégée jamais exécutée" "permis non" "$(g backend a1 Bash "echo '; touch \"$T/pirate\"; ' \$(touch \"$T/pirate\")") $([ -e "$T/pirate" ] && echo oui || echo non)"

echo "— Veille"
echo '[{"number":1,"title":"ancien"}]' > "$T/issues"
v() { VEILLE_PASSAGES=$1 "$P/scripts/veille.sh" 2>&1; }
et suspendre ABC-6 >/dev/null
oui "premier passage silencieux" "" "$(v 1)"
echo '[{"number":1,"title":"ancien"},{"number":2,"title":"neuf"},{"number":3,"title":"une PR","pull_request":{}}]' > "$T/issues"
S=$(v 1); contient "nouvelle issue signalée" "GH-2 «neuf»" "$S"; contient "une seule nouveauté" "VEILLE 1 " "$S"
S=$(v 4); contient "place libre signalée" "peut démarrer" "$S"; oui "signalée une seule fois" "1" "$(printf '%s\n' "$S" | grep -c .)"
echo '[{"number":9,"title":"la notre","user":{"login":"x"},"updated_at":"1","draft":true,"head":{"ref":"equipe/ABC-6-suite"}}]' > "$T/prs"; v 1 >/dev/null
sed 's/"updated_at":"1"/"updated_at":"2"/' "$T/prs" > "$T/p2" && mv "$T/p2" "$T/prs"
contient "PR de l'équipe reconnue par sa branche" "PR #9 de l'équipe" "$(v 1)"

echo '[{"number":20,"title":"externe","user":{"login":"x"},"updated_at":"1","draft":false,"head":{"ref":"autre"}}]' > "$T/prs"
contient "PR d'un autre signalée par défaut" "PR #20 «externe» de x à relire" "$(v 1)"
jq '.github.relire_autres = false' .claude/arene.json > "$T/conf" && cp "$T/conf" .claude/arene.json
echo '[{"number":21,"title":"externe","user":{"login":"x"},"updated_at":"1","draft":false,"head":{"ref":"autre"}},{"number":9,"title":"la notre","user":{"login":"x"},"updated_at":"3","draft":true,"head":{"ref":"equipe/ABC-6-suite"}}]' > "$T/prs"
S=$(v 1); contient "relire_autres=false : PR de l'équipe toujours suivie" "PR #9 de l'équipe" "$S"; contient "relire_autres=false : PR d'un autre ignorée" "VEILLE 1 " "$S"

# Claude Code n'arme le moniteur que si le skill porte son nom complet, <plugin>:<skill> : la forme courte ne démarre rien et ne dit rien.
Q=$(jq -r '.[] | select(.name == "veille") | .when' "$P/monitors/monitors.json")
oui "la veille démarre avec le nom complet du skill" "on-skill-invoke:$(jq -r .name "$P/.claude-plugin/plugin.json"):service" "$Q"
oui "ce skill existe" oui "$([ -f "$P/skills/${Q##*:}/SKILL.md" ] && echo oui || echo non)"
contient "diagnostic : veille active" "✓ veille" "$("$P/bin/equipe-diagnostic" 2>&1)"
touch -t 202001010000 "$EQUIPE_ARENE/projets/o_r/veille.json"
contient "diagnostic : veille arrêtée" "! veille : ne tourne pas" "$("$P/bin/equipe-diagnostic" 2>&1)"

echo "— Diagnostic et modèle"
contient "diagnostic du projet" "issues GitHub (label equipe-dev)" "$("$P/bin/equipe-diagnostic" 2>&1)"
cp "$P/modeles/arene.json" .claude/arene.json
oui "un modèle non rempli n'est jamais utilisé tel quel" "" "$(. "$P/scripts/commun.sh"; CONF=.claude/arene.json; cfg .jira.site)$(. "$P/scripts/commun.sh"; CONF=.claude/arene.json; cfg .github.depot)"

echo; echo "$OK réussis, $RATE échoués"; [ $RATE = 0 ]
