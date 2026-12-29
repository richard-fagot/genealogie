# relecture (fiche 11)

Rôle : dès que l'utilisateur transmet un commentaire dans le site, un Claude séparé relit l'acte, corrige et répond. La conversation principale n'est ni interrompue ni consultée.

- **Entrée** : fils en attente (`validation.informations`), acte, personnes liées, images recadrées.
- **Sortie** : réponse dans le fil, correction de l'acte commenté, ligne dans `relectures` (avant, après, suite, tokens).
- **Contrat** : `surveiller(arbre, {executer, fini})` → `prevenir(acte)`, `rattraper()`, `etat(acte)`, `attendre()`, `fermer()`.
- **Commandes** : `./gen relecture bilan | traiter | fait <n°> | zoom <vue> <g,h,l,h>`.
- **Tests** : `node --test modules/relecture` (faux Claude, aucun token).

## Fichiers (`interne/`)
`dossier.js` ce que Claude reçoit ; `claude.js` lancement et droits ; `appliquer.js` écriture, tout ou rien ; `surveiller.js` file, un acte à la fois ; `../consigne.md` ce qu'on lui demande.

## Pièges
- Claude ne peut **rien écrire** : `GEN_LECTURE=1`, commandes de lecture seulement, ni web ni Chrome. Il rend des données (`FORME`), `appliquer.js` contrôle et écrit. Ne pas lui donner de commande d'écriture.
- Il ne touche qu'à l'acte commenté. Personne, lien, recherche : dans `suite`, à traiter par la session principale (`bilan`, puis `fait`).
- Acte modifié pendant la relecture : recommencé, trois fois au plus. Message arrivé entre-temps : relu au tour suivant.
- Rien n'est gardé en mémoire d'important : ce qui attend est dans la base, repris à l'ouverture du site. Site fermé = pas de relecture.
- Un échec (limite du forfait, réseau) n'est pas réessayé seul : bouton « Réessayer », ou réouverture du site.
- Ses tokens sont comptés dans `consommation` comme session principale ; le détail par relecture est dans `bilan`.
- Tout ce que la relecture écrit est signé « Claude, relecture » dans l'audit, même réveillée par un clic de l'utilisateur ; un seul geste, une seule ligne.
