# 006. Valider dans un site local (23/12/2026, demandé par l'utilisateur)

- **Deux versions, une seule interface** : la version publiée est statique et chiffrée ; la version locale lit la base en direct et ajoute décision et carnet (`validation.js`, jamais publié).
- **Serveur** : `node:http`, sans dépendance, sur 127.0.0.1 seulement. Hôte, origine et jeton vérifiés, sinon une page ouverte ailleurs pourrait valider.
- **Un individu à la fois**, annulable : l'état d'avant est gardé avec la décision.
- **Traduction** : table à part, hors de l'empreinte des preuves. L'ajouter ne périme pas une fiche.
- **Thème clair seul**. Écarté : thème sombre automatique, refusé par l'utilisateur.
- **Écarté** : notes de branche dans un éditeur de notes, trop fastidieuses.
- **Contrats modifiés** : `memoire` (traduction, `registresDe`), `validation` (`decider`, `annulerDecision`, `aValider`, `carnetDe`, `aRevoir` ; fin de `traiterDecisions`), `site` (`servir`).
