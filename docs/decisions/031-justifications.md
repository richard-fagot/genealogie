# 031 : un fil de justifications par donnée de l'état civil

**Date** : 29/12/2026. **Décidé par** : l'utilisateur. Complète la décision 029, dont l'ordre de choix reste valable.

- **Table `justifications`** : on ne fait qu'y ajouter, une ligne par phrase ou par geste, signée et datée par la base. Le choix et le doute en cours sont la dernière entrée. Elle remplace la table de la décision 029, qui écrasait l'entrée précédente ; `reprendre-justifications` fait la reprise, et rien ne se lit avant.
- **Une justification ne décide de rien.** Sur un lien ou un métier : justification et doute, pas de choix.
- **Caducité** : `presence` garde les dates en présence. Quand elles changent, ce que Claude avait écrit est caduc et son choix tombe ; pas ce que dit l'utilisateur.
- **Lieu** : il suit la date retenue. Si deux lieux se contredisent (l'un n'est pas contenu dans l'autre), il devient une donnée à part, sujet `<personne>/<événement>/lieu`, et son choix ne touche pas à la date.
- **Local seulement** : icône, phrases et doutes ne sont ni dans les paquets ni dans la version partagée. La base écrit « Utilisateur » ; le prénom vient d'`arbres/.reglages.json`, à l'affichage.
- **Limite** : le sujet d'un métier ou d'un domicile vient de son texte ; corrigé, il ne montre plus son ancien fil, qui reste en base.
