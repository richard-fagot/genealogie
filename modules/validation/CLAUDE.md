# validation (fiche 02)

Rôle : individus, faits et liens avec leur statut ; actes à valider, qui font entrer les personnes qu'ils citent (décision 019) ; fiches Markdown ; décisions de l'utilisateur. **Claude ne valide ni ne vérifie jamais.**

- **Entrées** : dossier JSON ; décisions prises dans le site local (`decider`). **Sorties** : `arbres/<nom>/fiches/individus/`, `fiches/actes/`, `archives/`.
- **Contrat** : `contrat.js`. **Commandes** : `./gen validation`. **Tests** : `node --test modules/validation`.
## Dossier (`./gen validation proposer dossier.json`)
```
{"id": "si connu", "distincte_de": ["id"], "nom", "prenoms", "sexe": "M|F",
 "avis", "preuves", "doutes", "contradictions", "homonymes", "leve",
 "faits":   [{"type":"NAISSANCE","date","lieu","valeur","confiance","sources":[12,"texte libre"]}],
 "parents": [{"id","role":"pere|mere","nature":"biologique|reconnaissance|adoption","confiance","sources"}],
 "enfants": [même forme], "unions": [{"conjoint":"id","confiance","sources","faits":[{"type":"MARIAGE","date"}]}],
 "mentions":[{"id":34,"confiance"}]}
```
- **Sans `id`, une fiche qui ressemble à une autre est refusée** (décision 038, `ressemblants.js`), avec dates, parents et conjoints des fiches proches. C'est elle : son `id`, et le dossier **complet**. Quelqu'un d'autre : `distincte_de`, et la différence dans `preuves`. Refus : même nom et prénoms inclus ; même nom, un prénom et un proche communs ; ou parent déjà en place chez l'enfant. `completer` ne contrôle pas : qui crée par lui appelle `ressemblants` avant (`televersement`).
- `mentions` : le nom tel que l'acte l'écrit, jamais complété d'après la fiche. Source : un nombre = un acte ; un texte = un indice. Confiance : `prouve` (acte exigé), `probable`, `possible` : ta certitude, jamais affichée comme « prouvé » (décision 022).
- **Confiance d'une mention = certitude sur l'identité.** `probable` ou `possible` : l'acte reste candidat, le doute affiché vient de `note`, sinon de `homonymes` ou `doutes`.
- Un acte pas transcrit en entier, ou pas traduit, reste candidat. Impossible : `"sans_transcription": "raison"` sur l'acte. Sans `avis` : **candidat** (statut `en_cours`), hachuré. Aucune limite de générations. « À revoir » a le même statut : seule la dernière décision le distingue (`aRevoir`, `statutClair`).
- `NOM_NAISSANCE` (« valeur » = nom de famille seul) : enfant né sous le nom de sa mère, puis reconnu, légitimé ou nommé comme son père ; `nom` reçoit alors celui du père. Affiché « Pierre Bagot (né Nodel) », trouvé par les deux. Toute autre variante reste un `NOM`.
- Types : NAISSANCE BAPTEME DECES INHUMATION METIER RESIDENCE NOM MILITAIRE MARIAGE DIVORCE CONTRAT… Un autre type devient un événement libre.

## Recherches (`./gen validation noter-recherche`)
Seule entrée pour noter une recherche ; `memoire` la garde, ce module la rattache. `{"individus":["c0c08b5a"],"nom","prenoms","type","lieu","de","a","ou","issue","resultat","registres":[33],"par":"Claude|l'utilisateur","pour":[{"individu":"c0c08b5a","element":"deces"}]}`, `id` pour remplacer.
- Issue : `trouve` ; `absent` (lu, rien) ; `lacune` (source perdue ou pas en ligne) ; `incomplet` (lu en partie, ne compte pas comme déjà fait).
- `pour` : l'acte cherché et pour qui (`ELEMENTS` dans `recherches.js`). Sans lui, déduit si une seule personne liée porte le nom et un prénom cherchés. Aucun acte visé : `"sans_element":"raison"`. Après coup : `cibler-recherche`.
- Personne sans fiche : `"sans_personne":"raison"`. `recherches` seul liste les oublis (personne, cible, registre) ; `a-valider` les rappelle.

