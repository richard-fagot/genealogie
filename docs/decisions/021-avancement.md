# 021 : avancement par personne

**Date** : 25/12/2026. **Décidé par** : l'utilisateur.

- **Carrés sur la fiche**, un par acte : six classiques (naissance, mariage, décès, publics et religieux), puis les approfondis. Pas de carré pour les photos.
- **Terminé** : les classiques sont tous verts ou gris. Les approfondis ne comptent pas.
- **Liseré tout ou rien** sur la roue ; absent quand c'est terminé. Écartés : un arc qui se remplit, illisible sur les petites cases, et un point de plus.
- **« Introuvable » est une décision de l'utilisateur.** Claude propose avec un motif ; aucune commande ne confirme.
- **Calculé, pas enregistré** : seules les affirmations sont en base. Une date ou un acte corrigé change les carrés sans rien reprendre.
- **L'utilisateur passe avant le calcul** (26/12/2026) : tout carré barré peut être remis à chercher et reçoit un document. Table à part, `elements_remis` : l'affirmation « introuvable » et la levée du calcul vivent séparément.
- **Une recherche vise un acte d'une personne** (`pour`). Sans cela, chercher le décès d'un père marquait aussi la fiche du fils.
- **Nouveau module** `avancement`. `genre`, `sujets` et `vies` passent de `site` à `validation`, pour servir aux deux.
- **Local seulement** : la version partagée n'a ni carrés ni liseré.
