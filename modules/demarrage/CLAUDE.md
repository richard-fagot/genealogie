# Module demarrage

Premier lancement : vérifie la machine, crée un arbre et sa personne de départ. Fiche : `docs/fonctionnel/20-demarrage.md`.

- **Entrées** : options ou réponses au clavier ; modèles de `modeles/`.
- **Sorties** : `arbres/<nom>/` (base, `recherche/famille.md`, `reprise.md`, `demandes/MODELE.md`), et `arbres/.reglages.json` si c'est le premier arbre.
- **Commandes** : `./gen demarrer` (raccourci de `demarrage commencer`), `./gen demarrage verifier`, `./gen demarrage exemple` (famille inventée de `exemples/`).
- **Fichiers** : `interne/outils.js` présence des outils ; `modeles.js` contrôle et copie ; `questions.js` clavier ; `exemple.js` arbre d'exemple.

## Pièges
- La personne de départ passe par `importerFamille`, comme tout `famille.md` : `./gen arbre famille` la retrouve ensuite, sans doublon.
- `claude` : seule sa version est demandée. Jamais lire, demander ni garder d'identifiants.
- Un arbre existant n'est jamais touché.
