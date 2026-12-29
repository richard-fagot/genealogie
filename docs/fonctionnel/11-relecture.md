# 11. Relecture des commentaires

**But** : un commentaire transmis par l'utilisateur est traité tout de suite, sans dépendre de la conversation principale ni l'interrompre.

## Attendu
- « Transmettre » réveille un Claude séparé, qui reçoit le fil, l'acte, les personnes liées et l'image, et connaît les règles du projet.
- Il corrige l'acte quand l'utilisateur a raison, explique quand il lit autrement, et répond dans le fil. L'utilisateur seul marque « réglé » ou « juste ».
- La page dit où il en est ; la réponse ne redessine jamais une page où l'utilisateur écrit.
- Commentaires transmis site fermé : repris à l'ouverture. Échec : dit, commentaire gardé, « Réessayer ».
- Il ne touche qu'à l'acte commenté. Le reste (personne, lien, recherche) est noté comme suite à faire.
- « Ce n'est pas elle » : la relecture n'y répond que par une suite ; la session principale retrouve la bonne personne (`./gen validation a-identifier`).
- Toute correction garde l'état d'avant.

## Limites
- Le site local doit être ouvert.
- Il consomme le forfait : environ 9 000 à 19 000 tokens neufs par acte (mesuré le 25/12/2026 sur quatre actes).
