# 027. Un journal unique des gestes (27/12/2026, demande de l'utilisateur)

- **Un seul journal par arbre**, dans sa base, lu à trois endroits. Écarté : un historique par module, à réunir et à trier à chaque lecture.
- **Relevé par la base** : `geste` remplace `transaction`, des déclencheurs temporaires notent les lignes touchées, chaque module fournit les mots. Écarté : un appel de trace dans chaque fonction, qu'on oublierait.
- **Auteur porté par l'appel** (`AsyncLocalStorage`), posé à l'entrée du site et des travaux de fond. Écarté : le poser sur l'arbre ouvert, partagé entre l'utilisateur et Claude.
- **Inaltérable** : des déclencheurs refusent de modifier ou d'effacer. Geste et trace dans la même transaction.
- **Contrats** : module `audit` ajouté ; `memoire` gagne `garderRelecture`, et `retirerImage` accepte plusieurs vues.
- **Limites** : pas de connexion, donc tout usager du site est « Utilisateur », et toute commande lancée hors de Claude Code aussi. Une sauvegarde restaurée ramène aussi le journal en arrière. Qui ouvre la base à la main peut retirer les déclencheurs. Le passé est incomplet : la base ne datait ni les corrections, ni les retraits.
