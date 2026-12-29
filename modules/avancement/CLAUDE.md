# avancement (fiche 14)

Rôle : dire où en est chaque personne : quels actes sont validés, à valider, introuvables ou à chercher. Calculé à chaque lecture ; seules les affirmations de l'utilisateur et les propositions de Claude sont enregistrées.

- **Entrée** : `validation` (personnes, liens, actes à valider, recherches et leur cible) et `memoire` (actes).
- **Sortie** : `avancement(arbre)` : par personne, `classiques`, `approfondis`, `etat`, actes à valider et douteux ; `propositions` qui attendent l'utilisateur.
- **Contrat** : `avancement`, `declarer(a, o, auteur)`, `confirmer`, `retirer`, `MOTS`.
- **Commandes** : `./gen avancement bilan | voir <personne> | declarer <json>`. **Aucune ne confirme** : seul un clic de l'utilisateur le fait.
- **Tests** : `node --test modules/avancement`.

## Règles
- Vert : un acte validé pour cette personne (`valide` ou `pour`, calculés par `validation` seule). Orange : un acte, aucun validé, douteux compris. Vert barré (`barre`) : introuvable ou sans objet, motif écrit. Vide : le reste, avec son état en mots (`MOTS`).
- Classiques : un carré par événement. Approfondis : un carré par document, du plus ancien au plus récent ; un type sans document garde un carré vide.
- Un acte trouvé l'emporte sur tout. « Cherché sans succès » ne devient jamais « introuvable » seul.
- Terminé : tous les carrés classiques verts ou barrés, carrés ajoutés compris. Les approfondis ne comptent pas.
- Barré calculé : état civil avant le 20/09/1792 (France) ou 1796 (Belgique) ; militaire d'une femme ou d'un homme de plus de 20 ans en 1798 ; décès d'une personne peut-être en vie. Pays inconnu : rien n'est affirmé.
- Avant l'état civil, un acte « naissance » ou « mariage » est religieux. En Pologne avant 1946, l'acte du curé remplit les deux lignes.
- Table, tombe : indices, cités dans le détail. Photo, journal, page de registre : pas de carré.

## Déclarer
`{"individu","element","etat","motif","avec":"conjoint si deux mariages","echeance"}`. États : `introuvable` et `sans_objet` (attendent l'utilisateur), `attente` (réponse d'une mairie, archives fermées), `attendu` (ajoute un carré : `libelle` et `lieu` exigés ; il prend les actes et recherches de ce lieu).
- `introuvable` : l'archive n'existe plus. Pas en ligne, fermée ou demandée : `attente`.
- Dire l'état d'un carré ajouté : même `element` et même `libelle`.
- `a_chercher`, par l'utilisateur seul, sans motif : lève tout barré, calcul compris (table `elements_remis`, champ `leve` du carré).
- Une proposition refusée ne se refait pas avec le même motif. Ce que l'utilisateur a tranché, lui seul le change.

## Pièges
- `calcul.js` est pur : tout lui est passé par `contrat.js`.
- Mariage sans date : supposé antérieur aux dix ans du premier enfant connu ; le motif dit « sans doute ».
- Fratries exclues. Cite des vivants : jamais dans les paquets ni dans la version partagée.
- Toute écriture passe par `geste` (module audit) ; les mots sont dans `interne/audit.js`.
