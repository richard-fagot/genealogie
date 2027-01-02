---
name: demander-acte
description: Prépare la demande d'un acte absent en ligne (mairie, archives) : formulaire du service s'il existe, sinon mail prêt à copier
argument-hint: "acte recherché (personne, type, date, commune)"
---

Un acte utile manque et n'est pas consultable en ligne. **Claude prépare, l'utilisateur envoie.**

Lis d'abord `docs/regles-arbre.md`.

1. Vérifie que l'acte n'est ni en base (`./gen memoire chercher`), ni dans `depot/`, ni déjà demandé (`arbres/<arbre>/courriers/`).
2. Trouve qui le détient : mairie (commune absorbée : mairie actuelle), archives municipales ou départementales. Contact lu sur le site **officiel**, avec l'adresse de la page. Jamais une adresse devinée ni un service payant privé.
3. Le service a un formulaire : donne son lien et ce qu'il faut y mettre, n'écris pas de mail. Ne remplis ni n'envoie rien.
4. Sinon, écris le mail : une demande par acte, polie, moins de 150 mots, avec commune, type, date, noms, lien de parenté, motif généalogique, et la copie intégrale avec mentions marginales. Naissance ou mariage de plus de 75 ans, décès de tout âge : communicable à tous. Sinon, qualité de descendant.
5. N'y mets que ce qui aide à trouver l'acte. Ni vivants, ni hypothèses, ni pièce d'identité : l'utilisateur la joint si elle est exigée. Coordonnées de l'utilisateur : `[à compléter]`.
6. Enregistre dans `arbres/<arbre>/courriers/AAAA-MM-JJ-<acte>.md` : destinataire, source du contact, objet, texte, pourquoi cet acte compte, puis les cases « Envoyé le » et « Reçu le ».
7. Sans réponse un mois après l'envoi, propose une relance.
