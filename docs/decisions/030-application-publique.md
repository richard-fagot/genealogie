# 030 : une application publique, vierge de tout arbre

**Date** : 29/12/2026. **Décidé par** : l'auteur du projet.

- **Git ne contient que l'application.** Tout ce qui touche une famille vit dans `arbres/`, `depot/` et `sauvegardes/`, hors Git. Git le contrôle seul avant chaque commit et chaque envoi (`.githooks/`) : une consigne s'oublie, un crochet non.
- **Forme** : un projet à cloner et à ouvrir dans Claude Code. Écartés : plugin (code et données à séparer davantage), application de bureau (interface de recherche à créer).
- **Identifiants** : l'application n'en lit, n'en garde et n'en demande aucun. Elle lance la commande `claude` que l'utilisateur a installée et connectée.
- **Sites d'archives** : fermés au départ. L'utilisateur ouvre chaque site lui-même, dans un vrai terminal, pour que Claude ne puisse pas donner l'accord à sa place. L'accord couvre la consultation et la conservation des images.
- **Signature** : les gestes humains sont signés « Utilisateur », ceux de Claude « Claude ».
- **Licence** : PolyForm Noncommercial 1.0.0. Usage, modification et partage libres hors de tout but commercial.
