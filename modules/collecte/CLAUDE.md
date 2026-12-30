# collecte

Plusieurs agents lisent, un seul programme écrit. Fiche : `docs/fonctionnel/08-collecte.md`. Consigne des agents : `.claude/agents/chercheur.md`.

- Entrées : un JSON par page lue. Sorties : registres, vues, actes, recherches, par les contrats de `memoire` et `validation`.
- File : `arbres/<nom>/file/` (`attente`, `faits`, `refuses` avec la raison, `images`).
- Commun à tous les arbres : `arbres/.sites/` (`tenus`, réservations ; `pages`, ouvertes par jour). La limite d'un site ne double pas avec un second arbre.

## Commandes
`./gen collecte prendre|page|deposer|rendre` pour l'agent ; `ecrire [--veille]` et `etat` pour la session principale.

## Pièges
- Un dépôt n'a que des clés naturelles (site, cote, commune, numéro de vue) : l'agent n'attend jamais la base. Seule exception : `{"id","zone"}` pour situer un acte connu.
- `deposer` rejoue le dépôt dans une base vide avant de l'accepter : l'erreur revient à l'agent tant qu'il a la page sous les yeux.
- Témoins ou parentés écrits dans le texte et absents des `mentions` : refusé (`omissions`, module `entourage`), sauf `--relu`.
- Acte incomplet refusé par la porte (`lecture.enregistrer`) : `donnees`, `absentes`, et `famille: true` s'il concerne l'arbre.
- Rejouer ne double rien : empreinte du dépôt, puis « Acte déjà relevé ». Un registre ou une vue connus sont complétés, jamais écrasés. « Registre à trancher » : refusé dès `deposer`, `id` ou `distinct_de` répondent.
- Un acte sans mention n'a pas de clé : un second dépôt différent le double, avec une alerte « ressemble à ».
- `GEN_LECTURE=1` ouvre la base en lecture seule.
- La limite de pages suit le site, pas l'agent ; `prendre --limite N` ajoute celle de la mission. `--accord N` : N pages de plus, seulement si l'utilisateur l'a dit dans la conversation ; perdu dès que le site est rendu. Elle se lit dans `docs/sites.md`, où le code du site est entre parenthèses.
- Plus de quatre vues à la suite dans un registre : `page` et `deposer --suivante` rappellent la dichotomie. Un avertissement, jamais un refus.
- Pas de mode WAL : déconseillé sur ce disque partagé. Écrivain mort : son verrou est repris.
- Les décisions de l'utilisateur et les propositions de fiches ne passent pas par la file.
- Chaque dépôt écrit fait une ligne d'audit, signée du nom de l'agent ; la seconde lecture d'un acte déjà transcrit y est gardée.
