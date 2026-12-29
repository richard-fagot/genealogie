# Fonctionnalités

Ces fiches disent **quoi** et **pourquoi**. Le **comment** revient à Claude Code. Une fiche se lit seule.

| N° | Fonctionnalité | Dépend de | Lot |
|---|---|---|---|
| 01 | Mémoire documentaire | | 1 |
| 02 | Fiches et validation | 01 | 1 |
| 03 | Arbre et GEDCOM | 02 | 1 |
| 04 | Site : statistiques, roue, fiches | 01, 02, 03 | 3 |
| 05 | Frises historiques | 04 | 4 |
| 06 | Publication protégée | 04 | 4 |
| 07 | Fusion d'arbres | 01, 02, 03 | 5 |
| 08 | Collecte en parallèle | 01, 02 | C |
| 09 | Carte des lieux de vie | 04, 06 | D |
| 10 | Consommation de tokens | 08 | |
| 11 | Relecture des commentaires | 04, 07 | |
| 12 | À faire : actions de l'utilisateur | 01, 02, 04 | |
| 13 | Indices et témoignages | 01, 02, 04 | |
| 14 | Avancement par personne | 01, 02, 04 | |
| 15 | Déposer un document depuis une fiche | 01, 02, 04, 11, 14 | |
| 16 | Pastille rouge : ce qui a changé | 02, 04, 14, 15 | |
| 17 | Entourage : témoins, parrains, et ce qu'ils débloquent | 01, 02, 04 | |
| 18 | Arbre d'un acte : ce qu'il dit des liens entre ceux qu'il nomme | 01, 04 | |
| 19 | Audit : qui a fait quoi, et quand | 01, 02, 04 | |
| 20 | Démarrage : vérifier la machine, créer un arbre | 03 | |
| 21 | De l'acte à la fiche, sans perte | 01, 02, 04, 18 | |
| 22 | L'avis de Claude sur les décisions | 02, 04, 19, 21 | |
| 23 | Retrouver une personne dans les actes déjà lus | 01, 02, 04, 18, 21 | |

Vocabulaire :
- **Vue** : une image d'un registre.
- **Acte** : un document (naissance, mariage, matricule…) porté par une ou plusieurs vues.
- **Mention** : une personne citée dans un acte. Pas encore quelqu'un de l'arbre.
- **Individu** : une personne de l'arbre, à laquelle on rattache des mentions.
- **Sosa** : numéro d'ancêtre depuis une racine. Racine 1, père 2n, mère 2n+1.
