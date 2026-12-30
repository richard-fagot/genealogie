# 040 : déplacer un acte d'une page à une autre

**Date** : 30/12/2026. **Décidé par** : l'utilisateur. Complète la décision 039.

- **Constat** : deux années sous une même cote avaient formé un seul registre. Leurs vues de même numéro avaient fusionné, et l'image de l'une remplaçait celle de l'autre. Aucune commande ne savait détacher un acte d'une vue.
- **Choix** : `./gen memoire deplacer-actes`, liste de `{acte, de, vers}`. Sauvegarde, puis tout passe ou rien. La zone suit l'acte.
- **Refus** : une signature, un recadrage ou des repères pris dans l'ancienne image.
- **Contrat** : `memoire` ajoute `deplacerActes`. Aucun autre module touché.
- **Écarté** : détacher sans rattacher ; séparer un registre en une commande.
