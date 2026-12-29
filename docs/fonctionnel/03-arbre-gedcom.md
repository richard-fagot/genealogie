# 03. Arbre et GEDCOM

**But** : un arbre exact, lisible par d'autres logiciels.

## Attendu
- Point de départ : `arbres/<arbre>/recherche/famille.md`. Ces personnes ont pour source « déclaration de l'utilisateur » et restent à confirmer par un acte.
- Le GEDCOM suit la version la plus récente de la norme (7.0.x, à vérifier sur gedcom.io).
- Il ne contient que les individus validés, avec leurs sources.
- Il est mis à jour après chaque validation.

## Règles
- Chaque individu a un identifiant unique et définitif, indépendant de sa place dans l'arbre.
- Le numéro Sosa est calculé depuis une racine choisie, jamais enregistré comme identité.
- Un ancêtre présent par plusieurs branches garde une seule fiche et plusieurs numéros.
- Prévoir : dates approximatives, noms variables, unions multiples, parent inconnu, adoption, reconnaissance. Un enfant reconnu sort avec ses deux noms, celui de naissance marqué comme tel.
- Contrôle de cohérence par une commande, sans lecture par Claude. Il signale et ne corrige jamais.

| Impossible | À vérifier |
|---|---|
| Naissance avant celle d'un parent, ou après le décès de la mère | Mère de moins de 15 ans ou de plus de 50, père de plus de 65 |
| Naissance plus de 10 mois après le décès du père | Frères et sœurs à moins de 9 mois d'écart, hors jumeaux |
| Fait daté après le décès, hors mention posthume | Remariage sans décès ni divorce connu du conjoint |
| Boucle de filiation | Vie de plus de 100 ans, doublon probable |

- Les dates approximatives donnent une alerte seulement si aucune valeur possible ne convient.

## Accepté si
- Le fichier passe un validateur GEDCOM.
- Un jeu d'essai contenant chaque cas du tableau déclenche toutes les alertes, et des jumeaux n'en déclenchent aucune.
- Changer de racine recalcule les numéros sans rien modifier d'autre.
