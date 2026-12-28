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
{"tickets":{"source":"github","label":"equipe-dev"},"github":{"depot":"o/r"},"worktrees":{"preparer":"echo $PORT > node_modules_ok && mkdir -p node_modules && mv node_modules_ok node_modules/"},"ronde":{"parallele":2,"plafond_jour":40,"veille_secondes":0}}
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

echo "— Questions groupées et circuit court"
export EQUIPE_ARENE="$T/arene2"
contient "un ticket avec question attend, sans la réclamer tout de suite" "PROCHAIN=" "$(et ajouter Q-1 "Un" --question "CSV ou PDF ?" --question 'Et $(touch pirate) ?')"
oui "ajouter n'affiche pas A_POSER" "" "$(et ajouter Q-2 "Deux" --question "Quel titre ?" | grep A_POSER)"
et ajouter Q-3 "Trois" >/dev/null; et ajouter Q-4 "Quatre" >/dev/null; et ouvrir Q-3 >/dev/null
S=$(et question Q-3 "Quelle page ?"); contient "la question libère la place" "PROCHAIN=Q-4" "$S"
oui "ticket de côté, worktree gardé" "suspendu oui" "$(val Q-3 etat) $([ -d "$W/Q-3" ] && echo oui)"
et ouvrir Q-4 >/dev/null
oui "rien à poser tant qu'un ticket avance" "" "$(et suivant | grep A_POSER)"
echo x > "$W/Q-4/x.txt"; git -C "$W/Q-4" add . && git -C "$W/Q-4" commit -qm x
contient "tout est posé quand plus rien n'avance" "A_POSER=3" "$(et livrer Q-4)"
S=$(et questions); oui "toutes les questions ensemble" 4 "$(printf '%s\n' "$S" | grep -c '  ? ')"
contient "question gardée telle quelle" 'Et $(touch pirate) ?' "$S"; oui "question hostile inoffensive" non "$([ -e pirate ] && echo oui || echo non)"
contient "pas de validation sans réponse" "question sans réponse" "$(et valider Q-1)"
contient "pas de reprise sans réponse" "question sans réponse" "$(et reprendre Q-3)"
contient "répondre relance le ticket commencé" "PROCHAIN=Q-3" "$(et repondre Q-3 "L'accueil")"
oui "question et réponse gardées pour l'agent" "Quelle page ? L'accueil" "$(val Q-3 'reponses[0] | "\(.questions[0]) \(.reponse)"')"
et repondre Q-1 "CSV" >/dev/null; oui "répondre ne vaut pas validation du plan" a-valider "$(val Q-1 etat)"
contient "puis le plan se valide" "PROCHAIN=" "$(et valider Q-1)"; oui "plan validé" attente "$(val Q-1 etat)"
contient "question vide refusée" "vide" "$(et question Q-3 "  ")"
contient "répondre sans question refusé" "pas de question" "$(et repondre Q-3 oui)"
et ajouter Q-5 "Pause" >/dev/null; et ouvrir Q-3 >/dev/null; et suspendre Q-3 >/dev/null
oui "une simple pause n'est pas une question" "" "$(et questions | grep Q-3)"

