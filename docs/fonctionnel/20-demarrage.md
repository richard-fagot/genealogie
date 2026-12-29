# 20. Démarrage

**But** : passer du projet cloné au premier arbre en une commande.

## Attendu
- `./gen demarrer` vérifie Node, `sharp`, `pdftoppm` et `claude`, puis demande la personne de départ et le nom court de l'arbre.
- Avec les options (`--arbre`, `--nom`, `--prenoms`, `--sexe`, `--naissance`), aucune question.
- Le premier arbre devient l'arbre par défaut ; les suivants s'ouvrent avec `--arbre <nom>`.
- `./gen demarrage exemple` crée une famille inventée avec deux actes à valider, sans changer l'arbre par défaut.
- Le dossier de recherche de l'arbre naît des modèles : famille, reprise, demande.

## Limites
- Un outil requis manque : rien n'est créé. `pdftoppm` ou `claude` absents : simple avertissement.
- Un arbre existant n'est jamais touché.
- Aucun identifiant Claude n'est lu ni demandé.

## Réussi quand
- Sur une copie neuve du projet, l'arbre créé s'ouvre dans le site avec sa personne de départ.
