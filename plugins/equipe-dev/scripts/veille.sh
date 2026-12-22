#!/usr/bin/env bash
# Veille du Chef : surveille Jira et GitHub SANS IA (zéro token).
# Lancée par Claude Code comme moniteur de plugin (monitors/monitors.json) quand le Chef prend son service.
# Chaque ligne affichée réveille le Chef ; quand il n'y a rien de nouveau, le script n'affiche rien.
# Dépendances : bash, curl, jq, gh (connecté).
set -uo pipefail

command -v jq >/dev/null || { echo "VEILLE arrêtée : jq manque"; exit 0; }
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$ICI/commun.sh"
charger_projet || { echo "VEILLE arrêtée : ce dossier n'est pas un dépôt git"; exit 0; }
[ -f "$CONF" ] || { echo "VEILLE arrêtée : projet pas encore configuré, lance /equipe-dev:configurer"; exit 0; }
MACHINE="$ARENE/machine.json"             # horaires de cette machine
SECRETS="$ARENE/secrets.json"             # {"jira_email": "...", "jira_token": "..."} en droits 600 (ou variables JIRA_EMAIL / JIRA_API_TOKEN)

SOURCE=$(source_tickets); SITE=""; JQL=""
[ "$SOURCE" = "jira" ] && { SITE=$(cfg '.jira.site'); JQL=$(cfg '.ronde.jql'); }
LABEL=$(cfg '.tickets.label'); LABEL=${LABEL:-equipe-dev}
PR_AUTRES=$(cfg '.github.relire_autres')   # "false" : seules les PR de l'équipe et de l'utilisateur comptent
INTERVALLE=$(cfg '.ronde.veille_secondes'); INTERVALLE=${INTERVALLE:-120}
VU="$ETAT/veille-vu.json"; STATUT="$ETAT/veille.json"; FILE_VUE=""
EMAIL=${JIRA_EMAIL:-$( [ -f "$SECRETS" ] && jq -r '.jira_email // empty' "$SECRETS")}
TOKEN=${JIRA_API_TOKEN:-$( [ -f "$SECRETS" ] && jq -r '.jira_token // empty' "$SECRETS")}
MOI=$(gh api user --jq .login 2>/dev/null || echo "")
[ -f "$VU" ] || echo '{"tickets":{},"prs":{},"init":false}' > "$VU"
ERREUR=""
LIGNE=""; LIGNE_HEURE=""; CALMES=0

en_service() {   # horaires de la machine + pause manuelle
  { [ -f "$ARENE/pause" ] || [ -f "$ETAT/pause" ]; } && return 1
  [ -f "$MACHINE" ] || return 0
  local j h de a; j=$(date +%w); h=$(date +%H:%M)
  jq -e --argjson j "$j" '.horaires.jours | index($j)' "$MACHINE" >/dev/null || return 1
  de=$(jq -r '.horaires.de' "$MACHINE"); a=$(jq -r '.horaires.a' "$MACHINE")
  [[ "$h" > "$de" || "$h" == "$de" ]] && [[ "$h" < "$a" ]]
}

signaler_erreur() { [ "$ERREUR" != "$1" ] && echo "VEILLE problème : $1 (je réessaie en silence)"; ERREUR="$1"; }

