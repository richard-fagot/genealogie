# 034 : une seule porte pour les actes

**Date** : 29/12/2026. **Décidé par** : l'utilisateur (plan approuvé, lot 2). Complète la décision 032.

- **Constat** : cinq chemins écrivaient un acte, aucun ne demandait ce que l'acte dit de chacun. Une donnée oubliée ne se voyait qu'après coup.
- **Une porte** : `lecture.enregistrer`. L'acte, ses personnes et les réponses entrent ensemble ou pas du tout. `memoire acte` disparaît.
- **Claude est refusé, l'utilisateur jamais.** Un document déposé entre toujours : deux renvois, puis ce qui manque lui est dit.
- **Le refus est dans la base** : des déclencheurs appellent une fonction que seule la porte ouvre. Un script, un autre module ou sqlite3 échouent. Exception : un fichier texte de `depot/` (« document »).
- **Protège de l'oubli, pas de la malveillance** : qui veut retirer un déclencheur le peut.
- **Anciens actes** : ni refusés, ni signalés pour la grille complète ; elle se consulte à la demande.
- **Écarté** : une colonne « de quelle personne » dans `donnees_lues` (une table `liens_lus` évite de migrer) ; demander aussi les données habituelles pour les actes étrangers à la famille (trop de tokens par page).
