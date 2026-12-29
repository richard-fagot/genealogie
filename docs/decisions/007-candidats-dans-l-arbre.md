# 007. Montrer les candidats dans l'arbre (24/12/2026, demandé par l'utilisateur)

- **Candidat** = individu `en_cours`, proposé sans `avis`. Pas de nouveau statut en base.
- **Limite de deux générations** : elle ne vaut plus que pour les dossiers à valider. Les candidats montent sans limite, pour montrer l'avancement.
- **Pas de contournement** : la hauteur se compte à travers les candidats, et un candidat glissé sous une personne à valider est refusé s'il la hisse au-delà de la limite.
- **À revoir** : même statut en base, distingué par la dernière décision de l'utilisateur. Quadrillé au lieu de hachuré.
- **Affichage** : hachures dans l'éventail, absentes du mode « Preuves », qui ne parle pas du statut.
- **Contrats, ajouts seulement** : `site.lireLot` (`aRevoir`, `avecActe` sur l'individu), `site.statistiques` (`statuts.a_revoir`, `sans_acte`).
- **Avec ou sans acte** (25/12/2026, demandé par l'utilisateur) : hachures si un acte est la source d'un fait, d'une union ou d'un lien ; points sinon. Calculé, jamais enregistré.
- **Écarté** : un statut `candidat` en base, qui obligerait à migrer et à toucher tous les modules.
