# audit (fiche 19)

Rôle : un seul journal par arbre, qui a fait quoi et quand, lu à trois endroits du site local : page Audit (tous les arbres), page d'un acte, fiche d'une personne.

- **Entrée** : `geste(arbre, faire)` remplace `transaction` dans les modules qui écrivent. Des déclencheurs temporaires relèvent chaque ligne touchée ; à la fin, une seule ligne est écrite, dans la même transaction. Un geste dans un geste se fond dans celui du dehors.
- **Récit** : chaque module dit ses mots dans son `interne/audit.js`, importé par son `schema.js` : `suivre(table, { rang, champs, titre, dire, cibles, cle, consequences, passe })`. `nommer` et `citer` donnent le nom d'une cible et les personnes d'un acte.
- **Auteur** : `agir({ auteur, contexte, agent }, faire)`, posé une fois par le serveur du site, la relecture, la lecture des dépôts et la collecte. Sans lui : ligne de commande, Claude si `CLAUDECODE` est présent, sinon l'utilisateur.
- **Sortie** : `lister(arbres, { texte, acte, individu, actes, apres, limite })`, `detailler(arbre, id)` avec avant et après comparés mot à mot.
- **Contrat** : `geste`, `agir`, `suivre`, `nommer`, `citer`, `retenir`, `lister`, `detailler`, `reprendre`, `oublis`, `enMots`, `enDate`, `compter`, `nombrer`.
- **Commandes** : `./gen audit bilan | chercher "mots" | reprendre [--confirmer]`. Sans `--confirmer`, `reprendre` compte seulement.
- **Tests** : `node --test modules/audit` ; chaque adresse d'écriture du site : `modules/site/tests/serveur.test.js`.

## Pièges
- Une table ajoutée à un module n'est tracée que si elle est déclarée par `suivre`. Une écriture hors de `geste` ne laisse rien : `oublis(arbre)` la montre, dans les tests.
- Le journal refuse UPDATE, DELETE et REPLACE. Une erreur se corrige par un nouveau geste.
- Rien n'a changé, ou rien à dire : pas de ligne.
- Une date illisible se montre telle quelle (`enDate`) : un récit ne doit jamais faire échouer un geste.
- `retenir` garde ce qu'aucune table ne garde : la seconde transcription d'un acte déjà transcrit.
- `le` est en heure universelle, vide si la date est inconnue. L'heure de Paris se calcule à l'affichage.
- La ligne de commande ne montre que l'action et ses cibles : un commentaire non transmis reste caché à Claude.
- Le journal cite des vivants : jamais dans `statiques`, ni dans les paquets, ni dans la version partagée.
- Non tracés : `vu`, registres, notes de vue, envoi d'un fichier avant son dépôt.
