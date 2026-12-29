# 14. Avancement par personne

**But** : voir d'un coup d'œil ce qui est prouvé, ce qui attend l'utilisateur et ce qui reste à chercher.

## Sur la fiche
Deux zones de carrés, sous le nom, dans le site local.
- **Classiques** : naissance, mariage, décès, sur deux lignes, public et religieux. Un second mariage ajoute deux carrés.
- **Approfondis** : militaire, habitation, notaire, cadastre, justice, un carré par document trouvé. Un type sans document garde un carré vide. Un autre document trouvé ajoute le sien. Pas de carré pour les photos.
- Un acte précis attendu peut avoir son propre carré (« Mariage civil, Klein Oschersleben »).

| Couleur | Sens |
|---|---|
| Vert | un acte est validé pour cette personne : tout son bloc est jugé, même si le reste de l'acte attend |
| Orange | un acte est trouvé, pas validé |
| Vert barré | introuvable ou sans objet : rien à chercher ; le motif est écrit |
| Vide | à chercher, cherché sans succès, recherche commencée, en attente, à confirmer |

Un signe et un texte accompagnent toujours la couleur.

- Survol : l'acte, sa date, son lieu, son état, la dernière recherche.
- Clic sur un acte trouvé : il s'affiche dans « Documents de preuve » ; s'il y en a plusieurs, le premier à valider.
- Clic sur un carré barré ou vide : même endroit, avec motif, recherches faites, les gestes de l'utilisateur : introuvable, sans objet (motif obligatoire), confirmer, refuser, remettre à chercher ; et la zone pour déposer un document (fiche 15), même sur un carré barré.
- Page « À valider », onglet « Introuvables » : toutes les propositions de Claude, à confirmer ou refuser.
- « N actes à valider » : tous ceux qui citent la personne, les douteux à part.

## Sur la roue
Un liseré au bord de la case. Orange : un acte classique attend l'utilisateur. Clair : il reste à chercher. **Aucun : terminé**, tous les carrés classiques sont verts ou barrés. Couleurs de branche et hachures ne changent pas.

## Règles
- « Cherché sans succès » ne devient jamais « introuvable » tout seul. Claude propose avec un motif, l'utilisateur confirme.
- Un acte trouvé après coup l'emporte sur « introuvable ».
- Certains carrés barrés sont calculés : pas d'état civil avant 1792 en France et 1796 en Belgique, pas de service militaire pour une femme ou avant 1798, pas de décès pour une personne peut-être en vie.
- **Aucun carré barré n'est définitif.** Un calcul peut se tromper : une femme a pu servir, une personne née il y a moins de 110 ans peut être décédée. « Remettre à chercher » l'emporte sur le calcul, sans motif. Décès et sépulture repartent ensemble quand la raison était « peut-être en vie ». « Sans objet » y revient.
- Chaque recherche dit quel acte de qui elle visait (fiche 01).
- Fratries non suivies. Rien dans la version partagée.

## Accepté si
- La recherche du décès d'un père ne compte pas pour son fils.
- Un acte de 1756 remplit le carré religieux, et le carré public est barré.
- Une proposition de Claude laisse le carré vide jusqu'au clic de l'utilisateur.
- Valider un acte fait passer son carré au vert sans recharger le site.
