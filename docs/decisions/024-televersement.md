# 024. Déposer un document depuis une fiche (26/12/2026, demande de l'utilisateur)

- **Même principe que 015** : Claude séparé (`claude -p`, opus), lecture seule ; le programme contrôle et écrit. Lancement partagé dans `commun/claude.js`, recadrage dans `commun/images.js`.
- **L'acte reçoit son numéro à la lecture**, pas au dépôt : un échec ne laisse ni acte vide ni numéro perdu.
- **Deux passages** : l'acte attendu d'abord, les autres actes de la page ensuite. L'utilisateur n'attend pas la page entière.
- **La file est une table** (`televersements`). Un échec n'est jamais relancé seul : chaque lecture coûte des tokens.
- **Contrats, ajouts** : `validation.completer`, qui ajoute sans effacer ce qui est proposé (`proposer` remplace) ; `site.servir`, option `televerser`. Rien d'existant ne change.
- **Images** : pages droites en JPEG, sinon les zones et la visionneuse ne concordent pas. L'original converti reste dans `arbres/<arbre>/televersements/`.
- **Dépendance système** : `poppler-utils`, pour les PDF. Écarté : une bibliothèque npm, plus lourde.
- **Envoi** : un fichier par demande, en brut. Écarté : le format des formulaires, qu'il faudrait décoder.
- **Écarté** : passer par `depot/` et la session principale (dépend d'elle) ; donner à Claude le droit d'écrire.
