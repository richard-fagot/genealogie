# 07. Fusion d'arbres

**But** : réunir l'arbre de l'utilisateur, celui de son épouse, puis ceux des conjoints de leurs enfants, sans rien casser.

## Attendu
- Cas courant : un arbre par époux. Si les époux et leur acte de mariage sont dans les deux avec les mêmes identifiants, la fusion les rejoint seule.
- Chaque arbre vit séparément, avec son responsable, et peut s'échanger entre machines avec ses preuves.
- L'ajout d'un arbre propose les doublons probables : nom, dates, lieux, parents, conjoint et surtout même acte source.
- Chaque doublon est validé par l'utilisateur comme les individus (voir 02).
- Une fois réunis, on choisit la racine. Avec un enfant du couple, l'utilisateur devient 2 et son épouse 3.

## Règles
- Aucune fusion automatique. Aucune suppression : les preuves des deux côtés sont gardées.
- Les conflits (deux pères, dates incompatibles, boucle) bloquent et sont expliqués.
- Une fusion s'annule entièrement, même après d'autres ajouts.
- Un même arbre peut être ajouté à nouveau après mise à jour, sans créer de doublons.
- Les liens existants vers les fiches restent valables.

## Accepté si
- Deux arbres d'essai avec un ancêtre commun sont réunis, numérotés correctement, puis séparés sans différence avec le départ.
