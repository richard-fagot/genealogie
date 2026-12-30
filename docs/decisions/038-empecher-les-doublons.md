# 038 : empêcher les doublons

**Date** : 30/12/2026. **Décidé par** : l'utilisateur (plan approuvé, phase 1). Complète les décisions 034 et 037.

- **Constat** : un acte renvoyé sans les numéros de ses personnes les citait toutes deux fois, et rien ne vérifiait qu'une fiche créée n'existait pas déjà.
- **Trois refus, là où l'on crée** : personne d'un acte (`lecture`), acte (`memoire`), fiche (`validation`). Rien n'est écrit, le refus dit à qui cela ressemble et comment répondre.
- **Refuser, jamais fusionner** : deux frères partagent parents et prénoms. Claude complète ou écrit la différence ; l'utilisateur valide.
- **Claude est refusé, l'utilisateur jamais.** Un document déposé entre toujours : le doute va dans `suite`.
- **Une seule comparaison** : `commun/ressemblance.js`. La parenté compte pour une fiche : proche en commun, ou place de père ou de mère déjà prise.
- **Contrats** : `validation` ajoute `ressemblants` et `distincte_de` ; `lecture.enregistrer` et `memoire.enregistrerActe` refusent davantage ; `televersement` s'y adapte.
- **Écarté** : une commande pour retirer les doublons ou réunir deux fiches (le site suffit, le reste se corrige une fois) ; déplacer le calcul de `reperage`, qui dépend de `validation`.
