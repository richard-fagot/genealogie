# Conversations du projet

Lis la seule partie utile : `sed -n '/^## Réaliser/,/^## /p' docs/conversations.md`.

## Commun
- **Où va quoi.** En cours de réflexion : mémoire du projet, `/channel_private/evolutions.md` (une ligne par sujet : étape, fil, prochaine étape) et un document par sujet si une ligne ne suffit pas. Décidé ou défini : le dépôt, par pull request. Jamais les deux : une fois dans le dépôt, la mémoire ne garde que le renvoi.
- **Départ.** Index de la mémoire, puis la ligne de `docs/cartographie.md`. Rien d'autre avant d'en avoir besoin.
- **Fin.** Mets à jour `evolutions.md`, et dis à l'utilisateur quelle conversation ouvrir ensuite. Le fil suivant ne relit pas celui-ci : tout ce dont il a besoin est dans la fiche, la décision ou la mémoire.
- **Claude Code sur la machine de l'utilisateur ne voit pas la mémoire du projet** : ce qu'il doit savoir est dans le dépôt.
- **Données.** Ni personne réelle, ni date, commune ou cote tirées d'un arbre, dans le dépôt comme dans une maquette.

## Réfléchir à une évolution
- **Lis** : la fiche des fonctions voisines. Pas le code.
- **Fais** : le besoin, ce qui existe déjà et y répond en partie, deux ou trois voies avec leur coût, ta recommandation.
- **Laisse** : une ligne dans `evolutions.md`. Rien dans le dépôt.
- **Suite** : décider, ou définir la fonction. Abandonnée : la raison, en une ligne.

## Définir une fonction
- **Lis** : la fiche à modifier, ou une fiche voisine pour le modèle ; `evolutions.md`.
- **Fais** : `docs/fonctionnel/NN-nom.md`, 60 lignes au plus : but, attendu, écrans touchés, cas limites, « Accepté si ». Le quoi et le pourquoi, jamais le comment.
- **Laisse** : la fiche et sa ligne dans la cartographie (module : « à créer » s'il n'existe pas).
- **Suite** : maquette si un écran change, sinon réalisation.

## Prendre une décision
- **Lis** : les décisions citées sur la ligne de la fonction, pas les autres.
- **Fais** : une question à la fois, avec ta recommandation. L'utilisateur tranche.
- **Laisse** : `docs/decisions/NNN-titre.md`, 15 lignes au plus : date, qui a décidé, constat, choix, écarté ; son numéro dans la cartographie. Elle en remplace une autre : dis-le en tête de l'ancienne.

## Construire une maquette
- **Lis** : la ligne de l'écran, les fiches qu'elle cite, « Apparence » dans `docs/fonctionnel/04-site.md`. Le code seulement pour un écran qui existe déjà.
- **Fais** : la maquette dans Claude Design, une famille inventée, ordinateur et 390 px de large, états vides et erreurs compris. Chaque zone dit le numéro de sa fiche.
- **Laisse** : son lien dans la colonne « Maquette ». Jamais de fichier dans Git : `docs/maquettes/` en est exclu.
- **Suite** : accord de l'utilisateur, puis réalisation.

## Réaliser
- **Lis** : la fiche, la maquette si un écran change, le `CLAUDE.md` du module, puis le `contrat.js` des modules utilisés. Rien de plus ; s'il en faut davantage, le découpage est mauvais : signale-le.
- **Fais** : dans le nuage, `npm ci` une fois. Un test qui échoue, le code, les seuls tests du module ; les tests complets en fin de lot. Un écran se vérifie sur l'arbre d'exemple : `./gen demarrage exemple`.
- **Laisse** : fiche, `CLAUDE.md` du module, `docs/architecture.md` et cartographie à jour, puis une pull request (skill `/enregistrer`). Ce qui n'a pas pu être essayé sans arbre réel y est écrit.
