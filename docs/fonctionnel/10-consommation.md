# 10. Consommation de tokens

**But** : savoir où partent les tokens, pour décider où économiser.

## Attendu
- Par type d'action, par page d'acte, par taille d'image, par agent ; cache relu toujours à part.
- Chaque chiffre est marqué « mesuré » ou « estimé », et la page explique le calcul.
- Les chiffres survivent aux journaux et au conteneur : relevé automatique dans le projet, copie datée chaque jour.
- Relever deux fois ne compte rien deux fois. Une interruption ne perd rien.
- Aucun texte de conversation ni d'acte n'est gardé.
- Page locale, sans appel extérieur, jamais liée au site partagé.

## Limites
- Pages lues par la session principale avant la file de collecte : non rattachées.
- Non donné par les journaux, donc non compté : la rédaction des résumés de contexte.
