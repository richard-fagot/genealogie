# lecture (fiche 21)

Rôle : ce qu'un acte dit, mention par mention, et ce qu'on attend de lui. Ne connaît **aucune personne de l'arbre** : reporter sur une fiche est le rôle de `report`.

- **Entrées** : un acte neuf ou à compléter, avec ses réponses (`enregistrer`, **seule porte**) ; une réponse (`enregistrerDonnee`) : donnée, statut, passage exact ou motif.
- **Sorties** : `actes` et `mentions` (par `memoire`), tables `donnees_lues` et `liens_lus` ; anomalies L1 (donnée exigée sans réponse), L2 (passage absent du texte), L3 (dite absente sans motif alors que le texte peut en parler).
- **Contrat** : `enregistrer(arbre, acte, {famille, auteur, tolerer})`, `controlerEntree(acte, {famille})` (sans rien écrire), `attendues(acte)`, `donneesLues`, `controlerLecture(arbre, acte, connues)`, `enregistrerDonnee`, `retirerDonnee`, `retirerLien`, `corrigerActe`, `corrigerPersonne` (`interne/correction.js` ; le site et la relecture passent par `report`, qui dit ce qui est à revérifier).
- **Commandes** : `./gen lecture enregistrer <json>`, `manques <acte> [--famille]`, `acte <n°>`. **Tests** : `node --test modules/lecture`.

## Fichiers
`grille.json` : données attendues par type d'acte, modifiable sans toucher au code ; Claude propose un changement, l'utilisateur le décide. Clé `actes` : ce que L1 réclame aux actes déjà en base ; clé `porte` : grille complète, exigée de Claude à l'entrée. `interne/porte.js` l'entrée, `interne/donnees.js`, `interne/regles.js` (une règle = un objet, avec son erreur injectée dans les tests).

## Pièges
- Âge, métier, lieu et parents viennent des mentions, sans copie dans `donnees_lues` : une information n'est écrite qu'une fois.
- `connues` : données déjà tirées de l'acte et rangées sur une fiche. Sans elles, L1 crie pour tous les anciens actes ; `report` les fournit.
- `LIEU` d'une mention n'est pas toujours un domicile : conservé, jamais reporté.
- Avant le 20 septembre 1792, un acte noté « naissance » est un baptême : la grille accepte les deux.
- **Une réponse manquante est refusée à Claude**, avec la liste ; l'utilisateur n'est jamais bloqué. `tolerer` : dépôt, après deux renvois ; `manques` rend ce qui reste.
- Acte déjà en base (`id`) : jamais refusé pour ce qui lui manquait avant.
- **Personne déjà citée** (décision 038) : dans un acte complété, une personne sans `id` qui ressemble à une autre que l'envoi ne cite pas est refusée à Claude, quel que soit le rôle. C'est elle : donne son `id`. Vrai homonyme (père et fils) : cite le premier par son `id` (`{"id":12}` suffit), l'autre sans. Comparaison : `dejaCitees`, dans `commun/ressemblance.js`. `corrigerPersonne`, geste de l'utilisateur, n'est pas contrôlé.
- `de`, `vers` : rang dans `mentions`, depuis 0. Dans un dépôt, Claude numérote depuis 1 (`televersement/interne/lecture.js` convertit).
- La base refuse toute écriture hors de la porte (`commun/porte.js`, décision 034), sqlite3 compris. Seul ce module l'ouvre ; dans les tests, `sansPorte`. Un déclencheur ne se modifie pas en changeant le code : `IF NOT EXISTS` garde l'ancien, il faut le renommer.
- Lien écrit (`liens_lus`) : remplace celui que les rôles laissaient déduire.
- Passage cité : dans l'original, ou à défaut dans la traduction (`citee`), où le programme lit âges et dates. À l'entrée d'un acte, Claude cite toujours l'original.
