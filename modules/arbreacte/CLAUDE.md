# arbreacte (fiche 18)

Rôle : dessiner les liens de parenté qu'un acte dit entre les personnes qu'il nomme. **Ce que dit l'acte, pas un morceau de l'arbre généalogique** : ne lit ni fiche ni lien, n'écrit rien.

- **Entrée** : un acte de `memoire` (`type`, `texte`, `mentions` : rôle, nom, métier, `note`). **Sortie** : `{racines, personnes, liens, groupes}`, ou null.
- **Contrat** : `arbreActe(acte)` ; `scriptArbreActe()` et `styleArbreActe()`, que `site` joint à `fiche.js` et `style.css`. Dans le navigateur : `GEN.arbreActe(arbre, 'h2')` rend l'élément, sans titre si la balise manque.
- **Tests** : `node --test modules/arbreacte`. Les cinq cas de la maquette, positions comprises.

## Fichiers (`interne/`)
`lecture.js` : rôles et notes → liens. `placement.web.js` : positions, calcul pur. `dessin.web.js`, `arbreacte.css` : affichage.

## Pièges
- La parenté vient du rôle (« pere de l'epoux », « pere_epoux », « fils, temoin ») ou d'un morceau de `note` (« oncle maternel de l'épouse, signe »). Une note qui cite l'utilisateur, un témoignage ou un index ne vient pas de l'acte : ignorée.
- « Beau-frère », « bel oncle », « cousin » sans parents cités : trop vague, en texte avec le mot de l'acte.
- Côté d'un oncle ou d'un cousin : écrit (« maternel »), sinon déduit du nom de famille, sinon pointillés vers les deux parents.
- Nom affiché = nom relevé dans la mention, sauf note « nommé « X » dans l'acte ». Un nom corrigé sans cette note s'affiche corrigé.
- Recensement : un nouveau « chef » ouvre un autre ménage, écrit en texte ; ses membres doivent le suivre dans la liste des personnes.
- `registre_page` et `table_…` : plusieurs familles mêlées, jamais d'arbre.
- Hauteurs mesurées dans la page : un nom long agrandit tout son rang.
- Publication : `filtre.js` vide les mentions d'un acte qui cite une personne protégée ; sans elles, pas d'arbre.
