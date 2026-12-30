# televersement (fiche 15)

Rôle : l'utilisateur dépose un document sur une fiche ; un Claude séparé le lit, le programme enregistre l'acte, ses personnes et ses données, **à valider**. Ne valide jamais rien.

- **Entrée** : fichiers JPEG, PNG, WebP, TIFF ou PDF, la personne, l'acte attendu, la provenance si l'utilisateur la donne.
- **Sortie** : registre, vue, acte, repères, signatures (`memoire`) ; rattachements, candidats, faits, recherche notée (`validation`) ; une ligne dans `televersements`.
- **Contrat** : `recevoir`, `deposer`, `lister`, `noterVu`, `retirer`, `imageDe`, `individuDe`, `TAILLE`, `surveiller(arbre, {executer, fini})` → `reveiller()`, `relancer(n)`, `etat(n)`, `attendre()`, `fermer()`.
- **Commandes** : `./gen televersement bilan | traiter | fait <n°> | partager <acte> | zoom <dépôt> <page> <g,h,l,h>`.
- **Tests** : `node --test modules/televersement` (faux Claude, aucun token).

## Fichiers (`interne/`)
`fichiers.js` réception et conversion ; `depots.js` table ; `dossier.js` ce que Claude reçoit ; `forme.js` ce qu'il rend, ses droits ; `appliquer.js` écriture ; `lecture.js` réponses de Claude mises pour la porte, et leurs manques ; `roles.js` rôles ; `surveiller.js` file, et deux renvois au plus (passage `manques`) ; `partage.js` mariage chez les deux époux et dans l'autre arbre. Consignes : `consigne.md` commune, `consigne-donnees.md`, `consigne-manques.md`, `consigne-acte.md`, `consigne-reste.md`.

## Deux passages
1. **L'acte** : acte et personnes en une transaction. Repères, signatures, recherche et fiches ensuite : un échec va dans `suite`, sans défaire l'acte.
2. **Le reste** de la page, si `autres_actes` : transcrit sans rattacher personne. Un acte attendu passe toujours avant.

## Pièges
- Ce qui manque après deux renvois n'empêche pas l'acte d'entrer : c'est dit dans `suite`.
- Deux arbres : seul l'acte de mariage passe, par identifiant et jamais par nom. Parents de la racine d'un autre arbre : dits dans `suite`, pas écrits.
- Lecture seule, comme `relecture` : `commun/claude.js`. Ne pas donner à Claude de commande d'écriture.
- L'avis de Claude va dans les commentaires de l'acte (`donnerAvis`), jamais sur la fiche de la personne.
- Une transcription existante n'est jamais changée : l'écart devient un doute. Un acte où des personnes sont déjà rattachées ne reçoit que l'image, la zone et ce qui était vide.
- Personne citée sans fiche : créée seulement si un lien ou un couple la relie à l'arbre. Second père ou seconde mère : jamais écrit, dit dans `suite`.
- Acte connu, numéro de personne oublié par Claude : `reconnaitre` le retrouve ; deux possibilités : personne n'est ajouté, c'est dit dans `suite`. Personne « nouvelle » qui ressemble à une fiche (`ressemblants`) : citée dans l'acte, sans fiche, et dit dans `suite` (décision 038).
- Rôles ramenés aux codes (`pere_epoux`) dans `appliquer.js` : `sujets` et `parente-citee` en dépendent.
- Photo de téléphone : redressée à la réception, sinon les zones tombent à côté.
- La file est la table : site fermé, rien n'est perdu. Un échec attend « Réessayer » : il n'est jamais relancé seul, même à la réouverture.
- Fichiers : `cache/televersements/` avant le dépôt, `televersements/<n>/` ensuite ; après lecture, seuls les originaux convertis y restent.
- PDF : `pdfinfo`, `pdfimages`, `pdftoppm` (paquet `poppler-utils`).
- Le dépôt est signé « Utilisateur », sa lecture « Claude, lecture d'un dépôt » (module audit). Un acte déjà transcrit garde sa transcription, la seconde lecture va dans l'audit.
