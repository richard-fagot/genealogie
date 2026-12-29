# 009. Vérifier les actes, donnée par donnée (24/12/2026, accepté par l'utilisateur)

- **Deux jugements** : `statut` = place dans l'arbre ; table `verifications` = donnée contrôlée sur un acte. Valider une personne ne vérifie rien. Les 5 personnes déjà validées gardent leur place ; leurs données sont à vérifier.
- **Clé stable et valeur**, pas l'identifiant du fait : `proposer` efface et réécrit les faits, une décision liée à leur numéro serait perdue.
- **Place dans l'image** : on note le cadre d'un bloc et le début de chaque ligne ; le reste se calcule au prorata. Écarté : un rectangle par donnée, dix fois plus coûteux et à refaire à chaque correction.
- **Place dans le texte** : trouvée par calcul (noms, âges et dates en lettres, cas latins) ; `passages` ne sert qu'aux exceptions. 87 % trouvées seules au départ.
- **Commentaires** dans `validation`, brouillon puis transmis. Le site ne peut pas réveiller Claude : l'utilisateur lui dit de les traiter.
- **Sorties** : non vérifié = mention ; contesté = retiré du GEDCOM et de la publication, sauf les liens, gardés avec leur note.
