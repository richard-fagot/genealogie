# 014. Statistiques de tokens (25/12/2026, accord de l'utilisateur)

- **Source** : journaux de Claude Code. Leur format n'est pas garanti : un seul fichier le connaît (`journaux.js`).
- **Base à part**, `mesures/consommation.sqlite`, hors Git : ni liée à un arbre, ni mêlée aux données de la famille.
- **Alimentation** par les hooks du projet, en arrière-plan : aucun token, aucune attente. Relevé de la suite seulement.
- **Sauvegarde** automatique, une copie par jour dans `sauvegardes/` : 7 dernières et première de chaque mois.
- **Nombres seulement** : aucun texte de conversation, de commande ou d'acte.
- **Estimations** : images à pixels ÷ 750 (vérifié sur nos journaux), reste partagé selon la longueur. Les totaux, eux, sont mesurés.
- **Contrat** : `collecte` expose `pageDeposee`, en lecture seule.
- **Écarté** : conversion en euros (tarifs changeants) ; Git (fichier binaire réécrit sans cesse).
