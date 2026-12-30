# 02. Fiches et validation

**But** : l'utilisateur valide des **actes**, preuves sous les yeux. Un acte validé place dans l'arbre les personnes qu'il cite (décision 019, demande de l'utilisateur, 25/12/2026).

## Valider un acte
Dans « À valider », ou « Vérifier cet acte » sur une fiche (« Acte validé » quand tout y est jugé, juste ou faux). Les actes viennent du plus proche au plus lointain.
- Avant le clic, la page dit qui entre dans l'arbre, et quels liens ne reposent que sur des indices.
- L'acte prouve ce qu'il contient. Il fait aussi entrer dans l'arbre le lien vers le descendant, même sans acte : ce lien reste « À prouver », comme une date venue d'un arbre en ligne.
- **Trois questions à part** (décision 028) : l'acte dit-il bien cela ; ce bloc parle-t-il bien de cette personne ; ces deux personnes sont-elles bien reliées ainsi. Une donnée fausse ne compte plus, elle seule. « Ce n'est pas elle » retire le bloc à cette personne, sans toucher aux autres. Un lien faux n'écarte que le lien.
- « Cet acte ne concerne pas la famille » écarte l'acte entier ; l'acte et sa transcription restent. « Annuler » rend l'état exact d'avant, sauf ce qu'un autre acte ou un témoignage soutient.
- **Acte candidat** : identité probable ou possible, ou transcription inachevée. Rangé à part avec son doute, il se valide quand le doute est levé.
- Un acte qui n'ajoute qu'un frère ou une sœur est rangé à part, replié.
- Une personne ajoutée par Claude à un acte déjà validé le fait revenir dans la liste : rien n'est validé sans un clic.
- En haut, toujours visibles : l'image zoomable à gauche, la transcription (et la traduction) à droite.
- Dessous, un bloc par personne, au nom complet de sa fiche, avec la raison qui fait dire que c'est elle. « Nom dans l'acte », âge, métier, lieu, naissance : les mots de l'acte d'abord, ce qu'on en comprend dessous. Un lien paraît dans les deux blocs et se juge une fois.
- Un commentaire sur une donnée se lit sous cette donnée ; ceux sur l'acte entier ou un passage, en bas.
- **Vert** : pour une personne, quand tout son bloc est jugé, même si le reste attend ; pour l'acte, quand tous les blocs le sont.
- Survoler une donnée l'éclaire dans l'image et dans la transcription ; survoler un passage éclaire sa donnée.
- « Juste » ou « Faux » par donnée, par personne, ou « Valider tout l'acte ». Tout s'annule.
- Sélectionner un passage de la transcription, de la traduction ou des doutes de lecture, ou « Commenter » une donnée : le commentaire reste privé jusqu'à « Transmettre ». Claude répond dans le même fil ; l'utilisateur seul le dit réglé.
- Une donnée corrigée après validation repasse seule à vérifier.
- Une donnée validée sur un acte est « vérifiée » ; la fiche dit par quel acte. Une donnée contestée ne sort ni dans le GEDCOM ni dans le site partagé ; une donnée non vérifiée y sort avec sa mention.

## Valider une personne connue autrement
Souvenir, témoignage, livret de famille : « Je connais cette personne », avec une phrase obligatoire. Possible pour un candidat. L'onglet « Personnes » ne montre que ce que les actes ne tranchent pas : contradiction, signalement, aucun acte.

## Enrichir et corriger
- Même donnée dans un nouvel acte : la preuve s'ajoute, sans nouvelle décision.
- Naissance, baptême, décès, inhumation : un acte validé remplace un simple indice, écarté avec son motif. Deux actes validés qui se contredisent : la personne est signalée, l'utilisateur tranche.
- Un nom se complète quand un acte de la personne porte le nouveau nom.

## Une seule fiche par personne
Claude ne peut pas créer une fiche qui ressemble à une autre (décision 038). Le refus montre les fiches proches, avec dates, parents, conjoints et enfants. Il complète la bonne, ou écrit ce qui les distingue. Se ressemblent, sauf sexe différent ou naissances incompatibles :
- le même nom, à la graphie près, et les prénoms de l'une chez l'autre, dans n'importe quel ordre ;
- le même nom, un prénom en commun, et un parent, un conjoint ou un enfant en commun ;
- le père ou la mère d'un enfant qui en a déjà un, quel que soit le nom.

Deux fiches en double malgré tout : choisir la bonne personne sur la page de chaque acte, puis « Rejeter » celle en trop.

**Limite** : un prénom inconnu de la fiche, sans proche en commun, n'est pas reconnu. Un frère qui partage un prénom peut être refusé d'abord : Claude dit la différence.

## Fratries
Les frères et sœurs d'un ascendant direct sont dans l'arbre et le GEDCOM. Chacun a sa fiche, ouverte depuis celle de ses parents ou par la recherche d'un nom (décision 023). Ils restent absents de l'éventail, des chiffres et de la carte, sans avancement, et ne sont pas suivis dans les recherches.

## Statuts (décision 022)
Une **donnée** a un seul statut, le même pour toutes, nom et prénoms compris :

