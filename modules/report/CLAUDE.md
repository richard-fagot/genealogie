# report (fiche 21)

Rôle : vérifier que ce qu'un acte dit d'une personne est bien arrivé sur sa fiche, et l'y porter. Lit `lecture` et `validation`, n'écrit chez eux que par leur contrat.

- **Entrées** : actes, mentions attribuées, données lues, fiches.
- **Sorties** : anomalies (L4, L5, L6, L9 : page d'un acte qui affiche la date d'un autre, et L1, L2 de `lecture` pour les personnes de l'arbre) ; table `donnees_ecartees`.
- **Corriger** (`correction.js`) : `corrigerTexte`, `corriger`, `ajouter`, `retirer`, `affecter`, `confirmer`, `verifier` (jugements de la page) ; `lecturesDe`, `aReverifier` pour l'affichage. Table `a_reverifier` (L7).
- **Contrat** : `anomalies(arbre, {acte?|individu?})`, `aResoudre(arbre, individu | {acte})`, `reprendre`, `ecarter`, `retablir`, `trancher`.
- **Commandes** : `./gen report bilan [personne]` (lecture seule), `reprendre <json>`, `corriger-texte <json>`. **Tests** : `node --test modules/report`.

## Fichiers
`interne/contexte.js` rapproche actes et fiches, et donne son sort à chaque donnée lue ; `regles.js` les règles ; `report.js` les gestes.

## Pièges
- L7 ne retire aucun jugement : elle dit « à revérifier », et s'éteint quand la donnée est jugée, corrigée ou confirmée. Accent, casse et ponctuation ne comptent pas (`commun/reflux.js`). Une donnée jamais jugée n'est pas signalée. Original corrigé sans la traduction : la traduction est à revérifier, et la corriger signale les âges et dates qu'elle porte.
- L'utilisateur corrige : jugé juste du même geste. Claude corrige : à juger. Passer par `corrigerTexte`, sinon L7 ne sonne pas.
- `corriger` et `corrigerTexte` revérifient ce que montrait la page (`perimee` : 409, rien n'est écrit).
- Ne sonnent que les données que la fiche montre (`AFFICHEES`) : âge, domicile, parrain, conjoint, contrat restent avec l'acte.
- **Une règle informe, elle ne bloque jamais l'utilisateur.** `reprendre` et `ecarter` revérifient que l'anomalie existe encore.
- Repris par l'utilisateur dans un acte déjà validé pour cette personne : jugé juste du même geste, l'acte reste validé. Repris par Claude : à juger, jamais jugé.
- Naissance d'un époux ou d'un défunt : seule est proposée la date qui suit « né » après son nom. `desaccord`, `memeJour`, `repete`, `retabli`, `conseil` décrivent. **Une seule date sur la fiche** : l'utilisateur seul arbitre (`trancher`), avec une explication, sûr ou en doute (décision 033).
- L5 compare le jour exact, année comprise, dans la transcription, ou dans la traduction d'un acte étranger (`lisible`, `commun/passages.js`). Date républicaine, « hier » : pas trouvé, donc pas signalé ; L1 prend le relais pour l'événement principal.
- Une naissance vue par L5 n'est pas redite par L1.
- « Écarter » sur L1 = « l'acte ne le dit pas » : réponse `absente` chez `lecture`. Sur L4 et L5 : `donnees_ecartees`. Les deux s'annulent par `retablir`.
- Un lien ou un métier déjà porté par un autre acte n'est pas perdu : pas d'alerte, même si cet acte-ci n'est pas cité.
- Un parent nommé mais sans fiche ne sonne pas ici : `./gen validation parente-citee`.
- Alertes et motifs citent des vivants : version locale du site seulement.
