# Catalogue des sites

**Aucun site n'est ouvert à Claude au départ.** Pour en ouvrir un, l'utilisateur lit ses conditions, puis lance dans son propre terminal `./gen collecte autoriser <site>` (son code ou son adresse). Il porte la responsabilité de l'usage qu'il en fait. `./gen collecte fermer <site>` retire l'accord.

**Tes propres lignes** (autre site, abonnement, limite plus basse) : `arbres/.sites/sites.md`, hors Git, même tableau. Elles passent avant celles d'ici.

**Modes.** ASSISTÉ : peut être ouvert ; Claude navigue alors dans le Chrome de l'utilisateur, une page à la fois. MANUEL : jamais par Claude ; l'utilisateur consulte et dépose les images dans `depot/`.

**Règles du mode ASSISTÉ** : une action à la fois, au moins 5 secondes entre deux pages, 100 vues par jour et par site au plus, jamais deux fois la même image. Une limite plus basse écrite dans la ligne prime. Téléchargement par le bouton prévu, sinon la meilleure définition que la visionneuse propose.

**Besoin de l'utilisateur** (CAPTCHA, 403, connexion, licence à accepter, achat, page absente) : arrêt, puis un message qui dit **quoi faire, où (adresse exacte, onglet, bouton) et comment**. Attendre sa réponse avant de continuer.

Les remarques sur les conditions datent de décembre 2026 et peuvent avoir changé : elles ne remplacent pas leur lecture.

## France

| Site | Pour quoi | Compte | Mode | À savoir |
|---|---|---|---|---|
| Archives de la Haute-Garonne (AD31), archives.haute-garonne.fr | État civil, paroissiaux, recensements, matricules, notaires | Non ; oui pour l'accès réservé | ASSISTÉ | Protection anti-robot : si Chrome est bloqué, arrêt. Réutilisation libre annoncée depuis 2023. Documents en accès réservé : usage privé, ne jamais publier ces images |
| Archives du Nord (AD59), archivesdepartementales.lenord.fr | État civil, paroissiaux, tables décennales, recensements, matricules, fiches décès | Non | ASSISTÉ | Pas de téléchargement massif ni d'extraction substantielle ; usage non commercial ; citer « Archives départementales du Nord, cote ». Licence de la visionneuse à accepter par l'utilisateur. Des refus 403 ont été vus après une soixantaine de pages dans la journée. Déclarations de succession non vues en ligne : cote dans le répertoire PDF du bureau (série Q, 3 Q), copie par le formulaire de contact |
| Archives de la Somme (AD80), archives.somme.fr | État civil et paroissiaux (arrondissement de Péronne : lacunes de 14-18), protestants | Non | ASSISTÉ | **Croiser l’état civil reconstitué avec les registres paroissiaux, et noter la nature de la source** (original, copie, acte reconstitué, table). Usage personnel non marchand, pas de téléchargement massif, pas de diffusion : **images hors du site partagé**. Arrondissement de Péronne : série 2E, par commune ; les années des titres sont parfois plus larges que le contenu. **Image entière** dans Chrome : `/images/<identifiant de la vue>.jpg`. Notaires (3E) en ligne : Amiens, Ault et Airaines seulement |
| Archives de l’Aveyron (AD12), archives.aveyron.fr | État civil, paroissiaux, recensements | Non pour ces registres | ASSISTÉ | Consultation individuelle et privée. Contrôle anti-robot à l’entrée : l'utilisateur le passe. Page directe : `ark:/11971/<registre>/daogrp/0/<vue>`. Image : « Partage », puis « Télécharger le document original » ; vérifier que le fichier est arrivé avant de changer de page |
| Archives du Pas-de-Calais (AD62), archivespasdecalais.fr | État civil et paroissiaux, matricules | Non | ASSISTÉ | Archives en ligne fermées depuis octobre 2026 (faille de sécurité), sans date de réouverture au 25/12/2026. Salle de lecture à Dainville |
| Archives nationales du monde du travail (ANMT), recherche-anmt.culture.gouv.fr | Dossiers de mineurs et de personnels des mines du Nord-Pas-de-Calais, cheminots | Non | ASSISTÉ | Reproduction publique soumise à autorisation : images hors du site partagé. Recherche par « Nom Prénom » |
| Archives municipales de Douai, archives.ville-douai.fr | État civil récent de Douai | ? | ASSISTÉ | Un refus 403 a été vu à la page d'accueil : l'utilisateur ouvre l'onglet |
| FranceArchives, francearchives.gouv.fr | Trouver un fonds, base de noms | Non | ASSISTÉ | |
| Mémoire des hommes, www.memoiredeshommes.defense.gouv.fr | Morts pour la France, unités, Premier Empire | Non | ASSISTÉ | Réponse lente : attendre 15 s. Retirer le filtre du nom avant d’en chercher un autre. **Soldats 1683-1815** : « Recrutement et parcours individuels », « Faire une recherche dans les annotations » : nom, parents, lieu de naissance, puis l'image du registre. Le filtre par commune ne répond pas : passer par le nom |
| Fichier des décès de l'Insee par matchID, deces.matchid.io | Morts depuis 1970 : date et lieu de naissance, commune et numéro de l'acte de décès | Non | ASSISTÉ | Interface pour les programmes : une question par seconde au plus. Lieux étrangers souvent déformés. Indice, à confirmer sur l'acte |
| Gallica (BnF), gallica.bnf.fr | Presse, annuaires, historiques de régiments | Non | ASSISTÉ | |

