# reperage (fiche 23)

Rôle : tirer parti des actes déjà lus. Où quelqu'un de l'arbre est-il cité sans qu'on l'ait vu ? Par quel autre acte passer quand une source manque ? **Propose, ne rattache jamais.** Calculé à chaque lecture, sans token.

- **Entrée** : `memoire` (actes, mentions), `validation` (fiches, liens, recherches), `arbreacte` (liens écrits dans l'acte), `lecture` (données dites absentes ou illisibles). **Sortie** : deux tables, `rapprochements_ecartes` (« ce n'est pas elle ») et `oublis_ecartes` (« pas un oubli »).
- **Contrat** : `preparer(arbre)` → `pret`, à garder pour plusieurs fiches ; `rapprochements(arbre, id, pret?)` → `{propositions, ecartes, memeNom}` ; `reste(arbre, id, pret?)` ; `ecarter`, `retablir` ; `oublis(arbre, {acte?}, pret?)`, `compterOublis`, `ecarterOubli`, `retablirOubli`.
- **Commandes** : `./gen reperage bilan` (début de séance), `voir <personne> [--tout]`, `mesurer`, `balayer [--tout]`. **Tests** : `node --test modules/reperage`.

## Fichiers (`interne/`)
noms et prénoms : `commun/ressemblance.js` (décision 037) ; `calcul.js` ce qui rapproche ou s'oppose ; `reste.js` table `AUTRES`, les actes qui remplacent une source perdue ; `balayage.js` noms écrits dans le texte et absents de la liste.

## Règles
- **Forte** : un parent, un enfant ou un conjoint concorde, ou âge et foyer dans un recensement ; et tous les prénoms de l'un sont chez l'autre. **Moyenne** : date, âge ou foyer seul, ou plusieurs personnes possibles. **Faible** : même nom ; compté, jamais proposé.
- Écarte : autre père ou autre mère, âge à plus de 4 ans, sexe, date hors de sa vie, affectation déjà refusée par l'utilisateur, personne déjà citée dans l'acte.
- Un lien déduit par `arbreacte` ne compte pas : seulement ceux que l'acte écrit.

## Pièges
- Rattacher est le geste de l'utilisateur : « C'est lui » appelle `report.affecter` par la correction d'un acte.
- Acte pas transcrit en entier : à part, à transcrire avant de le proposer.
- `mesurer` cache les faits et liens que l'acte est seul à donner : sans cela, il se retrouve lui-même. À relancer après tout changement de règle : les fausses propositions fortes ne doivent pas augmenter.
- Un père et son fils du même nom restent confondus si leurs proches portent les mêmes noms.
- `reste` ne lit que les recherches avec une cible (`pour`) ; ni décès pour qui peut vivre, ni état civil avant 1792.
- `balayage` : fait seul, à chaque lecture, sur les actes de la famille ; signalé sur la page de l'acte, dans « Actes » et dans `bilan`. Signatures, titres et mots qui ne sont pas un prénom connu se taisent ; l'officier (« devant nous… ») aussi.
- Prénoms : jamais la distance seule, « Jacoba » et « Jacobus » sont à 0,91. Ordre : `EN_PLUS`, sexe, terminaison latine, même langue = deux prénoms, lien ou deux voisins communs, puis distance. Un prénom manquant s'ajoute à `EN_PLUS`, avec un essai.
- Cite des vivants : version locale du site seulement.
