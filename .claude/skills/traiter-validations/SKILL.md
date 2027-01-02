---
name: traiter-validations
description: Traite les commentaires et les données contestées de l'utilisateur sur les actes, puis ses remarques « À revoir »
---

L'utilisateur valide les actes, donc les personnes qu'ils citent, dans le site local (`./gen site ouvrir`) : ses décisions y sont appliquées aussitôt, GEDCOM compris.

Lis d'abord `docs/regles-arbre.md`.

0. Le site traite les commentaires transmis tout seul (module `relecture`). `./gen relecture bilan` : échecs, et suites « À FAIRE » qui dépassent l'acte (personne, lien, recherche). Traite-les, puis `./gen relecture fait <n°>`.
1. Lance `./gen validation commentaires` : ce que la relecture a laissé. Pour chacun : rouvre l'image au seul endroit concerné, corrige l'acte (texte ou traduction : `./gen report corriger-texte` ; le reste : `./gen lecture enregistrer`, avec l'`id` de l'acte, celui de chaque personne corrigée, et rien d'autre que ce qui change) et le dossier si l'utilisateur a raison, puis réponds avec `./gen validation repondre <id> --texte "…"` : ce qui est corrigé, ou pourquoi tu lis autrement. Ne marque rien juste ni réglé : c'est à lui.
2. Une donnée « FAUX » sans commentaire : cherche l'erreur ; si tu ne la vois pas, demande. Seule cette donnée est en cause, pas la personne.
   `./gen validation a-identifier` : blocs dont l'utilisateur dit « ce n'est pas elle ». Retrouve la bonne personne, puis `detacher` et rattache par un dossier, avec la raison dans la `note` de la mention.
   `./gen validation doutes` : ses doutes et ses choix sur les fiches ; un doute devient une recherche. Puis `a-justifier` : explique les dates qui se contredisent (`justifier`).
3. Lance `./gen validation a-revoir`. Transforme chaque remarque en demande dans `arbres/<arbre>/recherche/demandes/`. Une remarque sort de la liste quand un nouveau dossier est proposé.
   Lance `./gen avis bilan` : fais les « À FAIRE » (propositions acceptées) et les « À CHERCHER », puis `./gen avis fait <avis|initiative> <n°>`. Un avis à trancher attend l'utilisateur.
4. Lance `./gen entourage bilan` : complète, relie, et propose à l'utilisateur les recherches que les actes validés ont ouvertes.
5. Lance `./gen arbre gedcom` : contrôle de cohérence des validés.
6. Compte rendu : remarques traitées, puis seulement les anomalies.
