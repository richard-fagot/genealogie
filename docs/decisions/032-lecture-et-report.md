# 032 : données lues, report et contrôles éprouvés

**Date** : 29/12/2026. **Décidé par** : l'utilisateur. Complète les décisions 019, 022 et 028.

- **Constat** : une naissance écrite dans un acte validé n'avait jamais été relevée. Rien ne le signalait, et réimporter `famille.md` effaçait les actes reliés aux données déclarées.
- **Deux modules.** `lecture` : ce qu'un acte dit, mention par mention, sans connaître l'arbre. `report` : ce qui en arrive sur les fiches. `validation` garde les jugements et n'absorbe rien.
- **Une règle = un objet** `{id, libelle, gravite, controler}` (`commun/regles.js`), sans dépendance aux autres.
- **Un contrôle n'est accepté que si une erreur injectée le fait réagir**, lui seul (`commun/tests/eprouver.js`). Un bug de perte devient d'abord un test qui échoue. Contrôles plus anciens : quand on y touche.
- **Une alerte informe, elle ne bloque pas l'utilisateur.** Claude reprend une donnée, il ne la juge pas.
- **Écarté** : une fonction de mutation dans l'application (une copie de la base et une commande, pour ce qu'un test fait mieux) ; exiger que chaque acte soit cité par chaque donnée qu'il répète (que du bruit).
