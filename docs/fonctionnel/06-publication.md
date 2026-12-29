# 06. Publication protégée

**But** : partager le site en ligne avec les seules personnes à qui l'utilisateur donne le mot de passe.

## Attendu
- Données, fiches, images et noms de fichiers chiffrés **avant** la mise en ligne ; déchiffrement dans le navigateur après saisie du mot de passe.
- Mot de passe fort, généré localement, montré à l'utilisateur dans son terminal, renouvelable.
- Chargement rapide : on ne déchiffre que ce qui s'affiche, on ne republie que ce qui change.
- Site signalé aux moteurs de recherche comme à ne pas indexer.

## Règles
- Chiffrement authentifié et dérivation de clé reconnus et actuels. Pas d'algorithme maison.
- Le mot de passe n'est jamais versionné, publié ni écrit dans un journal.
- Exclus par défaut : personnes vivantes, personnes nées depuis moins de 100 ans sans décès connu, et images issues d'un accès réservé.
- Signatures : seulement celles que l'utilisateur a acceptées, sur des images dont le site d'archives autorise la diffusion.
- La mise en ligne est une action de l'utilisateur, jamais automatique.

Limites à rappeler à l'utilisateur : mot de passe commun, donc pas de retrait individuel ; le renouveler n'efface pas les copies déjà faites.

## Accepté si
- Une recherche des noms de l'arbre dans les fichiers publiés ne trouve rien.
- Mauvais mot de passe : message clair, aucune donnée.
- Essai réussi dans Chrome, Safari et Firefox, en HTTPS.
