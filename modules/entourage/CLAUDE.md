# entourage (fiche 17)

Rôle : les témoins, parrains et déclarants des actes de la famille, et ceux dont les actes peuvent donner les parents d'un ascendant bloqué. Calculé à chaque lecture, n'écrit rien.

- **Entrée** : `memoire` (actes, mentions), `validation` (personnes, liens, lignée).
- **Contrat** : `entourage(a, id, pret?)` → `{autour, temoinDe, pistes}` ; `omissions(acte)` → ce que le texte dit et que la liste des personnes ne reprend pas (utilisé par `collecte` au dépôt et par `televersement` dans ses suites) ; `pistes(a)` → ascendants bloqués et leurs proches ; `preparer(a)` → `pret`, à garder pour plusieurs fiches (0,4 s, puis quelques ms).
- **Commandes** : `./gen entourage bilan | pistes [personne] [--tout] | voir <personne> | controle`.
- **Tests** : `node --test modules/entourage`.

## Fichiers (`interne/`)
`parente.js` : lit « oncle de l'épouse » dans `note` ou « frere, temoin » dans le rôle ; `omissions`. `calcul.js` : le reste.

## Pièges
- La parenté se lit dans la `note` : un lien, puis « de l'époux », « de l'épouse », « de l'enfant » ou « du défunt ». « Fils de cultivateur » n'en est pas un.
- « Oncle » sans côté : le parent qui porte son nom ; sinon les deux, en piste faible.
- `omissions` cherche des mots : il voit un acte sans **aucun** témoin, ou moins de parentés relevées que de mots « frère », « oncle »… Il ne voit pas un témoin oublié parmi d'autres sans parenté. Un mot peut tromper : on passe outre, jamais de blocage pour l'utilisateur.
- Une piste sort du `bilan` quand une recherche est notée au nom et prénom du proche, pour l'ascendant bloqué.
- Le bloc de la fiche est dans `site` (`web/entourage.js`), en local seulement.
- `aussi` = même nom, même prénom, âge à 5 ans près : un homonyme reste possible.
- Cite des vivants : jamais dans la version publiée.
