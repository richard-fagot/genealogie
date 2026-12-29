# 010. Deux noms pour un enfant reconnu (24/12/2026, demandé par l'utilisateur)

- **Règle** : né sous le nom de sa mère, puis reconnu, légitimé ou nommé comme son père : « prénom nom_père (né nom_mère) », partout.
- **Donnée** : `individus.nom` = nom du père ; fait `NOM_NAISSANCE` = nom de la mère, avec sa source, vérifiable sur l'acte. Les autres variantes restent des faits `NOM`.
- **Écarté** : écrire « (né …) » dans le nom lui-même. Recherche, statistiques, fusion et autres logiciels le liraient comme un patronyme.
- **Un seul calcul** : `nomAffiche`, `nomsDe` dans `commun/noms.js`. Le navigateur a sa copie, comparée par un test.
- **GEDCOM 7** : deux `NAME`, le second avec `TYPE BIRTH`, valeur prévue par la norme.
- **Publication** : une personne protégée est caviardée sous ses deux noms.