while true; do
  if en_service; then
    NOUV=(); JIRA_ETAT="non configuré"; NB_T=0; NB_I=0; GH_ETAT="non configuré"; NB_P=0
    # --- Jira ---
    if [ -n "$SITE" ] && [ -n "$JQL" ] && [ -n "$EMAIL" ] && [ -n "$TOKEN" ]; then
      R=$(curl -sS -u "$EMAIL:$TOKEN" -G "$SITE/rest/api/3/search/jql" \
            --data-urlencode "jql=$JQL" --data-urlencode "fields=summary,status,updated" --data-urlencode "maxResults=50" 2>/dev/null)
      if echo "$R" | jq -e '.issues' >/dev/null 2>&1; then
        while IFS=$'\t' read -r key sum; do
          [ -z "$key" ] && continue
          if ! jq -e --arg k "$key" '.tickets[$k]' "$VU" >/dev/null; then
            NOUV+=("ticket $key «$sum»")
            jq --arg k "$key" '.tickets[$k]=true' "$VU" > "$VU.tmp" && mv "$VU.tmp" "$VU"
          fi
        done < <(echo "$R" | jq -r '.issues[] | [.key, .fields.summary] | @tsv')
        [ "$ERREUR" = "Jira" ] && ERREUR=""; JIRA_ETAT="ok"; NB_T=$(echo "$R" | jq '.issues | length')
      else signaler_erreur "Jira"; JIRA_ETAT="erreur"; fi
    fi
    # --- Issues GitHub portant le label de l'équipe (si c'est la source des tickets) ---
    if [ "$SOURCE" = "github" ] && [ -n "$DEPOT" ]; then
      I=$(gh api -X GET "repos/$DEPOT/issues" -f state=open -f labels="$LABEL" -f per_page=50 2>/dev/null)
      if echo "$I" | jq -e 'type=="array"' >/dev/null 2>&1; then
        while IFS=$'\t' read -r num titre; do
          [ -z "$num" ] && continue
          if ! jq -e --arg k "GH-$num" '.tickets[$k]' "$VU" >/dev/null; then
            NOUV+=("ticket GH-$num «$titre»")
            jq --arg k "GH-$num" '.tickets[$k]=true' "$VU" > "$VU.tmp" && mv "$VU.tmp" "$VU"
          fi
        done < <(echo "$I" | jq -r '.[] | select(.pull_request | not) | [.number, .title] | @tsv')
        NB_I=$(echo "$I" | jq '[.[] | select(.pull_request | not)] | length')
      else signaler_erreur "GitHub"; fi
    fi
    # --- Pull requests ---
    if [ -n "$DEPOT" ]; then
      P=$(gh api "repos/$DEPOT/pulls?state=open&per_page=50" 2>/dev/null)
      if echo "$P" | jq -e 'type=="array"' >/dev/null 2>&1; then
        while IFS=$'\t' read -r num titre auteur maj brouillon branche; do
          [ -z "$num" ] && continue
          avant=$(jq -r --arg n "$num" '.prs[$n] // empty' "$VU")
          equipe=0
          if [ "$auteur" = "$MOI" ] || { [ -f "$ETAT/tickets.json" ] && jq -e --arg b "$branche" 'any(.tickets[]; .branche == $b)' "$ETAT/tickets.json" >/dev/null; }; then equipe=1; fi
          if [ -z "$avant" ]; then
            [ "$equipe" = 0 ] && [ "$brouillon" = false ] && [ "$PR_AUTRES" != false ] && NOUV+=("PR #$num «$titre» de $auteur à relire")
          elif [ "$avant" != "$maj" ] && [ "$equipe" = 1 ]; then
            NOUV+=("PR #$num de l'équipe a bougé (relecture, commentaire ou CI)")
          fi
          jq --arg n "$num" --arg m "$maj" '.prs[$n]=$m' "$VU" > "$VU.tmp" && mv "$VU.tmp" "$VU"
        done < <(echo "$P" | jq -r '.[] | [.number, .title, .user.login, .updated_at, .draft, .head.ref] | @tsv')
        [ "$ERREUR" = "GitHub" ] && ERREUR=""; GH_ETAT="ok"; NB_P=$(echo "$P" | jq 'length')
      else signaler_erreur "GitHub"; GH_ETAT="erreur"; fi
    fi
    # Premier passage : on note l'existant sans réveiller le Chef (il fait sa ronde complète en prenant son service)
    if [ "$(jq -r '.init' "$VU")" != "true" ]; then
      jq '.init=true' "$VU" > "$VU.tmp" && mv "$VU.tmp" "$VU"; NOUV=()
    fi
    # --- File d'attente : une place s'est libérée et personne n'a lancé le ticket suivant ---
    # Signalé au 2e passage de suite, une seule fois par ticket, pour laisser le Chef enchaîner lui-même.
    PRET=$("$ICI/../bin/equipe-ticket" suivant 2>/dev/null | sed -n 's/^PROCHAIN=//p')
    if [ -z "$PRET" ]; then FILE_VUE=""
    elif [ "$FILE_VUE" = "$PRET:1" ]; then NOUV+=("file : $PRET peut démarrer"); FILE_VUE="$PRET:dit"
    elif [ "$FILE_VUE" != "$PRET:dit" ]; then FILE_VUE="$PRET:1"; fi
    if [ ${#NOUV[@]} -gt 0 ]; then
      LISTE=$(printf '%s · ' "${NOUV[@]}"); LISTE=${LISTE% · }
      LIGNE="VEILLE ${#NOUV[@]} nouveauté(s) : $LISTE → lance /equipe-dev:ronde"; LIGNE_HEURE=$(date -Iseconds); CALMES=0
      echo "$LIGNE"
    else CALMES=$((CALMES+1)); fi
    ETAT_SERVICE="active"
  else
    ETAT_SERVICE="hors service"
  fi
  # Statut lu par la page « Veille » du village (aucune donnée secrète)
  jq -n --arg etat "$ETAT_SERVICE" --arg derniere "$(date -Iseconds)" --argjson intervalle "$INTERVALLE" \
        --arg jira "${JIRA_ETAT:-}" --argjson nb_tickets "${NB_T:-0}" --arg github "${GH_ETAT:-}" --argjson nb_prs "${NB_P:-0}" --argjson nb_issues "${NB_I:-0}" --arg source "$SOURCE" \
        --arg ligne "$LIGNE" --arg ligne_heure "$LIGNE_HEURE" --argjson calmes "$CALMES" \
    '{etat:$etat, source_tickets:$source, derniere:$derniere, intervalle:$intervalle, jira:{etat:$jira, suivis:$nb_tickets},
      github:{etat:$github, prs_ouvertes:$nb_prs, issues_suivies:$nb_issues}, derniere_ligne:{texte:$ligne, heure:$ligne_heure},
      passages_sans_nouveaute:$calmes, tokens:0}' > "$STATUT.tmp" && mv "$STATUT.tmp" "$STATUT"
  [ -n "${VEILLE_PASSAGES:-}" ] && { VEILLE_PASSAGES=$((VEILLE_PASSAGES-1)); [ "$VEILLE_PASSAGES" -le 0 ] && exit 0; }   # pour les tests
  sleep "$INTERVALLE"
done
