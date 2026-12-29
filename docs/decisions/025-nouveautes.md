# 025. Pastille rouge et fiche toujours à jour (26/12/2026, demande de l'utilisateur)

- **Comparer, pas déclarer** : on compare ce que porte une personne à ce que l'utilisateur a vu (table `vus`). Aucun module n'a à signaler ses écritures, donc aucun oubli possible. Écarté : un journal écrit par chaque module.
- **Clés de contenu** : `proposer` efface et réécrit tout ; un numéro de ligne ferait de fausses nouveautés.
- **Personne nouvelle** : notée vue au premier calcul, avec tout ce qu'elle porte.
- **Avis de Claude sur un dépôt** : un commentaire de l'acte, dont Claude ouvre le fil. Rien sur la fiche de la personne.
- **Fiche périmée** : le navigateur gardait la fiche en mémoire ; un acte arrivé entre-temps disparaissait de la liste. Chaque page demande maintenant `version`, qui change avec la base, et relit tout si besoin.
- **Contrats, ajouts** : `validation.donnerAvis` et `validation.motsDeClaude`. Modules touchés : `televersement`, `nouveautes`. Rien d'existant ne change.
