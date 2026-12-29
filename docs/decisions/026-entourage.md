# 026. Les témoins et les proches servent à débloquer un ascendant (26/12/2026, demande de l'utilisateur)

- **Règle changée** : 019 disait de ne pas suivre les fratries. On cherche désormais les actes d'un frère, d'une sœur, d'un oncle ou d'un témoin quand ils peuvent donner une information manquante sur un ascendant. Jamais pour eux-mêmes ; ils restent hors de l'éventail.
- **Rien n'est enregistré en plus** : la parenté est lue dans la `note` de la mention, les pistes se calculent. Écarté : une table des témoins, à tenir à jour en double.
- **Une fiche seulement si les parents sont connus.** Un oncle sans parents connus flotterait hors de l'arbre : il reste une piste.
- **« Frère »** : lien `probable` avec chacun des deux parents, il peut n'en partager qu'un.
- **Bloqué** = il manque un père ou une mère, reconnaissance comprise.
- **Contrats** : module `entourage` ajouté (`entourage`, `omissions`, `pistes`). `collecte.deposer` refuse un acte aux témoins oubliés, option `relu` pour passer outre.
