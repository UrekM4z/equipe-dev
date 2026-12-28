# shellcheck shell=bash
# Fonctions partagées par la veille, la file de tickets, la garde et le diagnostic.
# Compatible bash 3.2 (macOS). Dépendances : git, jq.

ARENE="${EQUIPE_ARENE:-$HOME/.claude/arene}"

# Sous Windows, jq termine ses lignes par CRLF et le \r reste collé aux valeurs lues : -b garde des fins de ligne LF.
case "${OSTYPE:-}" in msys*|cygwin*) if type -P jq >/dev/null; then jq() { command jq -b "$@"; }; fi;; esac

# Racine du dépôt principal, même si on est dans le worktree d'un ticket.
racine_depot() {
  local r
  r=$(git worktree list --porcelain 2>/dev/null); r=${r%%$'\n'*}; r=${r#worktree }
  [ -n "$r" ] || return 1
  (cd "$r" 2>/dev/null && pwd -P)
}

# Lit une valeur de .claude/arene.json. Vide si absente ou encore au modèle ("<...>").
cfg() {
  local v
  [ -f "$CONF" ] || return 0
  v=$(jq -r "($1) as \$v | if \$v == null then \"\" else (\$v|tostring) end" "$CONF" 2>/dev/null)
  case "$v" in *"<"*">"*) ;; *) printf '%s' "$v";; esac
}

# Prépare RACINE, CONF, DEPOT et ETAT (dossier d'état propre à ce projet).
charger_projet() {
  RACINE=$(racine_depot) || return 1
  CONF="$RACINE/.claude/arene.json"
  DEPOT=$(cfg '.github.depot')
  if [ -z "$DEPOT" ]; then
    DEPOT=$(git -C "$RACINE" remote get-url origin 2>/dev/null \
      | sed -nE 's#^(https://([^@/]*@)?github\.com/|(ssh://)?git@github\.com[:/])([^/]+/[^/]+)$#\4#p' | sed 's/\.git$//')
  fi
  if [ -n "$DEPOT" ]; then CLE_PROJET=$(printf '%s' "$DEPOT" | tr '/' '_')
  else CLE_PROJET="$(basename "$RACINE")-$(printf '%s' "$RACINE" | cksum | cut -d' ' -f1)"; fi
  ETAT="$ARENE/projets/$CLE_PROJET"
  mkdir -p "$ETAT"
}

# Source des tickets : jira, github (issues) ou aucune.
source_tickets() {
  local s; s=$(cfg '.tickets.source')
  if [ -n "$s" ]; then printf '%s' "$s"
  elif [ -n "$(cfg '.jira.site')" ]; then printf 'jira'
  else printf 'aucune'; fi
}

# --- À quelle session Claude Code appartient la veille ? ---
# CLAUDE_PID est donné par Claude Code à tout ce qu'il lance. Sous Windows, c'est un PID Windows : kill -0 ne le voit pas, tasklist oui.
# Affiche de quoi reconnaître ce processus (nom et PID sous Windows), ou rien s'il n'existe pas.
signature_processus() {
  case "${1:-}" in ''|*[!0-9]*) return 0;; esac
  case "${OSTYPE:-}" in
    msys*|cygwin*) MSYS_NO_PATHCONV=1 tasklist /FI "PID eq $1" /NH /FO CSV 2>/dev/null | tr -d '\r' | grep -F "\"$1\"" | cut -d, -f1,2;;
    *) kill -0 "$1" 2>/dev/null && printf '%s' "$1";;
  esac
  return 0
}

# Lit <état>/veille.proprio, écrit par la veille en cours : V_JETON, V_SESSION (PID de Claude Code) et V_SIGNATURE.
lire_proprio() {
  V_JETON=""; V_SESSION=""; V_SIGNATURE=""
  [ -f "$ETAT/veille.proprio" ] || return 1
  { IFS= read -r V_JETON; IFS= read -r V_SESSION; IFS= read -r V_SIGNATURE; } < "$ETAT/veille.proprio" 2>/dev/null
  [ -n "$V_JETON" ]
}
