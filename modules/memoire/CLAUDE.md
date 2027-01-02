# memoire (fiche 01)

Rôle : garder registres, vues, actes, mentions, recherches et images. Ne rien relire ni rechercher deux fois.

- **Entrées** : JSON (fichier ou entrée standard), fichiers de `depot/` (arbre de l'utilisateur) ou `depot/<nom>/` (autres arbres), tuiles d'image.
- **Sorties** : `arbres/<nom>/base.sqlite` et `images/`. Réponses courtes ; `voir-acte` pour le détail.
- `sans_transcription` : raison affichée à l'utilisateur quand un document ne peut pas être transcrit ; chaîne vide pour la retirer.
- Fichiers de l'utilisateur : certains sont en Windows-1252. Décoder, puis vérifier que le texte n'est pas vide.
- **Contrat** : `contrat.js`. **Commandes** : `./gen memoire`. **Tests** : `node --test modules/memoire`.

## Usage
```
echo '{"site":"ad31","commune":"Valfictif","type":"mariages","debut":1843,"fin":1852,"cote":"1E3","pays":"France","region":"Occitanie","departement":"Haute-Garonne","url":"…"}' | ./gen memoire registre
echo '{"registre":1,"numero":112,"tuiles":"/chemin","colonnes":4,"lignes":3,"date_debut":"12 mai 1845"}' | ./gen memoire vue
```
**Registre** : reconnu par site et cote, jamais par son adresse (décision 039). Registre ou vue connus : seul le vide se remplit ; corriger demande l'`id`. « À trancher » : `"id":12` (c'est lui) ou `"distinct_de":[12]`. Contrôle : `./gen memoire registres`, puis `situer-registres` pour les lieux, liste relue par l'utilisateur. Acte sur la mauvaise page : `deplacer-actes`. Deux années d'une même cote = deux registres (`distinct_de`), sinon leurs vues de même numéro fusionnent.
**Un acte entre par `./gen lecture enregistrer`**, avec ce qu'il dit de chacun. `enregistrerActe` refuse d'écrire hors de cette porte (`commun/porte.js`, décision 034) ; seul un « document » de `depot/` passe.
`zones` = [gauche, haut, largeur, hauteur] en % de la vue, exigé pour un nouvel acte, avec cote et numéro de vue. Impossible : `"sans_localisation":"raison"`. Table ou index : un acte `registre_page` par page, une mention par ligne lue. Oublis : `./gen memoire sans-localisation`.
Compléter = `id` de l'acte et **seulement ce qui change** ; une personne déjà citée porte son `id` (`voir-acte`), sinon la porte refuse. « Acte déjà relevé » : même vue, type et jour, et même première personne, à la graphie près si les zones se recouvrent ; complète l'acte indiqué. Vue entièrement relevée : `"releve":"complet"`.

Acte en langue étrangère : `"langue":"néerlandais","traduction":"…","traduit_par":"L'utilisateur|Claude"`, jamais dans `texte`.

Signature : `{"acte":31,"vue":301,"zone":[30.4,71.7,3.6,3.1],"lu":"Bagot","role":"père","mention":120,"confiance":"prouve|probable|possible","raison":"…"}` dans `./gen memoire signature`. Sans `mention` pour un maire ou un témoin non relevé : ne pas en créer une, cela périme des décisions. Changer l'attribution la remet à décider.

Repères, pour éclairer une donnée dans l'image : `./gen memoire reperes`, `{"acte":348,"blocs":[{"vue":399,"zone":[g,h,l,h en %],"lignes":["début de ligne",["dernière",0,58]]}],"passages":{"clé":["texte exact"]}}`.
Un bloc = des lignes régulières ; `[début, gauche %, droite %]` pour une ligne courte ; `"zone":null` pour un texte absent de l'image ; `pente` pour une page de travers. À poser dès la transcription, sur un recadrage quadrillé, puis contrôler avec `./gen validation donnees <acte>` : `passages` seulement pour les données « AUCUN PASSAGE » ou mal placées.

## Pièges
- **Garder l'image de tout acte utilisé**, reconstitué compris : `./gen validation sans-image` liste les oublis.
- Tuiles nommées `colonne_ligne.ext`, depuis 0. Une tuile absente est une erreur, rien n'est enregistré.
- `localiser(vue)` dit où retrouver un acte sans son lien. Sans zone donnée, elle vient des repères. `retirerImage` ne décide de rien : passer par `./gen validation purger-images`.
- Page survolée : ce qui est déchiffré va dans la `note` de la vue, que `chercher` lit aussi. Jamais `complet`.
- `reserve` se transmet du registre à la vue, puis à l'acte.
- Un acte sans date sort toujours d'une recherche par période : c'est voulu.
- `prochaine-vue` (`interne/dichotomie.js`) : calcul pur sur les vues datées ; s'arrête si les dates reculent, refuse une table. Dater chaque vue ouverte, sinon elle ne borne rien.
- `nom_plat`, `nom_phon`, `lieu_plat` et l'index du texte se déduisent de `commun/noms.js` : changement de règle ou vieille archive restaurée, `./gen lecture reindexer`.
- La clé phonétique est large : elle sert à trouver, pas à prouver.
- `deja-cherche` : « DÉJÀ FAITE » couvre toute la période demandée, « recoupe » une partie, ou une recherche incomplète.
- Noter une recherche : `./gen validation noter-recherche`, qui la rattache aux personnes.
- `cache/` et `journal/` : jetables, hors sauvegarde. Toute écriture passe par `geste` (module audit), pas `transaction` ; les mots sont dans `interne/audit.js`. `garderRelecture` y garde la seconde lecture d'un acte déjà transcrit.
