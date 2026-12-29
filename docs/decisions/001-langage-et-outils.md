# 001. Langage et outils (23/12/2026, accepté)

**Décision** : JavaScript sur Node 26, sans compilation. Tests avec `node --test`. Dépendances : `sharp`, pour les images ; `talisman`, pour comparer les noms (décision 037).

**Pourquoi** : SQLite, tests et chiffrement sont intégrés à Node ; le site utilisera le même langage.

**Écarté**
- Python : le module SQLite manque dans celui du conteneur, et le site demanderait un second langage.
- Jest, Vitest : une dépendance sans besoin.
- ImageMagick : installation propre à chaque machine.

**Conséquence** : `node:sqlite` est récent ; il n'est importé que dans `commun/base.js`.
