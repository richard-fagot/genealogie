# indices (fiche 13)

Rôle : ce qu'on a raconté à l'utilisateur sur une personne (« elle serait décédée en 1926 à… »), noté sur sa fiche dans le site local. Un indice oriente une recherche ; il ne prouve rien.

- **Entrée** : un texte et, s'il le souhaite, de qui il le tient ; saisi par l'utilisateur sur la fiche, ou par `inscrire` quand il le dit dans la conversation.
- **Sortie** : `lister(arbre, individu?)`. Sans `issue`, l'indice est à exploiter ; sinon `confirme`, `dementi` ou `introuvable`, avec la suite écrite par Claude et les actes.
- **Contrat** : `lister`, `inscrire`, `effacer`, `suivre`.
- **Commandes** : `./gen indices bilan | inscrire <json> | suivre <json>`.
- **Tests** : `node --test modules/indices`.

## Pièges
- Jamais de fait tiré d'un indice seul : ni dans l'arbre, ni dans le GEDCOM. `confirme` et `dementi` exigent un acte.
- Garder les mots de l'utilisateur. Ne pas corriger son texte : écrire dans `suite`.
- Changer le texte remet l'indice à exploiter ; changer le témoin, non.
- Effacer retire de la fiche, la ligne reste en base (`efface_le`).
- Un indice nomme des vivants : jamais dans les paquets, ni dans la version partagée.
- `fusion` ne reprend pas les indices : ils restent dans leur arbre d'origine.
- Toute écriture passe par `geste` (module audit) ; les mots sont dans `interne/audit.js`.
