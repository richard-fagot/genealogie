# 012. Une file de fichiers et un seul écrivain (24/12/2026, demandé par l'utilisateur)

- **File** : un JSON par page, écrit à côté puis renommé. Lisible, rejouable, sans serveur ni dépendance.
- **Écrivain** : un programme, pas un agent : aucun token. Un verrou en interdit deux.
- **Contrôle au dépôt** : le JSON est rejoué dans une base vide jetable. Les règles restent celles de `memoire`, écrites une seule fois.
- **Un agent par site** : la réservation est un fichier créé en exclusivité ; les pages du jour sont comptées par site.
- **Écarté** : le mode WAL de SQLite (disque partagé avec la machine hôte) ; l'écriture directe par les agents ; un agent écrivain.
- **Inchangé** : décisions de l'utilisateur et propositions de fiches s'écrivent directement, pour être visibles aussitôt.
