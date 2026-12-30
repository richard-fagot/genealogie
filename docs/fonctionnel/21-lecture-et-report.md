# 21. De l'acte à la fiche, sans perte

**But** : une donnée écrite dans un acte arrive sur la fiche de la personne, ou son absence se voit. L'utilisateur la règle depuis la fiche, sans conversation.

## Attendu
- Chaque type d'acte a sa liste de données attendues (`modules/lecture/grille.json`), modifiable sans toucher au code.
- Le même bloc est sur la page de l'acte. Une étiquette « à résoudre » marque l'acte dans « Actes » et « À valider », où un onglet les réunit.
- **Désaccord** : quand l'acte donne une autre date que la fiche, les deux sont montrées avec leurs actes, et un acte reconstitué est dit tel. L'utilisateur arbitre : une seule date, une explication, avec ou sans doute (décision 033).
- **La page d'un acte affiche ce que l'acte écrit.** Si elle montre la date d'un autre acte, « À résoudre » propose de la corriger ; la fiche individu, elle, garde la date arbitrée.
- **Une seule porte.** Dépôt, agents, relecture et conversations font entrer un acte par `./gen lecture enregistrer`. Claude répond à chaque donnée attendue : lue, incertaine, illisible, lacune, absente ou sans objet. Une réponse manquante est refusée, avec la liste.
- La liste dépend du type, de l'époque (1667, 1792, 1922) et de la langue ; plus longue si l'acte concerne la famille. Une table ou une page de registre n'en a pas.
- Document déposé : deux renvois à Claude au plus, avec la seule liste des manques. L'acte entre ensuite, et ce qui manque est dit à l'utilisateur.
- **Personne n'est cité deux fois** : quand Claude complète un acte, une personne déjà citée et renvoyée sans son numéro est refusée, même si son nom, ses prénoms ou son rôle sont écrits autrement. Un vrai homonyme entre si le premier est cité par son numéro. L'utilisateur n'est jamais bloqué.
- **La base refuse toute écriture directe** d'un acte, d'une personne citée ou d'une donnée lue.
- La fiche montre « À résoudre » : ce qu'un acte dit et que la fiche n'a pas, avec le passage exact.
- **Reprendre** : la donnée va sur la fiche, avec l'acte pour source. Dans un acte déjà validé pour cette personne, elle est prouvée du même geste ; sinon elle se juge avec l'acte.
- **Écarter**, ou « L'acte ne le dit pas » : une phrase, réversible.
- **Prouver par un acte**, sous chaque date « À prouver » : mène à l'acte qui la donne, sinon à ceux de la personne.
- Un acte validé auquel il reste une donnée à juger s'affiche « Validé, à compléter ».
- **Tout se corrige depuis la page de l'acte** : transcription, traduction, date, lieu, nom, rôle, âge, métier, événement. Ce que l'utilisateur corrige est noté juste ; l'ancienne version reste dans l'audit.
- **Ajouter** : sélectionner un passage, dire de qui il parle et ce qu'il dit. Une personne oubliée s'ajoute de même.
- **Choisir une autre personne**, ou aucune : l'événement lu reste dans l'acte, à reprendre sur la bonne fiche.
- **Transcription et traduction se jugent à part.** Corriger un passage met « À revérifier » sur les données déjà jugées qui s'y appuient, et sur elles seules ; leur jugement reste.
- **Acte étranger** : âges, dates et métiers que le programme ne reconnaît pas dans l'original sont lus dans la traduction, pour l'affichage comme pour les alertes. L'original corrigé met la traduction « À revérifier ».
- Un acte validé qui garde une réserve s'affiche en orange, « Acte validé, à compléter », avec ses réserves.
- `./gen report bilan` : tout l'arbre, en lecture seule, sans token.

## Règles
| | Signale |
|---|---|
| L1 | Donnée exigée sans réponse, dont le texte peut parler |
| L2 | Passage cité absent de la transcription |
| L3 | Donnée dite absente sans motif, alors qu'un mot du texte peut en parler (acte étranger : sur sa traduction) |
| L4 | Donnée lue, absente de la fiche |
| L5 | Donnée « À prouver » dont la date est dans un acte de la personne |
| L6 | Réponse dont la mention a disparu |
| L7 | Donnée jugée dont le passage a été corrigé dans la transcription |

## Limites
- Une alerte informe, elle n'empêche rien.
- Dates cherchées en français, jour, mois et année ensemble. Date républicaine, « hier » : pas d'alerte.
- Un parent nommé sans fiche ne sonne pas ici : `./gen validation parente-citee`.
- Un acte entré avant la porte n'est pas refusé ni signalé pour la grille complète : `./gen lecture manques <acte> --famille` le dit à la demande.
- Avis : fiche 22. Retrouver dans les actes déjà lus : fiche 23.
- Relier un passage à une personne sans fiche : par un commentaire, Claude crée la fiche.
- Trouvé dans la traduction : la page le montre et l'éclaire dans la traduction, pas sur l'image.

## Réussi quand
- Un acte étranger est corrigé et validé de bout en bout sans conversation.
- Une naissance écrite dans un acte validé, mais jamais relevée, est signalée et prouvée en un clic.
- Une réponse manquante est refusée à Claude ; une écriture directe dans la base échoue.
