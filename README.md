# Généalogie

Retrouver ses ancêtres avec Claude, garder la preuve de chaque fait, et parcourir le résultat dans un site local.

- **Chercher** : Claude Code consulte les registres en ligne dans ton navigateur, page par page, et transcrit les actes.
- **Prouver** : chaque donnée renvoie à un acte. Toi seul valides, acte par acte ; Claude propose, avec ses doutes.
- **Voir** : éventail, fiches, frise, carte, statistiques, arbre de chaque acte. Export GEDCOM, version à partager chiffrée.

Tout est en français. Le catalogue de sites couvre surtout la France, la Belgique et la Pologne ; on peut y ajouter les siens.

## Ce qu'il faut

- Docker et VS Code avec l'extension **Dev Containers** ; ou, sans conteneur, Node 26 ou plus et `poppler-utils`.
- [Claude Code](https://code.claude.com/docs), installé et connecté **avec ton propre compte**. L'application n'a pas de compte à elle : elle ne lit, ne demande et ne garde aucun identifiant.
- Pour la recherche en ligne : l'extension **Claude in Chrome**, réservée aux abonnements payants (une clé API ne suffit pas).

Sans Claude, le site marche quand même : consulter, valider, corriger, exporter.

## Essayer en deux minutes

```
npm ci
./gen demarrage exemple
./gen --arbre exemple site ouvrir
```

Une famille inventée, avec deux actes à valider.

## Commencer ton arbre

```
./gen demarrer
```

Puis suis le [guide](GUIDE.md).

## Ce qui part de ta machine, et ce qui y reste

- Ton arbre, tes images et tes réglages restent dans `arbres/`, `depot/` et `sauvegardes/`, **hors de Git**. Ils ne sont pas chiffrés : copie `sauvegardes/` ailleurs, en lieu sûr.
- Ce que Claude lit (actes, images, fiches) est envoyé à Anthropic par ton Claude Code, selon les conditions de ton compte.
- Le site n'écoute que sur ta machine. Le fond de carte vient d'un service en ligne.
- Pendant que le site est ouvert, un commentaire transmis ou un document déposé lance la commande `claude` en arrière-plan, sur **ton** quota. Pour l'éviter : `./gen site ouvrir --sans-relecture`.
- `npm ci` et Claude Code activent les contrôles de `.githooks/` : un commit ou un envoi qui contient un nom de tes arbres, une adresse mail ou un fichier personnel est refusé.
- Au début et à la fin de chaque réponse, Claude Code lance `./gen consommation relever`, qui lit ses propres journaux sur ta machine pour compter les tokens. Rien n'est envoyé. Pour t'en passer, retire ces lignes de `.claude/settings.json`.

## Sites d'archives

Aucun n'est ouvert au départ. Tu lis les conditions d'un site, puis tu l'ouvres toi-même : `./gen collecte autoriser <site>`. Tu portes la responsabilité de ton usage. Claude s'arrête devant un CAPTCHA ou un refus, attend 5 secondes entre deux pages et ne dépasse pas 100 pages par jour et par site.

## Limites

- Claude se trompe en lisant des écritures anciennes, surtout sur les noms et les dates : regarde l'image avant de valider.
- La recherche en ligne depuis un conteneur ou WSL n'est pas garantie : voir le guide.
- Projet personnel, partagé tel quel, sans garantie. Il n'est pas lié à Anthropic.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE) : usage, modification et partage libres, **sauf dans un but commercial**. Le code est public, mais ce n'est pas une licence « open source » au sens de l'OSI. Leaflet, Libre Franklin et Source Serif 4 gardent leurs propres licences, jointes à leurs fichiers.
