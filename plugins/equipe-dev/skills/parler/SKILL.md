---
name: parler
description: Transmettre un message de l'utilisateur à un agent de l'équipe à propos d'un ticket précis, qu'il soit en cours, à venir ou déjà terminé. Utiliser pour /equipe-dev:parler <clé> <agent> "<message>" (ex. /equipe-dev:parler VIL-42 sorcier "ajoute un test pour un jeton expiré").
---
Arguments : $ARGUMENTS → clé du ticket, agent (`lead`/chef, `frontend`/forgeron, `backend`/sorcier, `testeur`/aventurier, `reviewer`/marchand), message.

Cherche l'agent du ticket dans `<état>/agents.json` (`<état>` = dossier affiché par `equipe-ticket etat`) (écrit par le village : pour chaque ticket et chaque rôle, `agentId`, `statut`, `session`, `date`).

1. **Ticket en cours** (l'agent tourne) : envoie le message à cet agent avec l'outil `SendMessage` (champ `to` = son `agentId`),
   en le présentant comme une consigne de l'utilisateur. Rends sa réponse telle quelle.
2. **Ticket terminé** :
   - même session et transcript encore présent (moins de 30 jours) : `SendMessage` à son `agentId` ; il reprend avec toute sa mémoire ;
   - sinon (autre machine, autre session, transcript nettoyé) : lance un nouvel agent du même type avec une fiche du ticket
     (description du ticket, plan du Chef, rapport final de l'agent, fichiers modifiés, PR, `DOSSIER`, `BRANCHE`, `BASE`, `PORT`, extrait de docs/PASSATION.md) et le message.
     Dis à l'utilisateur que c'est une reprise sur résumé.
   - S'il demande une correction, l'agent la fait dans le worktree du ticket (`equipe-ticket reprendre <clé>` puis `ouvrir`) ; rien n'est poussé sans le go de l'utilisateur.
3. **Ticket à venir** (pas encore d'agent) :
   - ajoute le message aux consignes du ticket dans `<état>/consignes.json` (clé du ticket → rôle → liste) ;
     `/equipe-dev:feature` les donne à l'agent au lancement ;
   - si le message est une question (« comment tu comptes faire ? »), lance l'agent de ce rôle en lecture seule
     (sans Edit, Write ni commande qui modifie quoi que ce soit) pour qu'il réponde, puis garde sa réponse avec la consigne.
4. Ne publie rien sur GitHub et ne change rien dans Jira.
