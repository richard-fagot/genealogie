# 23. Retrouver une personne dans les actes déjà lus

**But** : ne pas chercher en ligne ce qu'on a déjà. Chaque page lue garde toutes les personnes qu'elle nomme ; quand quelqu'un entre dans l'arbre, ses mentions oubliées lui sont proposées.

## Attendu
- Sur la fiche, en local : **« Peut-être lui, dans N actes déjà lus »**, avec l'acte, ce qu'il écrit et ce qui concorde. Deux boutons : « C'est lui », « Ce n'est pas lui » (réversible).
- « C'est lui » rattache la mention ; ce que l'acte dit passe ensuite dans « À résoudre ».
- Si deux personnes de l'arbre conviennent, les deux sont dites.
- **« Quand une source manque »** : registre perdu, acte introuvable, illisible ou muet. La fiche dit quels autres actes peuvent répondre, et lesquels n'ont pas été cherchés.
- `./gen reperage bilan`, au début de chaque séance.

## Règles
- Une proposition n'est jamais une preuve, et le programme ne rattache rien.
- Un même nom ne suffit pas : il faut un proche, un âge ou une date qui concorde.
- Un acte pas transcrit en entier est montré à part.
- Un prénom est reconnu du latin au français, au néerlandais ou au polonais (« Judocus », « Josse »), et un nom malgré son orthographe ; jamais un homme pour une femme.

## Personnes oubliées dans un acte
- Le texte de chaque acte de la famille est balayé tout seul : un nom de l'arbre écrit, mais absent de la liste des personnes, est signalé sur la page de l'acte, dans « Actes » et au bilan de début de séance.
- « Ajouter à l'acte » ouvre le formulaire déjà rempli ; « Pas un oubli » l'écarte, réversible.

## Limites
- Orthographe très différente, prénom absent, nom de naissance inconnu : pas vu.
- Père et fils du même nom, ou deux frères aux prénoms proches : à l'utilisateur de trancher.

## Réussi quand
- Une mention oubliée est retrouvée quand la personne entre dans l'arbre (testé).
- `./gen reperage mesurer` : les rattachements connus sont retrouvés, avec très peu de fausses propositions fortes.
