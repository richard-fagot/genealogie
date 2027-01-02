# frises (fiche 05)

Rôle : événements historiques et scientifiques, et le dessin des frises. Ne connaît pas l'arbre.

- **Entrées** : `evenements/*.json`, un fichier par pays, plus `sciences.json`.
- **Sorties** : données lues par `site`, script de navigateur `interne/frise.web.js`.
- **Contrat** : `contrat.js`. **Commande** : `./gen frises verifier`. **Tests** : `node --test modules/frises`.

## Ajouter un événement ou un pays : aucun code
- Événement : une ligne `{"date","fin"?,"titre","categorie","importance":1-3,"source"}`. Date au format français du projet.
- `fin` = période réelle (guerre). « vers 1845 » = date approximative, dessinée autrement.
- Pays : un nouveau fichier avec `nom` et `reperes`, les mots cherchés dans les lieux (« belgique », « belgie »).
- `defaut` : frise toujours présente (France). `generale` : jamais dans une fiche (sciences).
- `regimes` d'un pays : `{"debut","fin","nom","source"}`, source obligatoire. Période non vérifiée : ne rien écrire.
- Puis `./gen frises verifier` et `./gen site generer`.

## Pièges
- `rangerFrise` calcule les places (pur, testé : aucun chevauchement), `dessinerFrise` dessine. Une largeur de texte est estimée : la police change, l'estimation aussi.
- Un lieu étranger doit nommer son pays : « Fictidorp (Furnes, Belgique) ». Sinon, pas de frise du pays.
- Importance 3 = affiché d'emblée dans la fiche ; 1 et 2 sur demande.
- Les sources sont des renvois à vérifier : les dates n'ont pas été contrôlées une à une.
