# Cartographie

Ne lis pas ce fichier en entier : `grep -i <mot> docs/cartographie.md`. Une ligne mène à la fiche (quoi, pourquoi), au code et à la maquette. `commun/tests/cartographie.test.js` refuse un écran, une fiche, un module ou une décision qui n'y est pas.

## Écrans

Code : fichiers de `modules/site/interne/web/`, sauf chemin complet. Fiches : numéros du tableau suivant. Maquette : lien Claude Design, données inventées ; « – » = pas encore.

| Écran | Adresse | Fiches | Code | Maquette |
|---|---|---|---|---|
| Arbre en éventail | `#/arbre` | 02, 04, 14, 16 | app.js, roue.js, avancement.js | – |
| Mur d’actes | `#/actes` | 04, 21 | app.js, validation.js | – |
| Carte | `#/carte` | 09 | modules/carte/interne/carte.web.js | – |
| Époque | `#/frise` | 05 | app.js, modules/frises/interne | – |
| Chiffres | `#/stats` | 04 | app.js | – |
| Fiche d’une personne | `#/personne/<id>` | 02, 04, 05, 13, 14, 15, 16, 17, 21, 22, 23 | fiche.js, fiche/, justification.js, televersement.js, indices.js, entourage.js, avancement.js, report.js, avis.js, reperage.js | – |
| Actes à valider | `#/valider` | 02, 14, 21 | validation.js, avancement.js | – |
| Vérifier un acte | `#/acte/<n>` | 02, 11, 18, 21, 22 | acte.js, correction.js, visionneuse.js, modules/arbreacte/interne | – |
| À faire | `#/a-faire` | 12 | a-faire.js | – |
| Audit | `#/audit` | 19 | audit.js | – |
| Dossier de recherche | `#/dossier/<id>` | 04 | dossiers.js | – |

## Fonctionnalités

Une fiche se lit seule. Module : `modules/<nom>/`, son `CLAUDE.md` d'abord. Décisions : `docs/decisions/<n°>-*.md`, à ouvrir seulement pour remettre un choix en cause.

| Fiche | Fonctionnalité | Dépend de | Module | Décisions |
|---|---|---|---|---|
| [01](fonctionnel/01-memoire-documentaire.md) | Mémoire documentaire | – | memoire | 002, 008, 011, 034, 038, 039, 040 |
| [02](fonctionnel/02-fiches-validation.md) | Fiches et validation | 01 | validation | 003, 006, 007, 009, 010, 019, 022, 028, 029, 031, 033, 038 |
| [03](fonctionnel/03-arbre-gedcom.md) | Arbre et GEDCOM | 02 | arbre | 003, 005, 007 |
| [04](fonctionnel/04-site.md) | Site : statistiques, roue, fiches | 01, 02, 03 | site | 004, 005, 006, 017, 022, 023 |
| [05](fonctionnel/05-frises.md) | Frises historiques | 04 | frises | – |
| [06](fonctionnel/06-publication.md) | Publication protégée | 04 | publication | 004 |
| [07](fonctionnel/07-fusion.md) | Fusion d’arbres | 01, 02, 03 | fusion | 004, 005, 037 |
| [08](fonctionnel/08-collecte.md) | Collecte en parallèle | 01, 02 | collecte | 012, 020, 030 |
| [09](fonctionnel/09-carte.md) | Carte des lieux de vie | 04, 06 | carte | 013 |
| [10](fonctionnel/10-consommation.md) | Consommation de tokens | 08 | consommation | 014 |
| [11](fonctionnel/11-relecture.md) | Relecture des commentaires | 04, 07 | relecture | 015 |
| [12](fonctionnel/12-actions.md) | À faire : actions de l’utilisateur | 01, 02, 04 | actions | 016 |
| [13](fonctionnel/13-indices.md) | Indices et témoignages | 01, 02, 04 | indices | 018 |
| [14](fonctionnel/14-avancement.md) | Avancement par personne | 01, 02, 04 | avancement | 021 |
| [15](fonctionnel/15-televersement.md) | Déposer un document depuis une fiche | 01, 02, 04, 11, 14 | televersement | 024, 038 |
| [16](fonctionnel/16-nouveautes.md) | Pastille rouge : ce qui a changé | 02, 04, 14, 15 | nouveautes | 025 |
| [17](fonctionnel/17-entourage.md) | Entourage : témoins, parrains, et ce qu’ils débloquent | 01, 02, 04 | entourage | 026 |
| [18](fonctionnel/18-arbre-acte.md) | Arbre d’un acte : liens entre ceux qu’il nomme | 01, 04 | arbreacte | – |
| [19](fonctionnel/19-audit.md) | Audit : qui a fait quoi, et quand | 01, 02, 04 | audit | 027 |
| [20](fonctionnel/20-demarrage.md) | Démarrage : vérifier la machine, créer un arbre | 03 | demarrage | 030 |
| [21](fonctionnel/21-lecture-et-report.md) | De l’acte à la fiche, sans perte | 01, 02, 04, 18 | lecture, report | 032, 033, 034 |
| [22](fonctionnel/22-avis.md) | L’avis de Claude sur les décisions | 02, 04, 19, 21 | avis | 035 |
| [23](fonctionnel/23-reperage.md) | Retrouver une personne dans les actes déjà lus | 01, 02, 04, 18, 21 | reperage | 036, 037 |

Pour tout le projet : décisions 001 (langage, outils), 017 (plusieurs arbres), 030 (application publique), 041 (organisation pour Claude).

## Vocabulaire

- **Vue** : une image d'un registre.
- **Acte** : un document (naissance, mariage, matricule…) porté par une ou plusieurs vues.
- **Mention** : une personne citée dans un acte. Pas encore quelqu'un de l'arbre.
- **Individu** : une personne de l'arbre, à laquelle on rattache des mentions.
- **Sosa** : numéro d'ancêtre depuis une racine. Racine 1, père 2n, mère 2n+1.
