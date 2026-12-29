# arbre (fiche 03)

Rôle : calculer à partir des individus. Ne possède aucune table.

- **Entrées** : `validation.lireIndividus`, `arbres/<arbre>/recherche/famille.md`.
- **Sorties** : `arbres/<nom>/arbre.ged` (GEDCOM 7.0, validés seuls), alertes, numéros Sosa.
- **Contrat** : `contrat.js`. **Tests** : `node --test modules/arbre`.

## Commandes
- `./gen arbre famille` : importe `famille.md`. Relançable : mêmes identifiants, déclarations réécrites.
- `./gen arbre gedcom` : réécrit le GEDCOM et contrôle les validés. Le site local le réécrit à chaque décision.
- `./gen arbre controler --tout` : avec les propositions, avant d'envoyer une fiche.
- `./gen arbre sosa <id>` : 8 premiers caractères de l'identifiant.

## Pièges
- `famille.md` : « validé », mais « à prouver ». Un maillon inconnu entre deux personnes est créé sans nom.
- « vers 1850 » = 5 ans de part et d'autre (`MARGE_VERS`, `commun/dates.js`).
- Sosa en BigInt. Le sang d'abord, l'adoption à défaut.
- Une alerte ne corrige rien : elle peut justifier `./gen validation rouvrir`.
- Le GEDCOM contient les vivants : fichier local, à ne pas publier.
- Double nom : deux `NAME`, celui d’usage d’abord, puis celui de naissance avec `TYPE BIRTH`. Jamais « (né …) » dans un `NAME`.
- GEDCOM validé le 23/12/2026 par `gedcom7` 1.4.0 (PyPI, hors projet) : 0 erreur, arbre réel et arbre d'essai avec tous les types. Il ne contrôle ni les valeurs codées ni les répétitions : vérifiées à part. À refaire si `interne/gedcom.js` change.
