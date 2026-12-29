# 013. Leaflet copié et tuiles OpenStreetMap (24/12/2026, choix de l'utilisateur)

- **Fond** : tuiles OpenStreetMap partout, site partagé compris. Seul serveur tiers du site ; la règle de sécurité ne s'ouvre qu'à lui, pour des images.
- **Leaflet 1.9.4** copié dans le projet, empreinte vérifiée : ni CDN, ni dépendance à installer.
- **Referer** : le nom du site, sans la page, seulement vers les tuiles. OpenStreetMap l'exige.
- **Calcul** côté Node, sans table : la carte lit le lot, donc le filtre de publication s'applique sans code en plus.
- **`situer`** quitte `site` pour `carte` : `site` utilise `carte`, jamais l'inverse.
- **Écarté** : fond dessiné maison (peu lisible), copie de tuiles hors ligne (interdite par leurs conditions).
