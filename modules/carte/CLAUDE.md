# carte

Rôle : dire où chacun a vécu, dans l'ordre, et le dessiner. Fiche : `docs/fonctionnel/09-carte.md`. Ne possède aucune donnée.

- **Entrée** : un « lot » du site, déjà filtré par `publication` pour le site partagé, avec `lot.lieux` (`arbres/<arbre>/lieux.json`).
- **Sortie** : `etapes(lot)` → paquet `carte` ; `scriptsCarte()` → `carte.js`, `leaflet.js`, `leaflet.css`, posés par `site`.
- **Contrat** : `etapes`, `situer`, `lieuxInconnus`, `scriptsCarte`, `TUILES`.
- **Tests** : `node --test modules/carte`.

## Règles
- Étape : naissance, baptême, résidence, métier, armée, mariage, divorce, décès, inhumation ; naissance d'un enfant pour la mère, « présence probable » pour le père vivant.
- Naissance d'abord, décès puis inhumation à la fin, même sans date. Autre fait sans date : un point, pas de trajet.
- Pointillé : périodes qui se chevauchent, ou présence seulement probable.
- Un fait jugé faux par l'utilisateur n'est pas sur la carte.

## Pièges
- `lieux.json` : `[latitude, longitude]`, ou `"non situé : raison"`. Oublis : `./gen site lieux`. « Ferme X, Fictidouai » trouve « Fictidouai ». Homonymes : garder la précision, `Fictiflers (Somme)`.
- Leaflet 1.9.4 est copié tel quel, sans la ligne `sourceMappingURL`. Chargé à la première ouverture de la page.
- Les tuiles OpenStreetMap exigent l'adresse du site appelant (`strict-origin`) et leur mention. Interdit : les précharger ou les copier. Deux règles CSP les autorisent : `site/interne/serveur.js` et `publication/contrat.js`.
- En `file://`, pas de fond : points et trajets restent, un message le dit.
- La carte naît quand son cadre a une taille (`ResizeObserver`) : avant, Leaflet cadre mal.
