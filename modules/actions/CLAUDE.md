# actions (fiche 12)

Rôle : la liste de ce que l'utilisateur seul peut faire, hors validations : déposer un scan, demander un acte, répondre à une question, entretenir le projet. Affichée dans l'onglet « À faire » du site local.

- **Entrée** : une action ajoutée par Claude ; la réponse de l'utilisateur, depuis le site.
- **Sortie** : `lister(arbre)`, état calculé : `a_faire`, `signalee` (l'utilisateur a répondu, à Claude de traiter), `close`.
- **Contrat** : `lister`, `ajouter`, `repondre`, `reprendre`, `clore`.
- **Commandes** : `./gen actions bilan | ajouter <json> | clore <n°> --motif "…"`.
- **Tests** : `node --test modules/actions`.

## Pièges
- N'y mettre que ce que Claude ne peut pas faire. Un acte trouvable en ligne sur un site ouvert est une recherche, pas une action.
- Une validation, un doute d'acte ou un commentaire n'y vont pas : ils ont déjà leur place dans « À valider ».
- `deposer` avec `actes` se ferme seul quand chaque acte a une image. S'il faut une page de plus pour un acte qui en a déjà une, prendre `repondre`.
- « C'est fait » ne lance rien : Claude lit `bilan` en début de séance, traite, puis `clore`.
- `bilan` cite aussi les actes de famille sans image que personne n'a demandés.
- Ces textes citent des vivants : jamais dans les paquets, ni dans la version partagée.
- Toute écriture passe par `geste` (module audit) ; les mots sont dans `interne/audit.js`.
