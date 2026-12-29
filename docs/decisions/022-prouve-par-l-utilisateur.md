# 022. L'utilisateur prouve les données, Claude évalue les actes (26/12/2026, demandé par l'utilisateur)

- **Donnée** : un seul statut. *Prouvé* : elle figure dans un acte que l'utilisateur a validé, ou il l'a jugée juste dans un acte. *Candidat* : un acte la contient, aucun n'est validé. *À prouver* : aucun acte (témoignage, déclaration, arbre en ligne), même si la personne est dans l'arbre. *Contesté* : jugée fausse. L'avis de Claude n'y entre jamais.
- **Acte** : une confiance forte, moyenne ou faible, avec son motif. Calculée par des règles fixes (`confianceActe`) : identité des personnes, original ou non, lecture, image. Elle disparaît quand l'utilisateur valide l'acte. Elle informe, elle ne bloque rien.
- **Nom** : un acte qui l'écrit autrement (« Joannes » pour Jean) compte, et la fiche le dit.
- **Pourquoi** : « prouvé » venait de Claude, qui n'est pas un système formel, et s'affichait sur des actes jamais validés.
- **Base inchangée** : le code `prouve` y reste pour la certitude de Claude sur l'identité. Il entre dans la version des fiches et des signatures : le renommer périmerait des décisions. Il ne s'affiche nulle part.
- **Version partagée** : une donnée prouvée par un acte non publié reste prouvée (`retire`).
- **Contrats** : `validation` ajoute `etatDonnee`, `etatCouple`, `confianceActe`, `actesValides`. Modules touchés : `site`, `arbre`, `publication`. Remplace « Validé ≠ prouvé » (fiche 04).
