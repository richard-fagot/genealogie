# avis (fiche 22)

Rôle : Claude dit ce qu'il pense d'une décision de l'utilisateur, sans jamais la changer. Avis contradictoire (à l'aveugle, puis face à la décision), avis d'ensemble d'un acte, initiatives.

- **Entrées** : gestes du site (`autour`), bouton « Demander un avis ». **Sorties** : tables `avis`, `avis_suites`, `initiatives`, `initiatives_suites`, où rien ne se supprime.
- **Contrat** : `autour(arbre, vise, faire)`, `lister(arbre, {acte|individu})`, `compterDoutes`, `surveiller`, `GESTES`.
- **Commandes** : `./gen avis bilan` (début de séance), `voir <acte|personne>`, `proposer <json>`, `fait <avis|initiative> <n°>`, `traiter`, `evaluer` (vrai Claude, environ 50 000 tokens : à la demande de l'utilisateur seulement). **Tests** : `node --test modules/avis`.

## Fichiers
- `interne/gestes.js` quand demander un avis, et les réponses de l'utilisateur ; `dossier.js` ce que Claude reçoit ; `surveiller.js` la file, un avis à la fois ; `reponse.js` formes et contrôle des passages cités ; `initiatives.js` ; `lister.js` affichage ; `evaluer.js` et `evaluation.json`, dix décisions inventées dont trois fausses.
- `consignes/` : `aveugle.md`, `confrontation.md`, `ensemble.md`. Consigne ou modèle changé : proposer `evaluer` à l'utilisateur.

## Quand
- Seul : une personne, un lien, une date d'événement jugés, corrigés ou arbitrés ; une donnée jugée malgré une alerte ; « ne concerne pas la famille ». Le reste va dans un seul avis d'ensemble par acte.
- Départ : quand l'acte est fini, au bouton « Les demander maintenant », ou à la prochaine ouverture du site (`rattraper`). « Demander un avis » part aussitôt.
- Même décision et mêmes pièces : pas de second avis.

## Pièges
- **À l'aveugle** : ni décision, ni commentaire, ni avis, ni statut dans le dossier. Les candidats sont par ordre alphabétique, sans ce que l'acte en question a apporté à leur fiche. Un champ nouveau s'ajoute à la liste permise (règle D2) ; D1 cherche les phrases de l'utilisateur et de Claude.
- Claude tourne dans un dossier temporaire (`ferme`, `commun/claude.js`), sans projet, mémoire ni consignes. Claude Code y ajoute seul l'adresse mail du compte.
- La conclusion à l'aveugle s'écrit avant la confrontation, et une seule fois : la base le refuse autrement.
- `autour` met le geste et la demande dans la même ligne d'audit. Une panne d'avis ne retient jamais le geste.
- « Suivre l'avis » défait la décision (donnée à juger, ou choix annulé) ; il ne corrige aucun texte.
- Un passage cité introuvable s'affiche comme une déduction.
- `seule_source` : une personne connue par ce seul acte n'est pas un doute.
- Initiative refusée : elle ne revient qu'avec un acte nouveau et ce qu'il change. Acceptée : aucune donnée ne bouge, `bilan` la donne à faire.
- Tests : toujours un faux `executer`. Avis et initiatives citent des vivants : version locale du site seulement.