## Vérification des actes
- `verifier` enregistre les jugements, puis `portee.js` en tire les statuts : personnes nommées, éléments prouvés, lien sans acte vers le descendant. Seul bouge ce qui dépend des données jugées dans l'appel. `traces.js` garde l'état d'avant (`validations_actes`).
- **Transcrire, affecter, relier se jugent à part** (décision 028, `affectations.js`). Affectation refusée (clé `mention/<id>/personne`) : l'acte ne compte plus pour cette personne. `a-identifier` : retrouver la bonne ; `justifier-affectation` : raison d'une affectation pas sûre. `etatsActes` : vert pour l'acte (`valide`), `pour` qui son bloc est fini, `aCompleter` : texte et personnes validés, il reste des données. **Valeur finale** (décisions 029 et 031, `arbitrages.js`) : `retenu` sur le fait ; table `justifications`, où l'on ne fait qu'ajouter ; `a-justifier`, `justifier` (toute donnée de la fiche, toujours signé Claude), `doutes [personne]` : doutes, choix et dates écartées, à lire avant une recherche. Arbitrer n'est pas douter (décision 033).
- `sources[].verif` = vérifié sur cet acte ; `verifDe(sources)` résume, `etatDonnee` donne le statut affiché. `confianceActe` : jauge d'un acte, règles fixes. Décision = acte + clé stable + valeur : réécrire un dossier à l'identique ne change rien, changer la valeur la remet à vérifier.
- `decider(…, 'valide')` = témoignage, phrase obligatoire. `lignee(a)` : racine, ascendants directs, fratrie. `parente-citee` : qui n'a pas encore de fiche ; `appliquer-actes` : rattrapage.
- `./gen validation commentaires` : à traiter ; `repondre <id> --texte "…"` ; `donnees <acte>` : clés et passages. `donnerAvis` ouvre un fil au nom de Claude : rien à y valider.
## Pièges
- Renvoyer un dossier remplace les éléments encore proposés : donner le dossier **complet**, pas l'ajout seul. `completer`, lui, ajoute sans rien retirer ni doubler, et crée un candidat sans `id` ; la fiche Markdown s'écrit après, avec `ecrireFicheIndividu`. `deplacerSource` : un acte passe à la date qu'il écrit ; `corrigerFait` : l'utilisateur change ce que l'acte dit ; `affecter` : il choisit une autre personne, sans rouvrir l'ancienne fiche. `acte/texte` et `acte/traduction` se jugent à part. `declarer` avec `vider` garde les actes reliés aux données déclarées.
- `doutes` et `homonymes` affichent « À regarder » : n'y mettre que de vrais doutes, le reste va dans `preuves`.
- Parent de la racine d'un autre arbre : refusé à l'écriture (`racinesAilleurs`, décision 017). `sujets(lot)` : à qui est chaque acte, un mariage aux deux époux ; `genre(type)`, `vies(lot)` : calcul pur, servent à `site` et `avancement`.
- `porteur` = l'individu dont la fiche présente l'élément. Valider X ne valide que ce que X porte. Version = empreinte de ce que la fiche porte et des actes cités. Corriger un acte périme la décision. Rejet après contradiction : l'individu sort de l'arbre. Rejet d'un complément : lui seul est écarté. `a_revoir` : `./gen validation a-revoir` rend les remarques ; c'est à Claude d'écrire la demande dans `arbres/<arbre>/recherche/demandes/`.
- `decider` exige la version affichée ; `annulerDecision` rend l'état d'avant, sauf si un nouveau dossier a été proposé depuis. Signatures et images sont hors de la version : elles ne périment rien. `carnetDe` et `informations` peuvent citer des vivants : jamais dans la version publiée. `images` : pages à compléter, pages sans personne de l'arbre. `purger-images` efface ces dernières, transcrites et localisées, **après accord de l'utilisateur sur la liste** ; `--confirmer` sauvegarde puis efface. Écrire par `geste`, dire les mots dans `interne/audit.js` (module audit).
