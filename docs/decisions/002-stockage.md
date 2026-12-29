# 002. Stockage (23/12/2026, accepté)

**Décision** : un dossier par arbre, avec un fichier SQLite et les images nommées par empreinte. La base fait foi.

**Pourquoi** : recherche sans accents et par le son, enregistrement immédiat et sûr, copie simple.

**Écarté** : Markdown ou JSON comme source de vérité, car il faudrait réconcilier deux versions.

**Conséquences**
- Les fiches Markdown sont générées. Seules les deux lignes de l'utilisateur sont relues ; ses autres modifications sont archivées, jamais écrasées.
- Une fiche porte l'empreinte de ses preuves : une décision sur une version périmée ne s'applique pas.
- `arbres/` est hors Git : la sauvegarde passe par `docs/sauvegarde.md`.
