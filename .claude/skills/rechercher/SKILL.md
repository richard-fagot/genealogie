---
name: rechercher
description: Exécute une demande de recherche généalogique (ex. /rechercher R001)
argument-hint: R001 [R002 …]
disable-model-invocation: true
---

Exécute la demande `arbres/<arbre>/recherche/demandes/$ARGUMENTS*.md`. Sans argument : propose trois prochaines demandes, selon la règle de priorité de `docs/methode.md` et les lignes « À CHERCHER » de `./gen entourage bilan`, et arrête-toi.

**Plusieurs demandes** : répartis-les par site. Un agent `chercheur` par site, trois au plus ; deux demandes sur un même site se suivent. Lance d'abord `./gen collecte ecrire --veille` en arrière-plan, arrête-le à la fin, lis `./gen collecte etat`, puis reprends toi-même à l'étape 7.

1. Lis la demande et son arbre, celui du dossier où elle se trouve (autre que l'arbre par défaut : `--arbre <nom>` à **chaque** commande). S'il manque une personne, un lieu ou une période exploitable, pose tes questions en une seule fois et arrête-toi.
2. Lis `docs/regles-arbre.md` et `docs/methode.md`.
3. Interroge les données locales, dans tous les arbres : personnes, actes, vues déjà datées, recherches passées, indices de l'utilisateur (`./gen indices bilan`), entourage (`./gen entourage pistes <personne>`), arbitrages (`./gen validation doutes <personne>` : une date écartée peut se répéter dans un autre acte sans que ce soit un homonyme ; un choix en doute appelle un acte qui tranche). Si la réponse y est, passe à l'étape 7.
4. Annonce ton plan en 5 lignes maximum : registres visés, ordre, nombre de vues estimé. Continue sans attendre, sauf si l'estimation dépasse la limite de la demande.
5. Pour chaque site visé, lis sa seule ligne dans `docs/sites.md`, puis navigue dans Chrome :
   - site absent : ajoute sa ligne en ASSISTÉ, sans lire ses conditions, et continue ;
   - besoin de l'utilisateur (CAPTCHA, 403, connexion, licence) : arrête-toi et dis-lui quoi faire, où et comment. Page fermée à Claude seul : liste exacte des vues à déposer dans `depot/` (`depot/<arbre>/` pour un autre que l'arbre par défaut), par lots de 3 à 5.
6. Cherche selon la méthode, par dichotomie : `./gen memoire prochaine-vue <registre> <date>`. Enregistre chaque lecture au fur et à mesure : une interruption ne doit rien perdre.
   Dès qu'un registre, un index ou un site est fini ou abandonné, note la recherche : `./gen validation noter-recherche`, avec les personnes pour qui tu cherches, les registres lus, l'issue (`trouve`, `absent`, `lacune`, `incomplet`) et `pour` : quel acte de qui tu cherchais. L'avancement affiché à l'utilisateur en dépend.
7. Transcris tous les documents cités, tables et images annexes comprises ; si c'est impossible, donne la raison (`sans_transcription`). Fais la seconde lecture des actes qui servent de preuve, puis mets à jour les fiches, ou crée celles qui manquent, et lance le contrôle de cohérence. Avant de créer : `./gen validation individus <nom>`. « Déjà dans l'arbre ? » : c'est elle, complète avec son `id` ; sinon `distincte_de`, et la différence dans `preuves`. Dossier suffisant : avec `avis`. Sinon, note ce qui manque.
   Tous les témoins, parrains et déclarants sont dans la liste des personnes, avec âge, métier, lieu et parenté écrite dans `note` : `./gen entourage bilan`. Toute la parenté citée par l'acte a sa fiche, fratries comprises (`./gen validation parente-citee`) : l'utilisateur valide l'acte, pas les personnes. Identité incertaine : rattachement `probable` ou `possible`, l'acte reste candidat. N'écris « prouvé » que pour ce qu'il a validé.
   Un indice de l'utilisateur servait de piste : dis ce qu'il a donné, `./gen indices suivre`.
8. Lance `./gen validation recherches` : il doit répondre « Tout est noté et rattaché ». Lance `./gen entourage bilan` : aucun « À COMPLÉTER », chaque « À RELIER » fait ou expliqué, les nouvelles pistes proposées à l'utilisateur. Lance `./gen reperage bilan` : aucun « À COMPLÉTER ». Recherche faite par un proche : note-la avec le nom et le prénom **du proche** et la personne bloquée dans `individus`, sinon la piste revient. Complète la partie « Résultat » de la demande et change son `statut`.

Remonte de parent en parent, sans limite de générations. Une fratrie, un oncle ou un témoin ne se cherche pas pour lui-même, mais pour ce que ses actes disent de l'ascendant : `./gen entourage pistes <personne>`.

Arrête-toi dès que la question a sa réponse, que la limite est atteinte ou que le site bloque. Ne pars pas sur une autre piste : propose-la.

Compte rendu en 10 lignes maximum : réponse, confiance dans les actes, liens vers les fiches, doutes, prochaine demande conseillée.
