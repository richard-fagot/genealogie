# 023 : nouvelle fiche personne et style du site

**Date** : 26/12/2026. **Décidé par** : l'utilisateur, d'après une maquette.

- **Tout le site** prend le style de la maquette. L'éventail garde ses quatre couleurs de branche.
- **Rien ne se valide depuis la fiche** (écart à la maquette) : « Vérifier cet acte » ouvre la page de l'acte.
- **« Introuvable » et « sans objet » : vert barré**, au lieu du gris de la décision 021.
- **Fratries** (amende 019) : une fiche et une place dans la recherche par nom ; toujours hors éventail, chiffres, carte, avancement et recherches. Une fratrie décédée est donc publiée, une vivante jamais.
- **« Son descendant » disparaît**, remplacé par le fil des générations et la ligne « Enfants ».
- **Version partagée** : même fiche, sans rien de ce qui sert au travail.
- **Une rubrique = un fichier** dans `web/fiche/`, assemblés en un seul `fiche.js` servi. Écarté : des modules ES, interdits hors ligne.
- **Polices livrées avec le site**, en base64 : seul moyen sûr hors ligne et sous chiffrement. Écarté : un service de polices, qui saurait qui lit.
- **Contrôle de publication** : le nom complet d'une personne publiée passe, même s'il contient les mots d'un nom protégé ; toute autre mention arrête encore.
