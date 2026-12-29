# 003. Modules et individus (23/12/2026, accepté)

**Décision** : un module par fonctionnalité, plus `commun`. `validation` possède les individus ; `arbre` calcule sans rien stocker.

**Pourquoi** : le statut d'un individu dépend des décisions de l'utilisateur. Le garder à un seul endroit évite deux vérités.

**Conséquences**
- Identifiants UUID définitifs, valables entre machines. Le Sosa est toujours calculé.
- Les personnes de `famille.md` sont validées d'office, marquées « déclaré, non prouvé ».
- `commun` est la seule exception : dates et noms servent à tous.
- Les frontières sont vérifiées par `commun/tests/modularite.test.js`.
