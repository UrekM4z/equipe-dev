#!/usr/bin/env bash
# Récupère la dernière version de l'équipe après un push sur le dépôt.
set -euo pipefail
claude plugin marketplace update urek-dev
claude plugin update equipe-dev@urek-dev
