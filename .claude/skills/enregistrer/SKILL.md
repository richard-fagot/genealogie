---
name: enregistrer
description: Faire un commit ou envoyer le code sur GitHub sans rien laisser passer de familial. À suivre pour tout commit et tout envoi, même demandés en passant.
---

L'utilisateur ne doit pas s'en soucier : tu contrôles, tu corriges, tu ne lui parles que de ce que lui seul peut trancher.

**Fil du projet, dans le nuage** : lance `npm ci` une fois avant le premier commit, il active les contrôles. Aucun arbre ici : les noms de famille ne sont pas comparés. Relis donc deux fois les noms, communes, cotes et dates, et écris dans la pull request : « À lancer sur ta machine avant de fusionner : `git fetch && git checkout <branche> && ./gen publication verifier-depot` ».

## Commit
1. `git status --short` puis `git diff`. N'ajoute que les fichiers de la tâche, un par un, jamais `git add -f`. Un fichier inattendu : regarde-le avant.
2. Relis ce que tu ajoutes. Les contrôles voient les noms de famille, les adresses mail, les chemins privés et les fichiers personnels. **Ils ne voient pas** un prénom seul, une commune, une cote, un numéro d'acte ou une anecdote venus d'un arbre : remplace-les par des exemples inventés.
3. Une fonctionnalité a changé : sa fiche, sa ligne dans `docs/cartographie.md`, le `CLAUDE.md` du module, `docs/architecture.md` sont-ils à jour ?
4. Message en français : ce que l'application fait de nouveau, jamais une personne, un acte ou une recherche.
5. `git commit`. Git lance les contrôles et les tests des modules touchés.

## Envoi
Seulement si l'utilisateur le demande. `git push` : Git contrôle tout le dépôt, chaque commit pas encore envoyé, et lance tous les tests (une minute environ). Jamais d'envoi forcé sans son accord.

## Refus
| Signalé | Correction |
|---|---|
| nom de famille, nom dans le chemin | Un nom inventé à la place. Mot courant ou homonyme sans rapport : reformule ; sinon demande à l'utilisateur s'il veut l'ajouter à `verification_ignorer` (`arbres/.reglages.json`). Ne l'ajoute jamais de toi-même |
| adresse mail | Retire-la, ou `nom@exemple.fr` |
| adresse de l'auteur | Demande à l'utilisateur son adresse « noreply » (GitHub, Settings > Emails), puis `git config user.email` dans ce projet seulement |
| chemin privé | Chemin relatif au projet |
| fichier personnel | `git restore --staged <fichier>` ; vérifie que `.gitignore` le couvre |
| « commit abc1234 » | Le problème est dans un commit pas encore envoyé : corrige ce commit, pas seulement le fichier. Déjà envoyé : arrête-toi et préviens l'utilisateur, il est public |
| des tests échouent | Corrige la cause. Jamais de test retiré ou affaibli pour passer |

Jamais `--no-verify`, ni crochet désactivé. Si un contrôle se trompe, corrige-le dans `modules/publication`, avec un test.

## Compte rendu
Une ligne : ce qui est enregistré, envoyé ou non. Un refus que tu as corrigé seul ne se raconte pas, sauf s'il touche quelque chose de déjà public.
