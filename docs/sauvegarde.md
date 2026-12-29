# Sauvegarder et restaurer

## Sauvegarder
1. `./gen memoire sauvegarder` : crée `sauvegardes/<arbre>-<date>.tar` (base, images, fiches, archives, documents déposés, dossier de recherche). Une archive par arbre : recommence avec `./gen --arbre <nom> memoire sauvegarder`.
2. Copie ce fichier hors de la machine. Il n'est **pas chiffré** et contient des données de vivants.
3. Copie aussi `depot/`, absent de l'archive.

**Automatique** : au début de chaque séance Claude Code, `./gen memoire sauvegarde-du-jour` archive chaque arbre qui a changé (`<arbre>-auto-<date>.tar`, les 3 dernières gardées). Elle reste sur la même machine : l'étape 2 est toujours nécessaire.

## Statistiques de tokens
Copie automatique, une par jour : `sauvegardes/consommation-<date>.sqlite` (7 dernières et première de chaque mois). Remettre une copie : `./gen consommation restaurer <copie>`. Une panne du disque emporte aussi `sauvegardes/` : copie ce dossier ailleurs.

## Restaurer sur une autre machine
1. Installe Node 26 ou plus, copie le projet, lance `npm install`.
2. `./gen memoire restaurer /chemin/archive.tar`. Chaque fichier est vérifié ; un arbre existant n'est jamais écrasé.
3. Contrôle : `./gen arbre gedcom`, puis compare le nombre d'individus. Pour un autre arbre, ajoute `--arbre <nom>` aux deux commandes.

Essais : restauration dans un autre dossier, automatisée dans les tests. Sur une autre machine : **à faire avec l'utilisateur**.

## Non inclus dans la sauvegarde
`fusions/` (décisions de réunion : à copier à part) et `.secrets/` (mot de passe du site : renouvelable). `sorties/` se régénère.
