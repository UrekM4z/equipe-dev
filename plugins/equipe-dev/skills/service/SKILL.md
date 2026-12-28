---
name: service
description: Le Chef prend son service - première ronde complète, puis la veille sans IA surveille les tickets et les PR et ne le réveille que s'il y a du nouveau. À lancer au démarrage de la session du Chef (claude --agent equipe-dev:chef "/equipe-dev:service").
---
Prise de service du Chef.

1. Dans un terminal, lancer ce skill démarre automatiquement la veille (script `scripts/veille.sh`, sans IA, zéro token). L'étape 3 s'en assure, car dans l'application de bureau elle ne démarre pas seule.
   Elle interroge la source des tickets (Jira ou issues GitHub) et les PR toutes les `ronde.veille_secondes` (120 s par défaut), respecte les horaires de la machine et la pause,
   et n'écrit une ligne `VEILLE …` que s'il y a du nouveau. **Chaque ligne `VEILLE` est ton signal : lance `/equipe-dev:ronde` sur les éléments cités.**
   Une ligne `VEILLE problème : …` : préviens l'utilisateur une fois (jeton Jira, `gh auth`), rien d'autre.
2. Lance `equipe-diagnostic`. Projet pas encore configuré : lance `/equipe-dev:configurer` et arrête-toi là. Sinon, dis ce qui manque sans bloquer
   (et le connecteur `atlassian` si la source est Jira).
   Puis `equipe-ticket liste` : un ticket `encours` sans agent qui tourne vient d'une session coupée. Regarde son worktree (`git status`, `git log`) et relance l'agent là où il en était.
   Les questions restées sans réponse sont dans `equipe-ticket questions` : elles suivent la règle habituelle (skill `feature`, étape 7).
3. Lis la ligne `veille` du diagnostic :
   - « active » ou « en pause ou hors horaires » : rien à faire ;
   - « active dans une autre session » : ne lance rien. Un autre Chef surveille déjà ce projet : dis-le à l'utilisateur et demande-lui dans quelle session continuer ;
   - « ne tourne pas » : lance-la toi-même (« Lancer la veille » ci-dessous), puis relance `equipe-diagnostic` pour vérifier.
4. Fais une ronde complète maintenant (`/equipe-dev:ronde`), car la veille ne signale que ce qui change après son démarrage.
5. Réponds en une ligne : « 🔭 En service · veille toutes les 2 min · <n> tickets en cours ». N'annonce la veille que si le diagnostic la voit. Ensuite, ne parle que s'il y a du nouveau
   ou si l'utilisateur t'écrit.

## Lancer la veille

Outil `Monitor` (charge-le avec `ToolSearch` s'il n'est pas déjà disponible), depuis le dossier principal du projet :
- `command` : `"${CLAUDE_PLUGIN_ROOT}"/scripts/veille.sh`
- `description` : `Veille du Chef`
- `timeout_ms` : `1800000` (30 minutes, le maximum)

**Quand `Monitor` annonce que ce délai est écoulé, relance la même commande, et rien d'autre** : pas de ronde, pas de message à l'utilisateur. La veille se souvient de ce qu'elle a déjà vu.
Une nouvelle veille remplace la précédente. Si une ligne dit `VEILLE arrêtée`, ne la relance pas : traite la cause qu'elle donne.

Si `Monitor` n'existe pas (Claude Code trop ancien, Git Bash absent sous Windows) : repli sur `/loop 15m /equipe-dev:ronde`, en prévenant que ce mode consomme des tokens à chaque passage.
