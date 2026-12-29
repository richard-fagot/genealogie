# 22. L'avis de Claude sur les décisions

**But** : une erreur de l'utilisateur se voit tôt. Claude dit s'il est d'accord et pourquoi ; l'utilisateur garde toujours la main.

## Attendu
- **Avis contradictoire**, en deux temps. Claude répond d'abord à la question sans savoir ce qui a été décidé, ni même qu'il y a eu décision. Sa réponse est figée, puis il lit la décision et ses raisons : il confirme ou met en doute, et dit s'il a changé d'avis.
- Il part seul pour ce qui change l'arbre (personne, lien, date d'événement) et pour une donnée jugée malgré une alerte. Partout ailleurs : bouton « Demander un avis ».
- **Avis d'ensemble** : un par acte, quand il est fini, sur les autres gestes pris ensemble.
- Chaque argument cite un passage de l'acte, vérifié par le programme, ou est marqué « Déduction ». L'avis dit aussi ce qui trancherait et ce que la décision entraîne.
- **Réponses possibles** : maintenir, suivre l'avis, répondre (Claude reprend le fil), laisser en suspens.
- **Initiatives** : Claude propose un lien, un rapprochement, une recherche, une question. Accepter, écarter ou répondre.
- Affiché sur la page de l'acte et sur la fiche ; étiquette « Claude met en doute » dans « Actes » et sur la donnée.

## Règles
- Un avis ne change aucune donnée et ne bloque rien.
- Une initiative écartée ne revient qu'avec un acte nouveau.
- Un avis dont les pièces ont changé le dit.
- Tout est gardé : avis, réponses, propositions écartées.

## Limites
- Suivre un avis défait la décision, mais ne corrige pas un texte.
- « Je la connais » et « Rejeter » une personne n'appellent pas d'avis : c'est un témoignage.
- Une recherche conseillée s'inscrit dans `./gen avis bilan`, faite en séance.
- Un acte fini puis retouché : l'avis d'ensemble attend le bouton, ou la prochaine ouverture du site.

## Réussi quand
- Sur dix décisions dont trois fausses, l'utilisateur juge les avis utiles (`./gen avis evaluer`).
- Le premier passage ne contient pas la décision (testé).
- Une initiative refusée ne revient pas sans élément nouveau (testé).
