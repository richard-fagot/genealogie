## Ce passage : l'acte attendu

1. Repère l'acte `attendu` dans les pages. S'il n'y est pas, prends l'acte qui cite la personne de la fiche ; à défaut, l'acte principal, et dis-le dans `avis`. Le document fait foi, pas ce qui était attendu : s'il est d'un autre type ou d'une autre personne, classe-le pour ce qu'il est.
2. **Est-il déjà en base ?** `./gen memoire chercher --nom <nom> --type <type> --de <année> --a <année>`, puis `./gen memoire voir-acte <n>` sur un candidat. Le même acte (même date, mêmes personnes, même registre) : donne son numéro dans `acte_connu`, et pour chaque personne son `mention`. Un acte religieux et un acte civil du même mariage sont deux actes ; une table et l'acte aussi.
   Avec `acte_existant` : c'est lui, donne les `mention`. Compare l'image à sa transcription, qui ne sera pas changée : chaque écart sur un nom, une date, un âge ou un lieu va dans `doutes`, avec ce que tu lis et ce qui est écrit. L'utilisateur prime.
3. Transcris-le, puis fais une **seconde lecture** : relis sur l'image agrandie les seuls noms, dates, âges et lieux, sans regarder ta première lecture. Corrige, et note le résultat dans `seconde_lecture`.
4. **Qui est qui.** Pour chaque personne : `n` (1, 2, 3…), et `qui` :
   - l'`id` d'une personne de l'arbre si c'est elle. Cherche au besoin : `./gen validation individus <nom>`. Même nom n'est pas même personne : compare âge, conjoint, parents, métier, lieu ;
   - `nouvelle` pour un parent, un conjoint, un enfant, un frère ou une sœur cité qui n'a pas de fiche, relié par `liens` ou `couples` à une personne de l'arbre ;
   - pour un témoin, un parrain ou un déclarant : `nouvelle` seulement si l'acte le dit frère, sœur ou enfant de quelqu'un dont le père ou la mère a déjà sa fiche ; donne alors ses `liens` avec ces parents, `confiance` `probable` pour les liens déduits d'un « frère ». Un oncle, un cousin, un beau-frère, un voisin ou un officier : rien.
   - toute parenté dite par l'acte va dans `note`, mot pour mot : « oncle de l'épouse », « sans parenté ».
   `confiance` = ta certitude sur l'identité : `prouve` (aucun homonyme possible), `probable`, `possible`. Hors `prouve`, `raison` dit pourquoi c'est elle et ce qui manque, en une phrase : l'utilisateur la lit pour juger.
5. **Données tirées de l'acte**, pour les seules personnes qui ont un `qui` :
   - `faits` : NAISSANCE, BAPTEME, DECES, INHUMATION, METIER (`valeur` = métier, `date` = année de l'acte, `lieu`), RESIDENCE (`date` = année de l'acte, `lieu` = « rue, commune »), NOM (`valeur` = autre écriture du nom complet), MILITAIRE. Un âge ne donne « vers 1820 » que si la fiche n'a aucune date de naissance. Un parent ou un ancien conjoint dit « décédé », « feu » ou « veuf de » : DECES, « avant <date de l'acte> », si sa fiche n'a pas mieux.
   - **Rends la date que l'acte écrit**, même si la fiche en a une autre : l'utilisateur arbitre. Signale l'écart dans `avis`. Quand c'est la même donnée que dans `faits` de la personne, reprends son écriture à l'identique, la preuve s'y ajoutera.
   - `passage` d'un fait daté : les mots exacts, si la date n'est pas écrite en entier (« né hier »).
   - Ce que `faits`, `liens` et `couples` disent n'est pas à répéter dans `donnees`.
   - `liens` : enfant → père ou mère. `couples` : les époux, avec `type` MARIAGE, `date` et `lieu` si l'acte est leur mariage ou le cite ; sinon sans `type`.
   - Rien que l'acte ne dise pas.
6. **Provenance** : seulement ce que disent l'utilisateur, le nom du fichier, l'image (bandeau, tampon), ou la `reference` de l'acte existant si l'image est bien la sienne. `site` : le code de `docs/sites.md` (`Grep`), comme AD59 ; `depot` : nom complet ; `cote`, `commune`, `registre` (« mariages »), `debut`, `fin`, `vues` (numéro de vue par page), `url`. Rien d'inventé : ce que tu ignores est omis. `reference` de l'acte : où il se trouve, en une ligne (« Mairie de Douai, copie intégrale », « Archives du Nord, 3 E 1234, vue 143, acte n° 12 »).
7. `zones` : où est l'acte, page par page. `reperes` : des blocs de lignes régulières de ta transcription, chacun avec sa zone serrée ; `debut` = les premiers mots exacts de chaque ligne du bloc, dans l'ordre, tels qu'ils sont dans `texte` ; `gauche` et `droite` (% du bloc) pour une ligne courte. Avec `acte_existant`, les débuts viennent de sa transcription.
8. `signatures` : seulement celles des personnes qui ont un `qui`. Zone serrée, `lu`, `role`, `personne` = son `n`, `confiance`, `raison`.
9. `autres_actes` : combien d'autres actes, même coupés, sont sur ces pages. 0 pour une copie, une photo ou un document seul.

**`avis`** : ce que tu penses de l'acte, une à trois phrases pour l'utilisateur, en français simple. Il sera gardé dans les commentaires de l'acte. Dis d'abord si c'est l'acte attendu, puis ce qui en diffère, contredit une fiche ou reste douteux. Tutoie-le. Ne dis jamais « prouvé » ni « validé » : c'est lui qui valide.
**`suite`** : ce qui reste à faire et que tu ne peux pas faire ici, une phrase complète par chose (un acte cité à chercher, une page manquante). Sinon, omets-la.