## Sites avec compte ou abonnement

| Site | Mode | À savoir |
|---|---|---|
| Geneanet, gw.geneanet.org | MANUEL | Le site peut fermer un compte utilisé avec un outil |
| MyHeritage, www.myheritage.fr | MANUEL | Le site refuse les outils d'IA et peut fermer le compte |
| FamilySearch, www.familysearch.org | ASSISTÉ | Lecture page à page, téléchargement par le bouton du site. Ni script d'extraction ni téléchargement en masse |
| Filae, www.filae.com | ASSISTÉ | Connexion par l'utilisateur, dans l'onglet |
| Ancestry, www.ancestry.fr | ASSISTÉ | 40 vues par jour au plus |

## Étranger

| Site | Pays | Compte | Mode | À savoir |
|---|---|---|---|---|
| Archives de l’État en Belgique (Agatha), agatha.arch.be | Belgique | Images : compte gratuit. Index : non | ASSISTÉ | État civil et paroissiaux numérisés ; « Analyses d’actes » (index de noms). Usage personnel, pas de diffusion : images hors du site partagé ; 100 actes téléchargés par jour au plus. Index = indice, à confirmer sur l’acte. Avant de feuilleter une paroisse, ouvrir ses « Index alphabétiques » (tables de 1883, listées avec les registres) |
| Geneteka (PTG), geneteka.genealodzy.pl | Pologne | Non | ASSISTÉ | Index des registres par région, avec lien vers le scan quand il existe. Usage libre et gratuit pour la généalogie ; copie d'une part substantielle de la base interdite. Index = indice, à confirmer sur l'acte |
| Szukaj w Archiwach (SWA), www.szukajwarchiwach.gov.pl | Pologne | Non | ASSISTÉ | Portail des archives d'État, avec les scans. Contrôle « Je suis un humain » à l'accueil : l'utilisateur seul le passe. Chercher la paroisse dans « Wyszukiwanie akt metrykalnych », puis « Lista jednostek » filtrée par années ; la colonne « Liczba skanów » dit s'il y a des images. Image : la cocher, puis « Pobierz ». Pas en ligne : commander avec la cote |
| Archives d'État de Kielce, kielce.ap.gov.pl | Pologne | Non | ASSISTÉ | Copies de la région de Kielce : commande par courriel, envoyé par l'utilisateur. Formulaire « Zamówienie na wykonanie kopii » dans « Formularze do pobrania » |
| Metryki (Skanoteka), metryki.genealodzy.pl | Pologne | Non | ASSISTÉ | Photos de registres de l'association PTG, complémentaires de Szukaj w Archiwach : **toujours regarder les deux**. Chercher la localité, puis le numéro du fonds, le registre (U naissances, M mariages, Z décès) et l'année ; « SkU » est la table alphabétique de l'année (à ouvrir en premier). Image : bouton « Pobierz zdjęcie » |
| Matricula, data.matricula-online.eu | Allemagne, Autriche, Pologne… : registres catholiques | Non | MANUEL | Le site refuse les agents d'IA et peut bloquer l'accès. Par pays, diocèse, puis paroisse |
| Landesarchiv Sachsen-Anhalt, recherche.landesarchiv.sachsen-anhalt.de | Allemagne : inventaires de Magdebourg | Non | ASSISTÉ | Catalogue, presque sans image. Fiche directe : `/Query/detail.aspx?ID=<n°>` |
