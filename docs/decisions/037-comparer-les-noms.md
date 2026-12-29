# 037 : comparer les noms et les prénoms

**Date** : 29/12/2026. **Décidé par** : l'utilisateur (une bibliothèque éprouvée, et un passage sûr du latin à la langue locale). Complète la décision 036.

- **Noms de famille** : même son, ou distance de Jaro-Winkler d'au moins 0,90 (`talisman`, licence MIT), pour cinq lettres et plus. Seuil choisi sur les rattachements connus.
- **Prénoms** : la distance seule confond « Jacoba » et « Jacobus ». D'abord une table de 13 900 prénoms reliés entre langues, tirée de Wikidata (CC0), avec leur sexe ; ensuite seulement l'orthographe.
- **Même langue, deux prénoms** : « Louis » et « Clovis » sont reliés dans Wikidata, mais ne se traduisent pas l'un l'autre.
- **Complément écrit à la main**, court : usages de Flandre et de Pologne absents de la table.
- **Où** : `commun/ressemblance.js`, utilisé par `reperage` et `fusion`. La recherche dans la base garde sa clé phonétique, qui sait lire « ł » (`plat`).
- **La table est entière**, jamais réduite aux prénoms de la famille : elle est dans Git.
- **Écarté** : un score statistique appris (les raisons doivent rester lisibles) ; interroger Wikidata pendant l'usage.
