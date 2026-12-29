# fusion (fiche 07)

Rôle : réunir des arbres tenus séparément. Les arbres d'origine ne sont jamais modifiés.

- **Entrées** : arbres locaux (`arbres/<nom>`, lus sur place) ou archives de `./gen memoire sauvegarder`.
- **Données** : `fusions/commune/` (hors Git) : `fusion.sqlite`, `arbres/` (copies reçues), `a-valider/`.
- **Sortie** : un « lot » de même forme que celui de `site`, d'où site, roue et publication de l'arbre réuni.
- **Contrat** : `contrat.js`. **Tests** : `node --test modules/fusion`.

## Déroulé
1. `./gen fusion ajouter <arbre|archive.tar> [--responsable "…"]`, autant de fois que d'arbres.
2. `./gen fusion proposer`, puis l'utilisateur décide dans `a-valider/`, puis `./gen fusion traiter`.
3. `./gen fusion numeroter <racine>`, `site --racine …`, `publier --racine …`.
4. `./gen fusion annuler <doublon> "motif"` ; `reexaminer <doublon>` pour y revenir.

## Règles
- Une réunion = une ligne d'équivalence `valide`. Annuler = changer cette ligne : rien d'autre n'est à défaire.
- La personne réunie garde l'identifiant de l'arbre ajouté le premier ; `alias` fait suivre les anciens liens.
- Conflits (deux pères, dates, sexes, boucle, deux personnes d'un même arbre) : réunion refusée et expliquée. Valider les parents avant ou avec les enfants.
- Une décision ne vaut que pour la version affichée dans la fiche.

## Pièges
- Même arbre renvoyé : même nom, la copie est remplacée. Deux personnes ont un arbre du même nom : `--nom`.
- Noms et prénoms : `commun/ressemblance.js` (décision 037), latin et polonais compris.
- Score (`doublons.js`) : même acte 5, dates au jour 4, seuil 5. C'est un tri, pas une preuve.
- Noms d'actes : « arbre-12 » dans l'arbre réuni.
- La réunion n'a pas de GEDCOM : chaque arbre exporte le sien.
