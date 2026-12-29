# site (fiche 04)

Rôle : montrer un arbre, en site local pour valider ou en fichiers statiques. Ne possède aucune donnée ; les décisions passent par `validation`.

- **Entrée** : un « lot » (`lireLot(arbre)`), objet en mémoire. `lot.fratrie` : personnes avec fiche et recherche, marquées `f: 1` dans l'index ; hors chiffres, carte et éventail. `fusion` en fabrique aussi, `publication` le filtre.
- **Sortie** : pages servies en direct, ou `sorties/<arbre>/site/`, régénérable.
- **Contrat** : `contrat.js` (`lireLot`, `valides`, `vies`, `preparer`, `statistiques`, `generer`, `servir`).
- **Commandes** : `./gen site ouvrir [--port 4173] [--sans-avis]`, `./gen site generer [--racine id] [--titre "…"]`, `./gen site lieux`.
- **Tests** : `node --test modules/site`.

## Fichiers
- `interne/lot.js` lecture ; `statistiques.js` chiffres (calcul pur) ; `paquets.js` données par paquets de 256 au plus ; `faits.js` métiers et domiciles réunis en périodes ; `feuilles.js` assemble `fiche.js`, `style.css` et `polices.css`, module `arbreacte` compris ; `preuves.js` ordre des actes ; `dossiers.js` lecture de `arbres/<arbre>/recherche/demandes/` ; `serveur.js` version locale ; `vignettes.js` images réduites du mur et copies JPEG des TIFF nommés « .jpg », en local (gardées dans `cache/`). À qui est un acte (`sujets`, `genre`) et `vies` : module `validation`.
- `interne/web/` application : `source.js` (accès aux données, remplacé par `publication`), `outils.js`, `visionneuse.js`, `fiche.js` (ordre des rubriques, contexte `c` partagé), `fiche/` (une rubrique = un `.js` et un `.css`, à déclarer dans `RUBRIQUES`), `roue.js`, `app.js`, `style.css` (variables de la maquette), `polices/`. Local seulement : `source.locale.js`, `arbres.js` (choix de l'arbre), `validation.js`, `acte.js` (vérifier un acte), `a-faire.js` (module `actions`), `indices.js` (module `indices`), `dossiers.js` (dossiers de recherche), `avancement.js` (carrés de la fiche, module `avancement`), `entourage.js` (témoins et pistes, module `entourage`), `televersement.js` (zone de dépôt, module `televersement`), `report.js` et `.css` (« À résoudre » et « Prouver par un acte », module `report`), `avis.js` et `.css` (« Avis sur tes décisions », module `avis` ; `L.conseil`), `reperage.js` et `.css` (« Retrouver dans les actes », module `reperage`), `correction.js` et `.css` (corriger un acte : une correction redessine la page, `TAPES` et `PLACE` d'`acte.js` gardent la saisie et l'endroit), `justification.js` et `.css` (icône et encart d'une donnée : fil, choix, doute ; seul l'état civil l'appelle).
- Adresses locales : `/<arbre>/…`, un site par dossier d'`arbres/`, `/` mène à l'arbre par défaut. L'arbre vient toujours de l'adresse, jamais d'un état du serveur.

## Données facultatives dans `arbres/<arbre>/`
- `lieux.json` : `{"Lieu": [latitude, longitude]}`, pour les distances et la carte (module `carte`).
- `recits/<uuid>.md` : récit de dix lignes, écrit **à la demande de l'utilisateur**. Séparer ce qui est prouvé pour la personne et ce qui est vrai pour l'époque, une source par fait, ni sentiment ni dialogue inventé.

## Pièges
- Pas de `fetch` ni de module ES dans les fichiers communs : interdits en `file://`. Réservés à la version locale.
- `acte.js` découpe la transcription en `span[data-d]` : tout reflux doit garder la longueur du texte, sinon les positions sont fausses.
- `arbres.js`, `validation.js`, `acte.js`, `a-faire.js`, `indices.js`, `dossiers.js`, `avancement.js`, `entourage.js`, `televersement.js`, `justification.js`, `report.js`, `avis.js`, `reperage.js`, `correction.js`, les commentaires et le carnet ne doivent jamais entrer dans `statiques` ni dans les paquets : ils citent des vivants.
- Un dossier `R….md` paraît sur les fiches citées par `personnes` (8 signes au moins) dans son en-tête, dans l'arbre dont il occupe le dossier.
- Relecture des commentaires et lecture des dépôts : options `relire`, `televerser` et `aviser` de `servir`, branchées par `ouvrir` ; absentes, tout attend. Dans les tests, toujours un faux.
- Les fichiers de `web/` sont gardés en mémoire : relancer `ouvrir` après une modification. Toute écriture du serveur appelle `perimer()` : le navigateur garde les paquets, `version` lui dit de les relire.
- Le serveur ne répond qu'à une demande à la fois : une page demande ses seules listes, `local.charger('file', 'actes', 'signatures')`, jamais toutes. `perimer` les dit vieilles. Une boucle de lectures en base passe par `lecture` (`commun/base.js`) : quinze fois plus vite sur le disque partagé.
- Couleurs de branche : classes `b0` à `b3`, calculées par `brancher` (`roue.js`).
- Essayer une décision : copier l'arbre dans un autre dossier parent. Une copie laissée dans `arbres/` paraît dans le sélecteur, et ses commentaires sont relus.
- Liseré de l'éventail : `suivi` donné à `dessinerRoue`, en local seulement ; absent en mode « Preuves ». Pastille rouge : `suivi[id].neuf` (module `nouveautes`). Acte validé : `valide`, calculé dans `validation` (`estValide`) et lu partout ; dans le navigateur, `GEN.etatActe(id)` pour l'acte, `c.etat(id)` sur une fiche : vert dès que le bloc de cette personne est jugé.
- `--vert`, `--orange`, `--clair` : réservés à l'avancement. Les classes des carrés sont `c-…` : `.vide` existe déjà.
- Tout texte affiché passe par un nœud texte, jamais par `innerHTML`.
- Le nom affiché aussi : `nomAffiche` (`commun/noms.js`) et `GEN.nom` (`web/outils.js`) ; un test compare.
- `enVie` existe deux fois (`commun/vie.js`, `web/roue.js`) : les garder identiques.
- État affiché = `etat(i)` (`lot.js`) : `en_cours` est un candidat avec acte (hachures), `sans_acte` un candidat sans acte (points, d'après `avecActe`, posé par `lireLot`), `a_revoir` une remarque de l'utilisateur (quadrillage).
- Les motifs de l'éventail portent la classe de branche : un motif SVG n'hérite pas des couleurs de la case.
- Signature : sur la fiche si sa mention est rattachée, sinon sous l'acte. Les écartées ne sortent que par `/signatures`, en local.
- Couleur d'une case = statut de la personne ; bouton « Preuves » = `solidite` (`lot.js`), tirée du statut des données (décision 022). `GEN.preuve` affiche une donnée, `GEN.jauge` un acte ; ne jamais montrer le champ `confiance` d'un fait ou d'un lien.
- Un acte valide les personnes qu'il cite (décision 019) : `portee` (`validation`) dit qui entre, `pret` (`validation.js`) range la liste.
- `servir` signe « L'utilisateur, site » tout geste reçu (`agir`, module audit). `audit.js` et `audit.css` sont locaux : jamais dans `statiques`. Adresse d'écriture ajoutée = essai à ajouter dans `serveur.test.js`.
