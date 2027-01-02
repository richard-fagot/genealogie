# Carte des modules

De l'écran ou de la fonction au fichier : `docs/cartographie.md`. Ici : rôles, dépendances, contrats.

Commande unique : `./gen <module> <action>` (`./gen` seul liste les modules, `./gen <module>` ses actions ; `./gen seance` réunit les bilans de début de séance, `commun/seance.js`). Node 26, `npm install` pour `sharp` (images) et `talisman` (distance entre deux noms).

| Dossier | Rôle | Utilise | État |
|---|---|---|---|
| `commun/` | Base SQLite, dates approximatives et républicaines, bornes de vie, noms affichés et cherchés, ressemblance des noms et prénoms (`ressemblance.js`, table `prenoms.json` refaite par `outils/prenoms.mjs`), passages et dates d'un texte, règles de contrôle, Claude séparé, recadrages jetables, résumé de séance | | fait |
| `modules/memoire/` | Registres, vues, actes, mentions, recherches, images, sauvegarde | commun, audit | lot 1 |
| `modules/validation/` | Individus et leur statut, fiches, décisions, carnet | commun, memoire, audit | lot 1 |
| `modules/lecture/` | Ce qu'un acte dit, mention par mention, et ce qu'on attend de lui (grille) ; seule porte d'entrée des actes | commun, memoire, arbreacte, audit | lot 2 |
| `modules/report/` | Données d'actes absentes des fiches : signaler, reprendre, écarter ; corriger un acte depuis sa page | commun, lecture, memoire, validation, audit | lot 1 |
| `modules/avis/` | Avis de Claude sur une décision : à l'aveugle puis confronté, avis d'ensemble, initiatives | commun, memoire, lecture, validation, report, audit | lot 4 |
| `modules/reperage/` | Personnes de l'arbre sans doute citées dans un acte déjà lu ; autres voies quand une source manque | commun, memoire, lecture, validation, arbreacte, audit | lot 5 |
| `modules/arbre/` | Sosa, cohérence, GEDCOM, import de `famille.md` | commun, memoire, validation | lot 1 |
| `modules/frises/` | Événements historiques et scientifiques, dessin des frises | commun | fait |
| `modules/collecte/` | File des pages lues par plusieurs agents, un seul écrivain | memoire, validation, audit, lecture | fait |
| `modules/carte/` | Lieux de vie de chacun, trajets, page « Carte » | validation | fait |
| `modules/relecture/` | Un Claude séparé relit l'acte dès qu'un commentaire est transmis | memoire, validation, audit, lecture, report | fait |
| `modules/televersement/` | Un document déposé par l'utilisateur sur une fiche devient un acte à valider, lu par un Claude séparé | memoire, validation, arbre, audit, lecture | fait |
| `modules/nouveautes/` | Ce qui a changé chez une personne depuis que l'utilisateur l'a vue | validation, avancement, actions, indices, memoire | fait |
| `modules/actions/` | Ce que l'utilisateur seul peut faire, hors validations | memoire, validation, audit | fait |
| `modules/indices/` | Ce qu'on a raconté à l'utilisateur sur une personne, à exploiter | memoire, validation, audit | fait |
| `modules/avancement/` | Où en est chaque personne : actes validés, à valider, introuvables, à chercher | memoire, validation, audit | fait |
| `modules/entourage/` | Témoins, parrains et déclarants ; proches dont les actes peuvent débloquer un ascendant | memoire, validation | fait |
| `modules/arbreacte/` | Petit arbre des personnes qu'un acte nomme, d'après l'acte seul | commun | fait |
| `modules/audit/` | Journal des gestes : qui a fait quoi, et quand ; page et blocs « Audit » | commun ; `reprendre` charge les contrats de tous | fait |
| `modules/site/` | Site : version locale pour valider, version statique ; fiches, roue, frise, statistiques | arbre, validation, memoire, frises, carte, relecture, televersement, nouveautes, actions, indices, avancement, arbreacte, report, avis, reperage, audit | fait |
| `modules/publication/` | Filtre des vivants, chiffrement ; contrôle du code avant commit et envoi | site, validation, carte | fait, Safari et Firefox à essayer |
| `modules/consommation/` | Où partent les tokens : relevé des journaux, page locale | collecte | fait |
| `modules/demarrage/` | Premier lancement : vérifie la machine, crée un arbre et sa personne de départ, ou l'arbre d'exemple | commun, arbre, memoire, validation, lecture | fait |
| `modules/fusion/` | Réunion d'arbres | arbre, validation, memoire, site, publication | fait |

