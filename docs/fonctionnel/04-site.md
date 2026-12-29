# 04. Site : statistiques, roue, fiches

**But** : explorer l'arbre, sur ordinateur et téléphone.

## Deux versions, une interface
- **Locale** (`./gen site ouvrir`) : lit la base en direct, sert à valider (voir 02).
- **En ligne** : statique, chiffrée, pour les proches (voir 06). Ni validation, ni carnet.

## Choisir l'arbre (version locale)
- Une liste « Arbre » dans l'en-tête, cachée s'il n'y en a qu'un. Tout suit : arbre, actes, validation, « À faire », carte, époque, chiffres.
- La page reste la même ; depuis une fiche ou un acte, retour à l'éventail.
- Deux onglets peuvent montrer deux arbres : une décision va toujours dans l'arbre affiché.
- La version en ligne ne montre qu'un arbre et ne cite jamais les autres.

## Apparence
Thème clair seulement : fond blanc, bleu nuit pour ce qui est actif, vert pour validé, orange pour à valider. Les quatre couleurs de branche servent à l'éventail, à la carte et aux listes. Libre Franklin partout, Source Serif 4 pour les transcriptions, avec polonais et cyrillique ; polices livrées avec le site. Pages de 960 px, sauf éventail, carte et acte. Contraste d'au moins 4,5:1, aucun défilement horizontal à 390 px.
Accueil : l'arbre en éventail, qui donne plus de place aux lignées longues. Puis le mur d'actes par siècle, l'époque, les chiffres. Les états ont toujours un mot, jamais la seule couleur.

## Onglet 1 : statistiques
Validés seuls par défaut, avec un choix pour inclure le reste.
- Nombre d'individus, d'hommes, de femmes ; répartition par statut.
- Ancêtre le plus lointain, par date et par génération, en distinguant prouvé (chaque lien jusqu'à lui figure dans un acte validé) et supposé.
- Ancêtres trouvés sur possibles, par génération.
- Ancêtres communs à plusieurs branches.
- Âge au mariage et au décès, nombre d'enfants, par siècle.
- Noms, prénoms, métiers et lieux les plus fréquents ; distance entre naissance et décès.
- Personne à la plus longue vie, couple marié le plus longtemps, plus grande fratrie.
- Avancement : actes lus, faits à source unique, branches bloquées.

## Onglet 2 : roue généalogique
- Racine et nombre de générations au choix.
- Aspect par statut : plein = validé, pâle = à valider, hachuré = candidat avec acte, à points = candidat sans acte (connu par un récit, une note ou un arbre en ligne), quadrillé = à revoir. Le mot est dans la légende et sur chaque case.
- « Avec acte » : au moins un acte enregistré est la source d'un fait, d'une union ou d'un lien. Cela ne veut pas dire « sûr » : seul l'utilisateur valide. Les candidats de toutes les branches restent visibles.
- Un candidat entre avec l'acte qui le cite, ou par un témoignage (voir 02).
- Les fratries des ascendants n'y sont pas, ni dans les chiffres ; elles ont une fiche (voir 02).
- Un bouton « Preuves » change la lecture : plein = données prouvées, plus pâle = candidates, puis à prouver (statuts : voir 02). Une personne peut être dans l'arbre par témoignage sans que rien ne soit prouvé.
- Une date choisie met en évidence les personnes vivantes ce jour-là. Dates incomplètes : « peut-être vivant », avec un aspect distinct.
- Un clic ouvre la fiche.

## Fiche d'un individu
- Ordre des rubriques et statuts : voir 02. Beaucoup d'actes pour une donnée : les plus solides d'abord, le reste se déplie.
- Images des actes zoomables sur place et en plein écran, à côté de la transcription et de la traduction. Chaque acte d'une fiche a son adresse.
- Version partagée : même fiche et même fil, sans décision, avis, indices, dossiers, carnet ni carrés.
- Signatures de la personne, avec lien vers l'acte. Celles d'un maire ou d'un témoin sans fiche sont sous l'acte.
- Frise de sa vie : voir 05.
- Liens vers parents, conjoints, enfants.
- Dossiers de recherche (`arbres/<arbre>/recherche/demandes/`), en local seulement : la question, son état, puis le dossier entier avec ses tableaux, sa carte et des liens vers les actes. L'en-tête du dossier dit les personnes.
- Récit facultatif de dix lignes, écrit à la demande de l'utilisateur. Il sépare ce qui est prouvé pour la personne de ce qui est vrai pour son époque, avec une source par fait. Ni sentiment ni dialogue inventé. Pour un soldat : fiche matricule et journal de son régiment.

## Prochain lot (accepté par l'utilisateur le 23/12/2026)
Règle du temps commune à l'arbre et aux actes. L'éventail et le mur sont faits. Plus tard : carte des lieux de vie selon l'année.

## Accepté si
- Les chiffres correspondent à l'arbre sur un jeu d'essai calculé à la main.
- Le site reste fluide avec 2 000 individus.
- Il s'utilise au clavier et sur téléphone.
