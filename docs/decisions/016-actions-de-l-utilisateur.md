# 016. Les actions de l'utilisateur (25/12/2026, demande de l'utilisateur)

- **Module à part** (`actions`), avec sa table : une action n'est ni une validation, ni une recherche.
- **Ajoutées par Claude**, pas déduites : un acte sans image peut être cherché par Claude, demandé à l'utilisateur ou perdu. `bilan` signale ceux que personne n'a pris.
- **Fermeture calculée** pour un dépôt : l'image rattachée fait foi, pas le clic.
- **Contrat modifié** : aucun. Le site local lit `actions` ; la version partagée l'ignore.
- **Remplace** une liste tenue à la main dans les notes de reprise.
- **Écarté** : réveiller un Claude au clic, comme pour les commentaires. Rattacher une image demande d'écrire dans la base et de voir le dépôt.
