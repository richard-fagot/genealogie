# consommation

Rôle : dire où partent les tokens. Fiche : `docs/fonctionnel/10-consommation.md`. N'écrit jamais dans un arbre.

- **Entrée** : journaux de Claude Code (`$CLAUDE_CONFIG_DIR/projects/…`), lecture seule ; `collecte.pageDeposee` pour les cotes.
- **Sortie** : `mesures/consommation.sqlite` (hors Git), `sorties/consommation.html`, copie du jour dans `sauvegardes/`.
- **Contrat** : `relever`, `bilan`.
- **Commandes** : `./gen consommation relever [--tout] | page | bilan [--depuis AAAA-MM-JJ] | restaurer <copie>`.
- **Automatique** : `.claude/settings.json` lance `relever` au début de session, après chaque réponse et chaque agent.
- **Tests** : `node --test modules/consommation`.

## Fichiers (`interne/`)
`journaux.js` format des journaux, et lui seul ; `releve.js` reprise et base ; `classer.js` types d'action ; `repartir.js` partage, calcul pur ; `donnees.js` nombres par jour ; `agreger.js` commun à la page et au bilan ; `page.js`, `page.web.js`, `page.css` ; `sauvegarde.js`.

## Pièges
- Une requête = plusieurs lignes aux mêmes chiffres. Clé : `message.id`. Un résultat peut s'intercaler entre deux lignes d'une même requête.
- Reprise au début de la dernière requête : elle est relue, ce qui la précède est déjà en base (`partielle`).
- Un journal dépasse 700 Mo : jamais `readFileSync`.
- Aucun texte de conversation, de commande ou d'acte dans la base : un test le vérifie. Le nom d'un agent, lui, est gardé : page locale seulement.
- Pages : reconnues au « Déposé : … » rendu par `collecte deposer`. Changer ce message, c'est changer `DEPOT` (`releve.js`).
- Changer un classement : `classer.js`, puis `relever --tout`. Seuls les journaux encore présents sont reclassés.
- `agreger.js` est recopié dans la page : ni import, ni autre export.
- Tokens neufs − somme des types = contexte envoyé une seconde fois, sans doute après expiration du cache (cause déduite).