- On n'importe d'un module que son `contrat.js`. `commun/tests/modularite.test.js` le vérifie.
- Données : `arbres/<nom>/`, hors Git. Arbre par défaut : `arbres/.reglages.json` (`commun/base.js`) ; autre : `--arbre nom` ou `GEN_ARBRE`. Dossier de recherche : `arbres/<nom>/recherche/`, né de `modeles/`. Dépôt : `depot/` pour l'arbre par défaut, `depot/<nom>/` pour les autres.
- Commun à tous les arbres : `arbres/.sites/` (réservations, pages ouvertes par jour, `accords.json`, et `sites.md` : lignes propres à l'utilisateur, qui passent avant `docs/sites.md`) ; `docs/decisions/017-plusieurs-arbres.md`.
- Produit, régénérable : `sorties/`. Arbres réunis : `fusions/`. Mot de passe : `.secrets/`. Statistiques de tokens : `mesures/`. Tous hors Git.
- Sauvegarde et restauration : `docs/sauvegarde.md`.
- Tests : `node --test modules/<nom>` ; tout : `npm test`.

## Contrats

| Module | Fonctions publiques principales |
|---|---|
| audit | `geste`, `agir`, `suivre`, `nommer`, `citer`, `retenir`, `lister`, `detailler`, `reprendre`, `oublis` |
| memoire | `enregistrerRegistre/Vue/Acte`, `trouverRegistre`, `deplacerActes`, `garderRelecture`, `chercher`, `dejaCherche`, `noterRecherche`, `lireRecherches`, `registresDe`, `registresNonNotes`, `etatRegistre`, `lireActe`, `enregistrerSignature`, `lireSignatures`, `enregistrerReperes`, `lireReperes`, `situer`, `localiser`, `nonLocalises`, `vuesAvecImage`, `retirerImage`, `integrerDepot`, `sauvegarder`, `restaurer` |
| validation | `proposer`, `ressemblants`, `completer`, `declarer`, `detacher`, `rouvrir`, `aValider`, `lignee`, `fratrieDe`, `racineDe`, `carnetDe`, `decider`, `annulerDecision`, `aRevoir`, `lireIndividus`, `dossier`, `noterRecherche`, `recherchesDe`, `sujets`, `genre`, `vies`, `signatures`, `deciderSignature`, `actesSansImage`, `etatImages`, `purgerImages`, `chercherIndividus`, `actesAValider`, `etatsActes`, `aIdentifier`, `refusees`, `arbitrer`, `arbitragesDe`, `sujetDe`, `informations`, `verifier`, `verifDe`, `commenter`, `transmettre`, `repondre`, `donnerAvis`, `motsDeClaude` |
| lecture | `enregistrer`, `controlerEntree`, `attendues`, `donneesLues`, `controlerLecture`, `enregistrerDonnee`, `retirerDonnee`, `retirerLien`, `corrigerActe`, `corrigerPersonne`, `placer` |
| report | `anomalies`, `aResoudre`, `reprendre`, `ecarter`, `retablir`, `trancher`, `corrigerTexte`, `corriger`, `ajouter`, `retirer`, `affecter`, `confirmer`, `verifier`, `lecturesDe`, `aReverifier` |
| avis | `autour`, `lister`, `compterDoutes`, `surveiller`, `GESTES` |
| reperage | `preparer`, `rapprochements`, `reste`, `ecarter`, `retablir`, `oublis`, `compterOublis`, `ecarterOubli`, `retablirOubli` |
| arbre | `charger`, `sosa`, `controler`, `exporterGedcom`, `importerFamille` |
| collecte | `accorder`, `lireAccords`, `deposer`, `vider`, `prendre`, `rendre`, `ouvrirPage`, `pageDeposee` |
| consommation | `relever`, `bilan` |
| relecture | `surveiller` |
| televersement | `recevoir`, `deposer`, `lister`, `retirer`, `surveiller` |
| nouveautes | `relever`, `nouveautes`, `voir` |
| actions | `lister`, `ajouter`, `repondre`, `reprendre`, `clore` |
| indices | `lister`, `inscrire`, `effacer`, `suivre` |
| avancement | `avancement`, `declarer`, `confirmer`, `retirer` |
| entourage | `entourage`, `omissions`, `pistes`, `preparer` |
| arbreacte | `arbreActe`, `scriptArbreActe`, `styleArbreActe` |
| frises | `lireFrises`, `frisesDe`, `regimesDe`, `scriptFrise` |
| site | `lireLot`, `valides`, `vies`, `preparer`, `statistiques`, `generer`, `servir` |
| publication | `verifierDepot`, `preparer`, `renouvelerMotDePasse`, `imagesAutorisees` |
| demarrage | `creer`, `creerExemple`, `verifier` |
| fusion | `ajouterArbre`, `proposerDoublons`, `traiterDecisions`, `reunir`, `annuler`, `reexaminer` |

## Anatomie d'un module

```
modules/<nom>/
  contrat.js   seul fichier importable ; exporte aussi `commandes`, lues par ./gen
  interne/     code privé ; schema.js s'il possède des tables
  tests/       node --test
  CLAUDE.md    40 lignes maximum : rôle, entrées, sorties, commandes, pièges
```

Créer un module = créer ce dossier : `./gen`, les tests et le contrôle des frontières le trouvent seuls.

## Pour une évolution, lire seulement
1. la fiche de `docs/fonctionnel/` ;
2. le `CLAUDE.md` et les fichiers du module ;
3. le `contrat.js` des modules de la colonne « Utilise ».

## Sorties courtes
`./gen` affiche 12 lignes au plus ; le reste va dans `arbres/<nom>/journal/`. Les tests n'affichent que les échecs.

Décisions et alternatives écartées : `docs/decisions/`.
