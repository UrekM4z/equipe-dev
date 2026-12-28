---
name: service
description: Le Chef prend son service - première ronde complète, puis la veille sans IA (moniteur du plugin) surveille les tickets et les PR et ne le réveille que s'il y a du nouveau. À lancer au démarrage de la session du Chef (claude --agent equipe-dev:chef "/equipe-dev:service").
---
Prise de service du Chef.

1. Lancer ce skill démarre automatiquement le moniteur `veille` du plugin (script `scripts/veille.sh`, sans IA, zéro token) :
   il interroge la source des tickets (Jira ou issues GitHub) et les PR toutes les `ronde.veille_secondes` (120 s par défaut), respecte les horaires de la machine et la pause,
   et n'écrit une ligne `VEILLE …` que s'il y a du nouveau. **Chaque ligne `VEILLE` est ton signal : lance `/equipe-dev:ronde` sur les éléments cités.**
   Une ligne `VEILLE problème : …` : préviens l'utilisateur une fois (jeton Jira, `gh auth`), rien d'autre.
2. Lance `equipe-diagnostic`. Projet pas encore configuré : lance `/equipe-dev:configurer` et arrête-toi là. Sinon, dis ce qui manque sans bloquer
   (et le connecteur `atlassian` si la source est Jira).
   Puis `equipe-ticket liste` : un ticket `encours` sans agent qui tourne vient d'une session coupée. Regarde son worktree (`git status`, `git log`) et relance l'agent là où il en était.
   Les questions restées sans réponse sont dans `equipe-ticket questions` : elles suivent la règle habituelle (skill `feature`, étape 7).
3. Fais une ronde complète maintenant (`/equipe-dev:ronde`), car la veille ne signale que ce qui change après son démarrage.
4. Vérifie que la veille tourne vraiment : relance `equipe-diagnostic` et lis la ligne `veille`. Si elle dit que la veille ne tourne pas, ne l'annonce pas :
   dis-le à l'utilisateur et passe au repli ci-dessous.
5. Réponds en une ligne : « 🔭 En service · veille toutes les 2 min · <n> tickets en cours ». Ensuite, ne parle que s'il y a du nouveau
   ou si l'utilisateur t'écrit.

Si le moniteur n'a pas démarré (Claude Code trop ancien, mode `-p`) : repli sur `/loop 15m /equipe-dev:ronde`, en prévenant que ce mode consomme des tokens à chaque passage.
