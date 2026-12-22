#!/usr/bin/env bash
# Installe l'équipe sur cette machine. À lancer une seule fois par machine.
# Usage : ./scripts/installer.sh <proprietaire/depot ou url-git> [--jira] [--lsp typescript,python] [--options frontend-design,pr-review-toolkit,security-guidance,context7,sentry,figma]
#   ex. ./scripts/installer.sh mon-compte/equipe-dev --jira --lsp typescript,python
set -euo pipefail
REPO="${1:?Donne URL git du depot equipe-dev}"; shift
LSP=""; OPTIONS=""; JIRA=0
while [ $# -gt 0 ]; do
  case "$1" in
    --jira) JIRA=1; shift;;
    --lsp) LSP="${2:-}"; shift 2;;
    --options) OPTIONS="${2:-}"; shift 2;;
    *) echo "Option inconnue : $1"; exit 1;;
  esac
done
command -v claude >/dev/null || { echo "Installe d'abord Claude Code : https://code.claude.com"; exit 1; }
command -v gh >/dev/null || echo "⚠ gh (GitHub CLI) manque : installe-le puis lance 'gh auth login' (indispensable au Chef, au Marchand et à l'Aventurier)."
command -v jq >/dev/null || echo "⚠ jq manque : indispensable à la file de tickets, aux worktrees et à la veille."
command -v npx >/dev/null || echo "⚠ Node.js/npx manque : nécessaire pour Playwright (Forgeron et Aventurier)."

# 1. L'équipe
claude plugin marketplace add "$REPO"
claude plugin install equipe-dev@urek-dev

# 2. Jira pour le Chef, seulement avec --jira (connecteur officiel Atlassian, OAuth au premier /mcp)
[ $JIRA = 1 ] && { claude mcp add --scope user --transport http atlassian https://mcp.atlassian.com/v2/mcp || echo "(atlassian déjà présent)"; }

# 3. Navigateur de Playwright (le serveur MCP est déclaré dans le plugin)
command -v npx >/dev/null && npx -y playwright install chromium || true

# 4. Language servers (plugins officiels + leur binaire)
IFS=',' read -ra L <<< "$LSP"
for l in ${L[@]+"${L[@]}"}; do
  case "$l" in
    typescript) npm i -g typescript typescript-language-server && claude plugin install typescript-lsp@claude-plugins-official;;
    python)     npm i -g pyright && claude plugin install pyright-lsp@claude-plugins-official;;
    "") ;;
    *) echo "Language server '$l' : installe-le à la main (voir /plugin)";;
  esac
done

# 5. Options
IFS=',' read -ra O <<< "$OPTIONS"
for o in ${O[@]+"${O[@]}"}; do
  [ -n "$o" ] && claude plugin install "$o@claude-plugins-official" || true
done

echo "OK. Vérifie avec : claude plugin list   et   claude mcp list"
[ $JIRA = 1 ] && echo "Jira : lance claude, tape /mcp et connecte 'atlassian'. Pour la veille, mets ton jeton dans ~/.claude/arene/secrets.json (chmod 600)."
echo "Compte Claude : /login si ce n'est pas déjà fait."
echo "Ensuite, dans CHAQUE projet : ouvre claude et lance /equipe-dev:configurer"
