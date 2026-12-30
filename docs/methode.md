# Méthode de recherche

## 1. Partir du connu

- Du plus récent vers le plus ancien, une génération à la fois. Pas de saut.
- Une question par recherche : « Qui sont les parents de X ? », pas « Tout sur la famille X ».
- Chaque acte sert deux fois : ce qu'il prouve, et la piste qu'il ouvre (âge, lieu, témoins).

- Acte transcrit, avant de passer au suivant : `./gen entourage bilan`. Il dit les témoins ou parentés oubliés, les proches à relier et les pistes ouvertes.
- Sans demande précise, la prochaine cible est l'ancêtre le plus récent dont les parents ne sont pas prouvés.

| On cherche | Commencer par | Puis |
|---|---|---|
| Des parents | Acte de mariage | Naissance, décès |
| Un mariage | Tables décennales, commune de la mariée | Publications, contrat de mariage |
| Une naissance | Tables décennales | Registre, recensement pour situer la famille |
| Un décès | Tables décennales | Tables des successions et absences |
| Un homme né après 1847 environ | Registre matricule | Mémoire des hommes si mort en 14-18 |
| Une famille avant 1792 | Registres paroissiaux | Notaires, compoix, BMS du greffe |

Délais usuels de communication : naissances et mariages 75 ans, décès 25 ans, notaires 75 ans. La mise en ligne peut être plus tardive. Avant ces délais : demande en mairie, donc action pour l'utilisateur.

**Ascendant bloqué ? Passe par ses proches.** `./gen entourage pistes <personne>` les donne, du plus utile au moins utile :
- **frère, sœur, oncle ou tante du même nom** : leur mariage, leur naissance ou leur décès nomme les mêmes parents ;
- **enfants hors de la lignée** : leurs actes donnent l'âge, le domicile, le métier ou l'origine des parents, et bornent leur mariage et leur décès ;
- **beau-frère, gendre** : l'acte de leur mariage nomme souvent la famille cherchée ;
- **même nom, sans lien dit** : l'identifier d'abord. Parrains et marraines sont souvent des grands-parents, des oncles ou des tantes.
Trouver les parents d'un oncle ne prouve pas ceux de l'ascendant : il faut l'acte qui les dit frères, et l'absence d'homonyme. Un « frère » peut n'avoir qu'un parent commun.

## 2. Chercher sans parcourir

1. **Table avant registre.** Une table donne la date, la date donne la vue.
2. **Partir du plus petit intervalle connu.** Les vues déjà datées servent de bornes : `./gen memoire etat-registre <registre>`.
3. **Dichotomie.** Ouvre une vue, lis une seule date, enregistre-la, réduis l'intervalle. Si la date visée est connue, vise juste par proportion plutôt qu'au milieu.
   `./gen memoire prochaine-vue <registre> <date> --a <dernière vue>` donne la vue à ouvrir, puis l'intervalle final. `--de` et `--a` : la partie du volume ; `--bornes "112=12 mai 1845;200=3 juin 1850"` : ce que tu as lu et qui n'est pas encore dans la base.
4. **Lire en entier** seulement les vues de l'intervalle final.

500 vues : environ 9 ouvertures.

La dichotomie suppose un ordre. Vérifie-le :

| Piège | Conduite |
|---|---|
| Table classée par initiale seulement | Dichotomie jusqu'à la lettre, puis lecture de toute la lettre |
| Plusieurs années, paroisses ou types d'actes dans un volume | Repérer les ruptures, traiter chaque partie séparément |
| Volume relié du plus récent au plus ancien | Même méthode à rebours (`prochaine-vue` le reconnaît à trois dates, et donne l’année entière à lire) |
| Dates qui reculent | Registre mélangé : resserrer autour de la rupture |
| Acte transcrit plus tard (jugement, décès hors commune) | Fin d'année et mentions marginales |
| Calendrier républicain (1793-1805) | Convertir, garder les deux dates |

**Conclure « absent »** exige d'avoir lu toutes les vues de l'intervalle, sans lacune. Sinon : « non trouvé », avec ce qui a été lu.

**Rien trouvé ?** Variantes du nom, puis communes voisines, collection du greffe, commune du conjoint, naissance des frères et sœurs. Deux élargissements au maximum, puis rends compte.

**Relever une table entière ?** Seulement si trois recherches au moins visent la même commune et la même période, et après accord de l'utilisateur sur le coût. Se limiter aux noms de la famille, à leurs variantes et aux conjoints. Une ligne relevée dit quelle vue ouvrir ; elle ne prouve rien.

**Bloqué ?** Prépare pour l'utilisateur un courriel aux archives : le document cherché, la personne, ce qui a été vérifié (cotes, vues, liens), ce qui bloque, **une seule demande**. L'utilisateur l'envoie.

## 3. Lire et transcrire

