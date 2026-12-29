# nouveautes (fiche 16)

Rôle : dire ce qui a changé pour une personne depuis que l'utilisateur l'a vue. C'est la pastille rouge de l'arbre.

- **Entrée** : `validation` (personnes, liens, actes, mots de Claude), `avancement` (propositions), `actions`, `indices`.
- **Sortie** : `nouveautes(a, releve)` : individu → changements en mots. Table `vus` : ce qui est déjà vu.
- **Contrat** : `relever(a, propositions)` (lourd, à garder tant que la base ne bouge pas), `nouveautes`, `voir(a, releve, {individu | acte})`.
- **Commande** : `./gen nouveautes bilan`. **Tests** : `node --test modules/nouveautes`.

## Règles
- Rien n'est à déclarer par les autres modules : on compare ce que porte la personne à ce qui a été vu.
- Compte : acte, donnée, lien, réponse ou avis de Claude, action traitée, indice suivi, acte proposé introuvable.
- Ne compte pas : une personne nouvelle, les liens vers elle, un statut, un geste de l'utilisateur, une donnée retirée, une recherche sans résultat.
- Vu : fiche de la personne ouverte, ou page de l'acte ouverte (pour tous ceux qu'il cite).

## Pièges
- Une clé dit le contenu, jamais le numéro de ligne : `proposer` efface et réécrit tout à chaque fois.
- Une personne nouvelle est notée vue au premier calcul (site ou `bilan`), avec ce qu'elle porte à ce moment.
- `nouveautes` écrit dans `vus` : pas en lecture seule (`GEN_LECTURE=1`).
