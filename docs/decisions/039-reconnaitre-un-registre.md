# 039 : reconnaître un registre

**Date** : 30/12/2026. **Décidé par** : l'utilisateur. Complète la décision 011.

- **Constat** : un registre se reconnaissait d'abord à son adresse web. Certains sites donnent la même à tous : une cote en écrasait une autre, et les pages de deux registres se mélangeaient.
- **Identifiant** : le numéro R, propre à l'arbre. Il ne change jamais.
- **Reconnaissance** : même site et même cote, espaces et majuscules à part. Commune, type ou années qui se contredisent : refus, et Claude tranche avec `id` (le même) ou `distinct_de` (un autre). Sans cote : site, commune, type et années identiques. L'adresse n'est qu'un lien.
- **Rien ne s'écrase** : registre ou vue reconnus, seul le vide se remplit et la note s'ajoute. Corriger demande l'`id`.
- **Lieu** : pays, région, département, dans une table à part, `registres_lieux` : les bases existantes s'ouvrent sans changement.
- **Document de l'utilisateur ou copie vers un autre arbre** : jamais refusé ; un doute fait un registre à part, que `./gen memoire registres` montre.
- **Contrats** : `memoire` ajoute `trouverRegistre` ; `enregistrerRegistre` et `enregistrerVue` n'écrasent plus. Touchés : `collecte`, `televersement`.
- **Écarté** : réunir deux registres par une commande ; couper « Paris 9e » en commune et arrondissement.
