# 005. Un « lot » en mémoire entre arbre, site, publication et fusion

**Décision.** `site.lireLot(arbre)` lit tout ce qu'un site demande en un objet : individus, liens, actes, doutes.
La publication le filtre, la fusion en fabrique un, le site l'affiche sans savoir d'où il vient.

**Pourquoi.** Un seul filtre des vivants, placé avant tout calcul : même les statistiques ne voient pas ce qui est retiré.
La fusion n'a rien à recopier dans une base : séparer deux arbres revient à changer une ligne.

**Images.** Aucune n'est publiée tant que l'utilisateur n'a pas nommé le site d'archives dans `publication.json`.

**Mot de passe.** Rangé dans `.secrets/`, hors de l'arbre : les sauvegardes, échangées entre parents, ne l'emportent pas.

**Écarté.** Une base par arbre réuni (synchronisation à gérer). Un filtre dans le navigateur (les données seraient parties).