court() { et ajouter "$1" "Petit" --court >/dev/null; et ouvrir "$1"; }
change() { mkdir -p "$(dirname "$W/$1/$2")"; seq "$3" > "$W/$1/$2"; git -C "$W/$1" add . && git -C "$W/$1" commit -qm c; }
contient "le circuit est annoncé à l'ouverture" "CIRCUIT=court" "$(court C-1)"
contient "rien de commité : pas de circuit court" "aucun changement" "$(et livrer C-1)"
change C-1 api/libelle.txt 3; oui "petit changement : circuit court" "CIRCUIT=court" "$(et controler C-1)"
contient "et livraison directe" "C-1 livré" "$(et livrer C-1)"
court C-2 >/dev/null; change C-2 api/gros.txt 81
contient "trop gros : livraison refusée même sans contrôle" "dépasse le circuit court (81 lignes" "$(et livrer C-2)"
contient "trop gros : circuit normal" "CIRCUIT=normal (81 lignes" "$(et controler C-2)"
contient "le circuit normal est retenu" "CIRCUIT=normal" "$(et ouvrir C-2)"; et livrer C-2 >/dev/null
court C-3 >/dev/null; change C-3 "db/Migrations/1 é.txt" 1; contient "fichier sensible : circuit normal" "fichier sensible : db/Migrations/1 é.txt" "$(et controler C-3)"; et livrer C-3 >/dev/null
court C-4 >/dev/null; for i in 1 2 3 4 5 6; do change C-4 "api/f$i.txt" 1; done; contient "trop de fichiers : circuit normal" "6 fichiers" "$(et controler C-4)"; et livrer C-4 >/dev/null
n=5; for f in api/v1/routes.py task/serializers.py src/router/index.ts app/UserController.php app/UserDto.java app/models.py api/openapi.yaml; do
  court "C-$n" >/dev/null; change "C-$n" "$f" 1; contient "contrat d'API ou modèle : $f" "CIRCUIT=normal (fichier sensible : $f)" "$(et controler "C-$n")"; et livrer "C-$n" >/dev/null; n=$((n+1)); done
court C-20 >/dev/null; printf 'a\0b' > "$W/C-20/logo.png"; git -C "$W/C-20" add . && git -C "$W/C-20" commit -qm c
contient "fichier binaire : livraison refusée" "fichier binaire : logo.png" "$(et livrer C-20)"; contient "fichier binaire : circuit normal" "CIRCUIT=normal (fichier binaire" "$(et controler C-20)"; et livrer C-20 >/dev/null
court C-21 >/dev/null; change C-21 src/Modele3D.vue 1; oui "fichier ordinaire : toujours en circuit court" "CIRCUIT=court" "$(et controler C-21)"
et question C-21 "Quelle couleur ?" >/dev/null; oui "question en cours de route : circuit normal" null "$(val C-21 court)"
contient "un ticket normal reste normal" "CIRCUIT=normal" "$(et ouvrir Q-1)"
contient "pas de circuit court avec une question" "circuit normal" "$(et ajouter C-30 "Petit" --court --question "Quoi ?")"
jq '.regles.circuit_court = false' .claude/arene.json > "$T/conf"; cp .claude/arene.json "$T/avant"; cp "$T/conf" .claude/arene.json
contient "circuit court désactivable" "désactivé" "$(et ajouter C-31 "Petit" --court)"; oui "et non retenu" null "$(val C-31 court)"
cp "$T/avant" .claude/arene.json; export EQUIPE_ARENE="$T/arene"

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
unset CLAUDE_PID   # les tests peuvent être lancés depuis Claude Code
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

echo "— Relectures demandées sur GitHub (relire_autres=false)"
prs() { jq -n --argjson r "$1" --argjson b "$2" --arg m "$3" '[{number:30,title:"à moi",user:{login:"x"},updated_at:$m,draft:$b,head:{ref:"autre"},requested_reviewers:($r|map({login:.}))},
  {number:3,title:"pas à moi",user:{login:"x"},updated_at:$m,draft:false,head:{ref:"b"},requested_reviewers:[{login:"moi-aussi"}],requested_teams:[{slug:"moi"}]}]' > "$T/prs"; }
prs '["x2","moi"]' true 1; oui "brouillon : on attend" "" "$(v 1)"
prs '["x2","moi"]' false 2; S=$(v 1); contient "relecture demandée annoncée" "PR #30 «à moi» de x : relecture demandée à l'utilisateur" "$S"; contient "les autres PR restent ignorées" "VEILLE 1 " "$S"
prs '["x2","moi"]' false 3; oui "annoncée une seule fois" "" "$(v 2)"
prs '["x2"]' false 4; oui "relecture rendue : silence" "" "$(v 1)"
prs '["moi"]' false 5; contient "nouvelle demande annoncée" "PR #30" "$(v 1)"
jq 'del(.github.relire_autres)' .claude/arene.json > "$T/conf"; cp .claude/arene.json "$T/conf-false"; cp "$T/conf" .claude/arene.json
jq '.[0].number=31' "$T/prs" > "$T/p2" && cp "$T/p2" "$T/prs"; S=$(v 1); contient "relire_autres=true : pas annoncée deux fois" "VEILLE 1 " "$S"; contient "relire_autres=true : comme demandée" "PR #31 «à moi» de x : relecture demandée" "$S"
cp "$T/conf-false" .claude/arene.json; echo '[]' > "$T/prs"; v 1 >/dev/null

