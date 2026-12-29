# 028. Transcrire, affecter, relier (27/12/2026, demande de l'utilisateur)

- **Trois jugements à part** : la donnée (l'acte le dit), l'affectation (c'est cette personne), le lien. Amende 019 et 022 : juger un nom faux n'écarte plus la personne, juger un lien faux n'écarte plus le parent nommé dans l'acte.
- **Clé `mention/<id>/personne`**, valeur = l'individu : changer d'affectation la remet seule à vérifier. Écarté : une colonne sur le rattachement, qui aurait fait deux systèmes de jugement.
- **Affectation refusée** : l'acte ne compte plus pour cette personne, dans tout ce qui est lu (`refusees`). Ses données attendent, sans être fausses.
- **Vert à deux niveaux** : par personne (`pour`), et pour l'acte (tout jugé, juste ou faux). Écarté : attendre que tout soit juste, un acte contesté restait orange pour toujours.
- **Les noms ne sont pas corrigés en masse** : un mot absent de la transcription est signalé.
- **Reprise unique** : 92 « Nom et rôle » jugés justes par l'utilisateur valent aussi pour la personne, à leur date.
- **Contrats** : `validation` ajoute `etatsActes`, `aIdentifier`, `refusees` ; `informations` rend l'affectation, les mots et les liens des deux côtés.
