# 08. Collecte en parallèle

**But** : avancer sur plusieurs branches à la fois sans abîmer la base.

## Attendu
- **Aucun site n'est ouvert au départ.** L'utilisateur les ouvre un par un, dans son propre terminal, après avoir lu leurs conditions : `./gen collecte autoriser <site>` (décision 030). `fermer` retire l'accord, `autorises` les liste.
- Un agent par site, trois au plus. Un site déjà pris est refusé.
- Le rythme (5 s) et la limite quotidienne de `docs/sites.md` s'appliquent au site, tous agents confondus.
- Chaque page lue est déposée avant la suivante, avec ses coordonnées et la zone de chaque acte.
- Un seul programme écrit dans la base. Interruption : rien n'est perdu, rien n'est doublé.
- Un dépôt fautif est mis à part avec sa raison ; les autres passent.
- L'agent ne crée ni personne ni lien. La session principale relit et propose, l'utilisateur valide.

## Limites
- Deux demandes sur le même site se suivent.
- Le temps baisse, pas le coût : chaque agent recharge son contexte.

## Réussi quand
- Trois agents déposent 300 pages, l'écrivain est tué en route : 300 pages en base, aucun doublon.