| Statut | Déclencheur |
|---|---|
| Prouvé | L'utilisateur a validé un acte qui la contient, ou cette donnée dans l'acte |
| Candidat | un ou plusieurs actes la contiennent, aucun n'est validé |
| À prouver | aucun acte : témoignage, déclaration, arbre en ligne |
| Contesté | L'utilisateur l'a jugée fausse, aucun autre acte validé ne la confirme |

Un **acte** pas encore validé porte la confiance de Claude, avec son motif. Le motif le plus grave l'emporte :

| Confiance | Motifs |
|---|---|
| Forte | bonne personne, document original lu en entier, image gardée |
| Moyenne | personne probable, acte reconstitué, table, relevé, tombe, photographie, récit, image absente |
| Faible | homonyme possible, transcription absente ou partielle, traduction absente |

## La fiche
Dans le site local : `./gen site ouvrir`.

De haut en bas :
1. **En-tête** : nom, carrés d'avancement (fiche 14), nom de naissance, dates avec l'âge à chaque étape. Un enfant né sous le nom de sa mère puis reconnu s'écrit partout « Pierre Louis Bagot (né Nodel) » et se trouve par les deux noms.
2. **Fil des générations** : parents, personne, conjoint, puis chaque descendant jusqu'à la racine, avec le lien de parenté, le côté et le numéro Sosa. Un ancêtre présent dans plusieurs branches suit le plus petit numéro, les autres sont cités. Hors lignée : pas de fil, une phrase le dit.
3. **Décision et avis de Claude**, en local : validé par quel acte, ou lequel valider ; « Je connais cette personne », « À revoir », « Rejeter », « Annuler ».
4. **Son état civil** : un tableau, une donnée par ligne, son statut et ses actes, enfants compris. Un métier ou un domicile répété fait une seule ligne, avec sa période. Naissance, baptême, décès, inhumation : une seule valeur, celle qui est retenue ; les autres sont dans l'encart, en local. En local, une icône suit chaque valeur (rien de particulier, renseignée, en doute) et ouvre un encart : qui a retenu la valeur, les justifications signées et datées, les autres valeurs, et les gestes de l'utilisateur : justifier, retenir ou saisir une autre valeur, mettre ou lever un doute, annuler son choix. Un lien ou un métier ne se choisit pas ; deux lieux contradictoires, si (décisions 029 et 031).
5. **Indices et dossiers**, en local (fiche 13).
6. **Signatures** : chacune s'accepte ou s'écarte, sans effet sur la validation de la personne.
7. **Documents de preuve** : la liste par type à gauche, un seul acte à droite, avec image, transcription et traduction. Les actes à trouver y sont aussi, avec les recherches faites et les gestes de l'utilisateur.
8. **Récit**, s'il existe, puis **sa vie dans son époque** (fiche 05).
9. **Carnet de recherche**, en local : raisonnements, corrections, recherches, échecs, décisions ; se filtre.

**Rien ne se valide depuis la fiche** : « Vérifier cet acte » ouvre la page de l'acte. Au retour, carrés, sources et compteurs sont à jour.

| Décision | Effet |
|---|---|
| Je connais cette personne | Elle entre dans l'arbre et dans le GEDCOM, avec ton témoignage |
| Rejeter | Le rattachement est écarté avec son motif, l'acte est conservé |
| À revoir | La remarque, obligatoire, devient une demande de recherche (`/traiter-validations`) |

## Règles
- Un acte sans image est signalé sur la fiche : « Image de l'acte non conservée ». Il ne bloque pas la validation.
- **Tout est transcrit avant d'être validé** (demande de l'utilisateur, 24/12/2026) : un acte sans transcription complète, ou sans traduction, reste candidat. Si c'est impossible, l'acte dit pourquoi.
- Claude ne valide jamais, y compris pour un essai : essayer sur une copie de l'arbre.
- Toute décision s'annule, tant qu'aucune preuve nouvelle n'a été ajoutée.
- Si les preuves ont changé depuis l'affichage, rien n'est appliqué et l'utilisateur relit.
- Une contradiction découverte après validation rouvre la fiche. L'individu reste dans l'arbre, signalé.
- Aucune limite de générations. Sans avis de Claude, une personne est un **candidat**, hachuré dans l'arbre ; un acte validé la fait entrer comme les autres. Un rejet remet en cause ce qui en dépend.
- Une modification de l'utilisateur n'est jamais écrasée. Une valeur qu'il a retenue passe avant celle de Claude, puis avant la règle.
- Doutes, choix et justifications restent en local : la version partagée montre la valeur retenue, sans rien en dire.

## Fiches Markdown
Générées dans `fiches/` pour lire dans un éditeur Markdown : actes et individus. On n'y valide rien.

## Accepté si
- Valider un acte place dans l'arbre toutes les personnes qu'il cite ; annuler rend l'état exact d'avant.
- Témoigner pour une personne ne vérifie aucune donnée de ses actes.
- Un frère ou une sœur a sa fiche, mais ne change ni l'éventail, ni les chiffres, ni la carte. Vivant, il n'est pas dans la version partagée.
- Une personne validée arrive dans l'arbre et quitte la liste ; annuler rend l'état exact d'avant.
- Aucune autre page web ne peut lire le site local ni décider.
