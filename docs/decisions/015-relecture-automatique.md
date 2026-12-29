# 015. Relecture automatique des commentaires (25/12/2026, demande de l'utilisateur)

- **Déclencheur** : le site local, à la transmission et à son ouverture. Pas de surveillance périodique, donc aucun token sans commentaire.
- **Processus séparé** (`claude -p`), un acte à la fois : la conversation principale n'est ni interrompue ni chargée.
- **Lecture seule** : Claude rend des données selon un schéma ; le programme contrôle et écrit, tout ou rien, sur l'acte commenté.
- **Modèle** : opus. Peu de commentaires, et la lecture d'une écriture ancienne demande le meilleur œil ; sonnet s'est trompé à l'essai.
- **Contrats** : aucun modifié, sauf une option facultative à `site.servir` (`relire`).
- **Écarté** : agent lancé par la session principale (dépend d'elle) ; droit d'écriture direct (trop large).
