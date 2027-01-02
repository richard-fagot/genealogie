# publication (fiche 06)

Rôle : préparer un dossier chiffré à mettre en ligne. Ne met **jamais** en ligne : c'est l'action de l'utilisateur.

- **Entrée** : un « lot » de `site` (ou de `fusion`). **Sortie** : `sorties/<arbre>/publication/`.
- **Secret** : `.secrets/<arbre>/` (hors Git, hors sauvegardes) : mot de passe et manifeste.
- **Contrat** : `contrat.js`. **Tests** : `node --test modules/publication`.
- **Commandes** : `./gen publication preparer | mot-de-passe | renouveler | verifier-depot | verifier-historique`. Sans arbre sur la machine (fil du projet), les noms ne sont pas comparés : la commande le dit.
- **Avant de partager le code** : `.githooks/` lance `controler-commit`, `controler-message` et `controler-envoi` (`interne/controles.js`, motifs dans `depot.js`). Une erreur arrête Git. Exceptions, décidées par l'utilisateur seul : `verification_ignorer` dans `arbres/.reglages.json`.

## Ce qui est retiré, avant tout calcul (`interne/filtre.js`)
- Personnes sans décès connu, sauf si nées de façon certaine il y a plus de 100 ans. Case anonyme si elles relient des ancêtres.
- Actes de moins de 100 ans, sans date, liés à une personne protégée ou en accès réservé.
- Images de tout site absent de `arbres/<arbre>/publication.json` : `{"images": ["AD59"]}`. Vide par défaut. **Jamais** AD80 ni Agatha (`docs/sites.md`).
- Signatures : toutes celles d'un site non autorisé, et partout celles que l'utilisateur n'a pas acceptées.
- Textes citant le prénom et le nom d'une personne protégée, sous son nom d'usage ou de naissance. Un contrôle final arrête tout s'il en reste ; seule exception, un texte strictement égal au nom complet d'une personne publiée.

## Chiffrement
- PBKDF2-SHA-256 (600 000 tours) → AES-256-GCM pour le contenu, HMAC pour les noms de fichiers.
- Le manifeste évite de rechiffrer l'inchangé. Nouveau mot de passe = nouvelle clé = tout à renvoyer.

## Pièges
- Ne **jamais** lire `.secrets/` ni afficher le mot de passe : l'utilisateur le voit dans son propre terminal.
- `source.web.js` et `cle.js` : même normalisation, même format. Changer les deux ensemble.
- HTTPS obligatoire (WebCrypto). Safari et Firefox : essai de l'utilisateur.
- Restent visibles d'un tiers : nombre et taille des fichiers. Une copie déjà téléchargée reste lisible avec l'ancien mot de passe.
