# 017. Plusieurs arbres côte à côte (25/12/2026, demande de l'utilisateur)

- **Un dossier par arbre** (`arbres/dupont/`, `arbres/martin/`), réunis plus tard par `fusion`. Rien ne passe de l'un à l'autre sans elle.
- **L'arbre est dans l'adresse** (`/martin/#/carte`), pas dans un réglage du serveur : deux onglets ne se mélangent pas, une décision ne peut pas aller au mauvais endroit.
- **Commun** : les limites des sites (`arbres/.sites/`). Un site d'archives voit un seul visiteur, quel que soit l'arbre.
- **Séparé** : base, images, dépôt, actions, commentaires, sauvegardes, publication.
- **Séparation faite une fois**, par script : identifiants et numéros d'actes gardés, l'acte de mariage des époux des deux côtés. Preuve : les deux arbres réunis par `fusion` redonnent l'arbre de départ, sans écart.
- **Contrats** : `site.servir` passe le nom de l'arbre à `relire` ; `commun` ajoute `listerArbres` et `dossierDepot`. Les autres sont inchangés.
- **26/12/2026, demande de l'utilisateur** : un acte de mariage déposé passe dans l'autre arbre si les deux époux y ont leur fiche (même identifiant). L'acte seul, jamais une personne. Et `validation` refuse à Claude d'écrire un parent à la racine d'un autre arbre.
- **Écarté** : une seule base avec une colonne « arbre ». Toutes les requêtes auraient changé, et l'échange entre machines aurait été perdu.
