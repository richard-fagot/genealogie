# Guide

## 1. Installer (une fois)

1. Installe Docker Desktop (ou OrbStack), VS Code et l'extension VS Code **Dev Containers**.
2. Clone le projet dans ton dossier personnel, par exemple `~/Projets/genealogie`. Évite iCloud et les dossiers synchronisés.

Sans conteneur : Node 26 ou plus, `poppler-utils`, puis `npm ci`.

## 2. Ouvrir le conteneur dans VS Code

1. Lance Docker, puis ouvre le dossier dans VS Code.
2. `Cmd+Maj+P`, puis **Dev Containers: Reopen in Container**. Le premier lancement prend quelques minutes.
3. En bas à gauche, VS Code doit afficher `Dev Container: genealogie`.
4. Ouvre un terminal dans VS Code et lance `claude`.
5. Connecte-toi avec ton compte Claude. Une clé API suffit pour lire des actes déposés, pas pour la recherche dans Chrome. Si la page n'aboutit pas, copie l'adresse affichée dans Chrome, puis colle le code obtenu dans le terminal.

La connexion est conservée quand tu reconstruis le conteneur. Après une modification de `.devcontainer`, lance **Dev Containers: Rebuild Container**.

## 3. Préparer Chrome (une fois)

1. Dans Chrome, crée un **nouveau profil** nommé « Généalogie ». N'y connecte ni banque, ni messagerie, ni réseaux sociaux : Claude agit avec les sessions ouvertes de ce profil.
2. Dans ce profil, installe l'extension **Claude** depuis le Chrome Web Store et connecte-la **au même compte et à la même organisation** que Claude Code.
3. Épingle-la : icône puzzle, puis punaise.
4. Réglages de Chrome, **Téléchargements** : choisis le dossier `depot` du projet et désactive la demande d'emplacement.
5. Si l'extension est aussi installée dans un autre profil, ferme ce profil pendant les recherches.

Vérifie dans le conteneur :

```
claude --chrome
/chrome
```

L'état doit être actif. Demande ensuite : « Ouvre francearchives.gouv.fr et donne-moi le titre de la page. »

| Problème | À essayer |
|---|---|
| Extension non connectée | Chrome ouvert sur le bon profil ? Même compte ? Puis `/chrome`, **Reconnect extension** |
| Toujours non connectée | Redémarre Chrome et Claude Code. Vérifie qu'un pare-feu laisse passer `bridge.claudeusercontent.com` |
| Rien n'y fait | Lance `claude --chrome` hors du conteneur pour les recherches, et garde le conteneur pour développer |

La connexion depuis un conteneur n'est pas décrite dans la documentation officielle, et WSL n'est pas pris en charge : fais ce test avant d'aller plus loin. Sans Chrome, tu peux toujours déposer toi-même les images des actes.

## 4. Créer ton arbre

1. `./gen demarrer` : la personne de départ, puis un nom court pour l'arbre. Le premier devient l'arbre par défaut.
2. Complète `arbres/<arbre>/recherche/famille.md` avec ce que tu sais, même incomplet, puis lance `./gen arbre famille`. Interroge les plus âgés : les questions sont à la fin du fichier.
3. Mets dans `depot/` les photos des livrets de famille et des actes que tu possèdes.

Un second arbre, par exemple celui de ton conjoint : `./gen demarrer` de nouveau, puis `./gen --arbre <nom> …`.

## 5. Ouvrir les sites d'archives

Aucun site n'est ouvert à Claude au départ. Pour chacun : lis ses conditions, puis lance dans ton terminal `./gen collecte autoriser <site>`, par exemple `AD59`. Les sites connus sont dans `docs/sites.md`. Pour en ajouter un ou noter ton abonnement, crée `arbres/.sites/sites.md` avec le même tableau.

## 6. Lancer une recherche

1. Dans `arbres/<arbre>/recherche/demandes/`, copie `MODELE.md` en `R001-parents-de-jean.md`. Une seule question par demande.
2. Ouvre les onglets (tableau suivant).
3. Lance une session neuve : `claude --chrome`, puis `/rechercher R001`.
4. Reste disponible pour les CAPTCHA et les connexions : Claude s'arrête et te dit quoi faire, où et comment.
5. À la fin : `/usage` pour voir la consommation, puis `/clear`.

**Première recherche** : choisis un acte que tu possèdes déjà, sans donner la réponse à Claude. Compare la date, la vue et les noms. C'est ton test de fiabilité.

### Onglets à ouvrir

| Fenêtre | Onglets | Qui agit |
|---|---|---|
| Profil « Généalogie » | Seulement les sites utiles à la demande, déjà connectés si besoin. Archives : ouvre la page de recherche de l'état civil | Claude |

Pour les archives, accepte toi-même les conditions et la bannière de cookies. Deux ou trois onglets suffisent.

Si une page reste fermée à Claude, il te demande par exemple « vues 40, 80 et 120 ». Réponds par les dates lues, ou dépose les images dans `depot/`. Depuis ton profil habituel, pense à choisir ce dossier.

## 7. Valider

1. Dans un terminal du conteneur : `./gen site ouvrir`, puis ouvre l'adresse affichée. `Ctrl+C` pour arrêter.
2. Lis la fiche, zoome dans les actes, puis coche « Je valide ». Un doute : « À revoir », avec ta remarque. Tout s'annule.
3. Après des « À revoir » : `/traiter-validations`.

Avant de valider, regarde toi-même les noms et les dates sur l'image : ce sont les erreurs de lecture les plus fréquentes.

## 8. Consommer moins

- Une demande ou une fonctionnalité par session, puis `/clear`.
- Donne commune et période : c'est ce qui réduit le plus le nombre de vues.
- Opus pour l'architecture et les écritures difficiles, Sonnet pour le reste (`/model`).
- Lance `claude` sans `--chrome` quand tu développes.
- `Échap` dès que Claude part dans une mauvaise direction.
- N'utilise pas `--dangerously-skip-permissions` avec Chrome : le conteneur ne protège pas ton navigateur.

## 9. Sauvegarder

À chaque début de séance, chaque arbre modifié est archivé dans `sauvegardes/`. Copie ce dossier hors de ta machine de temps en temps : voir `docs/sauvegarde.md`.
