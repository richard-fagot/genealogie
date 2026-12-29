# 011. Retrouver une page sans son lien (24/12/2026, demandé par l'utilisateur)

- **Coordonnées** : site, dépôt, commune, registre, cote, vue, page, zone en % de l'image. Exigées pour tout nouvel acte ; une raison écrite dispense (tombe, copie de mairie, notice d'index).
- **Zone** dans une table à part, `actes_zones` : aucune migration. À défaut, celle que couvrent les lignes déjà placées.
- **Agatha** : le nom de l'image (`0_0632_r`) est tiré de l'adresse et affiché, le numéro de vue y étant parfois celui de la page.
- **Images** : `validation` décide, seul à connaître les personnes ; `memoire` efface. Restent l'empreinte de l'image et les coordonnées.
- **Prudence** : une page où se lit un patronyme de l'arbre, graphies voisines comprises (Verdagh, Vertach), n'est effacée que nommée une à une. Sauvegarde complète avant tout effacement. `depot/recherches` n'est jamais lu ni touché.
- **Écarté** : placer chaque ligne des actes voisins (`actes_reperes`), réservé aux actes de la famille : trop coûteux.
