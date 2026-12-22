#!/usr/bin/env bash
# Garde des worktrees (hook PreToolUse / SubagentStop, sans IA).
# Un agent = un ticket = un worktree : bloque les écritures dans le dossier principal ou chez un autre ticket.
# Le navigateur Playwright est partagé par la session : un seul agent à la fois.
set -uo pipefail
command -v jq >/dev/null || exit 0
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/commun.sh"
E=$(cat)
lire() { printf '%s' "$E" | jq -r "$1 // empty"; }
TYPE=$(lire .agent_type); ID=$(lire .agent_id | tr -cd 'A-Za-z0-9_-')
case "$TYPE" in equipe-dev:backend|equipe-dev:frontend|equipe-dev:testeur|equipe-dev:reviewer|equipe-dev:lead) ;; *) exit 0;; esac
[ -n "$ID" ] || exit 0
CWD=$(lire .cwd); [ -d "$CWD" ] && cd "$CWD"
charger_projet || exit 0
NAVIGATEUR="$ETAT/navigateur"

if [ "$(lire .hook_event_name)" = "SubagentStop" ]; then
  [ "$(cut -d' ' -f1 "$NAVIGATEUR" 2>/dev/null)" = "$ID" ] && rm -f "$NAVIGATEUR"
  exit 0
fi
refuser() {
  jq -n --arg r "$1" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'; exit 0
}
OUTIL=$(lire .tool_name)

case "$OUTIL" in mcp__plugin_equipe-dev_playwright__*)
  if [ -f "$NAVIGATEUR" ]; then
    read -r QUI QUAND < "$NAVIGATEUR"
    [ "$QUI" = "$ID" ] || [ $(( $(date +%s) - ${QUAND:-0} )) -ge 180 ] || refuser "Le navigateur est utilisé par un autre ticket. Avance sur autre chose et réessaie dans une à deux minutes."
  fi
  case "$OUTIL" in *__browser_close) rm -f "$NAVIGATEUR";; *) echo "$ID $(date +%s)" > "$NAVIGATEUR";; esac
  exit 0;;
esac

[ "$(cfg '.worktrees.actif')" = "false" ] && exit 0
AIDE="Travaille dans le DOSSIER de ton ticket (.claude/worktrees/<clé>/, donné dans ta mission). S'il manque, arrête-toi et demande-le au Chef."
LIENS="$ETAT/garde"
lier() {   # le premier worktree où l'agent écrit devient le sien
  local mien; mien=$(cat "$LIENS/$ID" 2>/dev/null)
  if [ -z "$mien" ]; then
    mkdir -p "$LIENS"; find "$LIENS" -type f -mtime +30 -delete 2>/dev/null
    printf '%s' "$1" > "$LIENS/$ID"
  elif [ "$mien" != "$1" ]; then refuser "Tu travailles sur $mien : n'écris pas dans le worktree de $1."; fi
}

case "$OUTIL" in
  Edit|Write|NotebookEdit)
    F=$(lire '.tool_input.file_path // .tool_input.notebook_path'); [ -n "$F" ] || exit 0
    case "$F" in /*|[A-Za-z]:*) ;; *) F="$PWD/$F";; esac
    case "$F" in */../*) refuser "Donne un chemin absolu sans « .. ».";; esac
    # Résout les liens symboliques sur le premier dossier parent qui existe
    D=$(dirname "$F"); RESTE=$(basename "$F")
    while [ ! -d "$D" ] && [ "$D" != "/" ] && [ "$D" != "." ]; do RESTE="$(basename "$D")/$RESTE"; D=$(dirname "$D"); done
    D=$(cd "$D" 2>/dev/null && pwd -P) || exit 0
    F="${D%/}/$RESTE"
    case "$F" in
      "$RACINE"/.claude/agent-memory-local/*) exit 0;;
      "$RACINE"/*)
        case "$TYPE" in equipe-dev:reviewer|equipe-dev:lead) refuser "Ton rôle ne modifie pas le projet : rends tes remarques dans ton rapport.";; esac
        case "$F" in
          "$RACINE"/.claude/worktrees/*/*) T=${F#"$RACINE"/.claude/worktrees/}; lier "${T%%/*}";;
          *) refuser "Écriture bloquée dans le dossier principal du projet. $AIDE";;
        esac;;
    esac;;
  Bash)
    C=$(lire .tool_input.command)
    ARG="('[^']*'|\"[^\"]*\"|[^-[:space:]'\"][^[:space:]]*)"
    OPT="([[:space:]]+-[^[:space:]]+([[:space:]]+$ARG)?)*[[:space:]]+"
    DEBUT='(^|[^[:alnum:]_./-])git'
    if grep -qE "$DEBUT${OPT}stash([[:space:]]|\$)" <<< "$C"; then
      refuser "git stash est partagé entre tous les tickets du dépôt. Fais plutôt un commit sur la branche de ton ticket."
    fi
    if grep -qE "$DEBUT${OPT}push([[:space:]]|\$)|(^|[^[:alnum:]_./-])gh[[:space:]]+(pr|issue)[[:space:]]+(create|merge|comment|review|edit|close|reopen|ready)([[:space:]]|\$)" <<< "$C"; then
      refuser "Un agent ne pousse pas et n'écrit pas sur GitHub. Termine ton rapport : la session principale s'en charge si l'utilisateur ou les réglages du projet le permettent."
    fi
    if grep -qE "$DEBUT${OPT}(add|commit|checkout|switch|reset|restore|merge|rebase|cherry-pick|revert|pull|clean|rm|mv|am|apply)([[:space:]]|\$)" <<< "$C"; then
      AILLEURS=$(grep -oE "${DEBUT}[[:space:]]+(-C|--git-dir|--work-tree)[[:space:]=]+$ARG" <<< "$C" | grep -v '\.claude/worktrees/')
      if [ -n "$AILLEURS" ]; then
        refuser "Cette commande git vise un autre dossier que celui de ton ticket. $AIDE"
      fi
      TS=$(printf '%s' "$C" | grep -oE '\.claude/worktrees/[A-Za-z0-9_-]+' | sed 's#.*/##' | sort -u)
      if [ -z "$TS" ]; then
        T=${PWD#"$RACINE"/.claude/worktrees/}; [ "$T" != "$PWD" ] && TS=${T%%/*}
      fi
      [ -n "$TS" ] || refuser "Cette commande git viserait le dossier principal. Commence par « cd <DOSSIER du ticket> && ». $AIDE"
      while read -r T; do lier "$T"; done <<< "$TS"
    fi;;
esac
exit 0