# Claude Code n'arme le moniteur que si le skill porte son nom complet, <plugin>:<skill> : la forme courte ne démarre rien et ne dit rien.
Q=$(jq -r '.[] | select(.name == "veille") | .when' "$P/monitors/monitors.json")
oui "la veille démarre avec le nom complet du skill" "on-skill-invoke:$(jq -r .name "$P/.claude-plugin/plugin.json"):service" "$Q"
oui "ce skill existe" oui "$([ -f "$P/skills/${Q##*:}/SKILL.md" ] && echo oui || echo non)"

echo "— Une seule veille par projet, liée à sa session"
E="$EQUIPE_ARENE/projets/o_r"; JQ1=$(jq '.ronde.veille_secondes = 120' .claude/arene.json); cp .claude/arene.json "$T/conf"; printf '%s' "$JQ1" > .claude/arene.json
diag() { "$P/bin/equipe-diagnostic" 2>&1 | grep ' veille : '; }
jusqua() { local i=0; until eval "$1"; do i=$((i+1)); [ $i -gt 150 ] && return 1; sleep 0.2; done; }   # 30 s au plus
veille_fond() { CLAUDE_PID=$1 "$P/scripts/veille.sh" > "$2" 2>&1 & V=$!; jusqua "grep -q '^$V-' '$E/veille.proprio' 2>/dev/null && [ '$E/veille.json' -nt '$2' ]"; }
finie() { jusqua "! kill -0 $1 2>/dev/null" && echo oui || echo non; }
win() { cat "/proc/$1/winpid" 2>/dev/null || echo "$1"; }   # sous Windows, CLAUDE_PID est un PID Windows
sig() { bash -c '. "$1"; OSTYPE=msys; tasklist() { case "$*" in *"PID eq 42"*) printf "\"claude.exe\",\"42\",\"Console\",\"1\",\"300 K\"\r\n";; *) echo "INFO: No tasks";; esac; }; signature_processus "$2"' _ "$P/scripts/commun.sh" "$1"; }
oui "Windows (simulé) : session reconnue par tasklist, puis absente" '"claude.exe","42" / ' "$(sig 42) / $(sig 4)"
contient "aucune veille : le diagnostic le dit" "! veille : ne tourne pas" "$(diag)"
sleep 300 & S1=$!; sleep 300 & S2=$!; sleep 1; W1=$(win $S1); W2=$(win $S2)
: > "$T/v1"; sleep 1; veille_fond "$W1" "$T/v1"; V1=$V
oui "sa session voit la veille active" "✓ veille : active" "$(CLAUDE_PID=$W1 diag)"
contient "une autre session sait qu'elle ne reçoit rien" "dans une autre session" "$(CLAUDE_PID=$W2 diag)"
touch -t 202001010000 "$E/veille.json" "$E/veille.proprio"
contient "aucun passage récent" "! veille : ne tourne pas" "$(CLAUDE_PID=$W1 diag)"
il_y_a() { touch -d "$1 minutes ago" "$2" 2>/dev/null || touch -t "$(date -v-"$1"M +%Y%m%d%H%M.%S)" "$2"; }
il_y_a 5 "$E/veille.json"; contient "5 minutes sans passage : plus active" "! veille : ne tourne pas" "$(CLAUDE_PID=$W1 diag)"
il_y_a 2 "$E/veille.json"; oui "2 minutes sans passage : encore active" "✓ veille : active" "$(CLAUDE_PID=$W1 diag)"
: > "$T/v2"; sleep 1; veille_fond "$W1" "$T/v2"; V2=$V
oui "une nouvelle veille remplace l'ancienne" oui "$(finie $V1)"
oui "même session : remplacée sans bruit" "" "$(cat "$T/v1")"
: > "$T/v3"; sleep 1; veille_fond "$W2" "$T/v3"; V3=$V; finie $V2 >/dev/null
contient "autre session : l'ancienne dit pourquoi elle s'arrête" "ne la relance pas ici" "$(cat "$T/v2")"
kill -0 $V3 2>/dev/null; oui "la dernière tourne toujours" 0 $?
{ kill -9 $S2; wait $S2; } 2>/dev/null
contient "session fermée : le diagnostic le voit tout de suite" "sa session est fermée" "$(diag)"
oui "session fermée : la veille s'arrête seule" "oui non" "$(finie $V3) $([ -e "$E/veille.proprio" ] && echo oui || echo non)"
touch "$E/pause"; : > "$T/v4"; sleep 1; veille_fond "$W1" "$T/v4"
contient "en pause : le diagnostic le dit" "✓ veille : en pause ou hors horaires" "$(CLAUDE_PID=$W1 diag)"
rm -f "$E/pause"; { kill $S1; wait $S1; } 2>/dev/null; finie $V >/dev/null; cp "$T/conf" .claude/arene.json

# Une veille coupée en plein passage ne doit pas faire perdre une nouveauté.
echo '[{"number":40,"title":"pendant la coupure"}]' > "$T/issues"
printf '#!/bin/bash\ncase "$*" in *pulls*) echo x > "%s/lent"; sleep 5;; esac\nexec "%s/faux/gh" "$@"\n' "$T" "$T" > "$T/espion/gh"; chmod +x "$T/espion/gh"
PATH="$T/espion:$PATH" "$P/scripts/veille.sh" > "$T/v5" 2>&1 & V=$!; jusqua "[ -e '$T/lent' ]"; { kill -9 $V; wait $V; } 2>/dev/null
contient "coupée en plein passage : la suivante annonce quand même" "GH-40" "$(v 1)"
et suspendre ABC-1 >/dev/null; jq '.file = ""' "$E/veille-vu.json" > "$T/vu" && cp "$T/vu" "$E/veille-vu.json"
contient "place libre annoncée" "peut démarrer" "$(v 3)"
oui "relancée : « peut démarrer » n'est pas répété" "" "$(v 3)"
contient "le Chef peut lancer Monitor" "Monitor" "$(grep '^tools:' "$P/agents/chef.md")"

echo "— Diagnostic et modèle"
contient "diagnostic du projet" "issues GitHub (label equipe-dev)" "$("$P/bin/equipe-diagnostic" 2>&1)"
cp "$P/modeles/arene.json" .claude/arene.json
oui "un modèle non rempli n'est jamais utilisé tel quel" "" "$(. "$P/scripts/commun.sh"; CONF=.claude/arene.json; cfg .jira.site)$(. "$P/scripts/commun.sh"; CONF=.claude/arene.json; cfg .github.depot)"

echo "— Annoncer une étape au village"
oui "étape annoncée, même hors d'un dépôt" "ÉTAPE 1/3" "$(cd "$T" && et etape 1/3 "Écrire la route")"
contient "étape impossible refusée" "étape impossible" "$(et etape 4/3 "x")"
contient "étape mal écrite refusée" "usage" "$(et etape trois)"
oui "étape acceptée d'office" allow "$(g backend e1 Bash 'equipe-ticket etape 1/3 "Écrire la route"')"
oui "sauf suivie d'une autre commande" permis "$(g backend e1 Bash 'equipe-ticket etape 1/3 "x" && rm -r api')"
oui "sauf avec une commande cachée" permis "$(g backend e1 Bash 'equipe-ticket etape 1/3 "$(rm -r api)"')"
oui "sauf sur plusieurs lignes" permis "$(g backend e1 Bash $'equipe-ticket etape 1/3 "x"\nrm -r api')"

echo; echo "$OK réussis, $RATE échoués"; [ $RATE = 0 ]