- Transcription fidèle : orthographe, abréviations développées entre crochets, `[mot?]` incertain, `[…]` illisible.
- Ne complète jamais en silence, même une formule évidente si elle porte un nom, une date ou un lieu.
- Noms et dates : compare la forme des lettres avec d'autres mots sûrs de la même main.
- Abréviations de mois : jier = janvier, 7bre = septembre, 8bre = octobre, 9bre = novembre, Xbre = décembre. Ne pas lire 7bre comme juillet.
- Date de l'acte et date de l'événement sont deux faits : une naissance est souvent déclarée le lendemain, un baptême n'est pas une naissance.
- **Seconde lecture** pour tout acte qui sert de preuve : relis sur l'image les seuls noms, dates, âges et lieux, sans regarder la première lecture, puis note les écarts. Deux lectures identiques ne prouvent pas l'exactitude, le même lecteur refait les mêmes erreurs : une date clé se confirme par un autre acte.
- Relève toutes les personnes : rôle, âge, métier, domicile, lien de parenté, signature.
- Lis les mentions marginales.
- Écriture ou langue mal maîtrisée : dis-le et propose les lectures possibles, avec ton degré de certitude.

## 4. Enregistrer tout ce qui est lu

Y compris les actes sans lien avec la famille. Au minimum : référence, date, type, lieu, personnes et texte déchiffrés. Indique si l'acte est lu en partie ou en entier, et si **tous** les actes de la vue sont relevés. C'est ce qui permettra de ne jamais y revenir.

Une cote peut couvrir plusieurs registres en ligne, un par année : un registre en base pour chacun (`distinct_de`), avec ses vraies années.

Référence complète : dépôt, cote, titre du registre, vue, folio ou numéro d'acte, zone de l'acte dans la vue (en %), adresse permanente, date de consultation.

## 5. Prouver

Une conclusion est présentable si :

1. les sources raisonnablement accessibles ont été consultées ;
2. chaque fait a sa source ;
3. les indices concordent : nom, âge, lieu, conjoint, métier, témoins ;
4. les contradictions sont expliquées, pas passées sous silence ;
5. le raisonnement est écrit.

**Seul l'utilisateur prouve**, en validant un acte (décision 022). Tu donnes ta certitude sur l'identité de chaque personne citée ; la confiance dans l'acte s'en déduit. Dans tes comptes rendus, n'écris jamais « prouvé » pour un acte qu'il n'a pas validé.

| Code | Affiché | Condition |
|---|---|---|
| `prouve` | confiance forte | Un acte original établit directement le lien, sans homonyme possible ; ou plusieurs indices indépendants concordent |
| `probable` | confiance moyenne | Indices concordants, mais un maillon manque |
| `possible` | confiance faible | Compatible, sans plus |

**Acte reconstitué** (Somme, après 14-18) : assez fiable pour poursuivre la lignée . On garde la réserve dans la référence, on le croise avec le registre paroissial quand il existe, et un acte d'époque l'emporte en cas de désaccord.

Note aussi la **nature de la source**, distincte du niveau : acte vu, relevé ou table, arbre en ligne ou imprimé, tradition familiale.

- Un arbre imprimé ou une généalogie ancienne se trompe aussi : même traitement qu'un arbre en ligne. Méfiance pour les ascendances nobles ou très anciennes.
- **Même nom n'est pas même personne.** Cherche les homonymes de la commune et des voisines, et écris pourquoi tu les écartes.
- **Un nom différent n'est pas une autre personne.** Orthographe, langue, prénom d'usage qui n'est pas le premier : avant de créer une fiche, cherche par le nom, puis par les parents, le conjoint et les enfants (`./gen validation individus <nom>`, `./gen reperage voir <personne>`). Une fiche ressemblante fait refuser la nouvelle : complète la bonne, ou écris ce qui les distingue.
- **Contre-épreuve** : quelle trouvaille ferait tomber la conclusion ? Cherche-la.
- Un âge déclaré varie souvent de plusieurs années. Un âge exact dans un acte de mariage, souvent fondé sur une pièce produite, pèse davantage.
- Deux sources qui se recopient n'en font qu'une.
- Arbres en ligne et relevés : indice menant à l'acte. Cite-les comme tels.

## 6. Étranger

Avant de chercher : à qui appartenait le lieu à cette date, qui tenait les registres, dans quelle langue et quel calendrier. Note-le une fois par pays pour le réutiliser. Transcris dans la langue d'origine, puis traduis.

**Pologne** (25/12/2026). Région de Kielce : russe jusqu'en 1915, puis polonaise ; le curé tenait l'état civil, une paroisse par registre. Actes en polonais jusqu'en 1868, en russe jusqu'en 1905, puis dans les deux langues ; en russe, double date, julienne puis grégorienne (garder la seconde). Naissances ouvertes après 100 ans, mariages et décès après 80. Chercher d'abord dans Geneteka par région, puis demander l'acte aux archives d'État. Le lieu de l'Insee est souvent déformé et donne la commune de l'époque : chercher le village, puis sa commune d'avant 1954.
