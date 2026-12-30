# 15. Déposer un document depuis une fiche

**But** : l'utilisateur a trouvé un acte lui-même. Il le dépose sur la fiche ; tout le reste se fait seul, jusqu'à la validation, qui reste la sienne.

## Où
Dans « Documents de preuve », en local seulement :
- **carré sans acte** : la zone de dépôt prend la place de l'image ;
- **acte sans image** : l'image s'ajoute à l'acte, qui garde son numéro et sa transcription ;
- **« Déposer un autre document »**, sous la liste : livret, contrat, photo… Claude trouve le type.

Glisser-déposer ou « Ouvrir un fichier ». JPEG, PNG, WebP, TIFF, PDF de 10 pages au plus, 60 Mo par fichier. Plusieurs fichiers = les pages d'un même acte. Provenance facultative, jamais redemandée.

**Un acte déposé se comporte comme un acte trouvé par Claude.** La fiche de la personne ne dit rien de plus : il est dans la liste, à valider.

## Ce qui se fait seul
1. L'image est redressée ou convertie si besoin, l'original gardé.
2. Un Claude séparé lit l'acte : numéro, type, date, lieu, transcription, traduction, seconde lecture, provenance reconnue.
3. Les personnes citées sont rattachées. Parents, conjoints, enfants, frères et sœurs sans fiche entrent comme **candidats**. Les données citent l'acte. La recherche est notée « trouvé », par l'utilisateur.
4. L'acte paraît dans la liste de la fiche, **à valider** : validation habituelle, sur la page de l'acte.
5. L'avis de Claude est gardé dans les commentaires de l'acte (« Avis de Claude »). Il ne se valide pas ; l'utilisateur peut y répondre.
6. Page de registre : les autres actes sont transcrits ensuite, sans rattacher personne.

## Mariage : les deux époux, les deux arbres
- Déposé chez l'un des époux, l'acte est aussitôt chez l'autre : « en lecture », puis à valider. Un seul acte, une seule validation par arbre.
- Les deux époux ont leur fiche dans l'autre arbre (un arbre par époux) : l'acte et son image y passent aussi, à valider là-bas. S'il y est déjà, il n'y reçoit que l'image qui lui manque.
- **Seul l'acte passe, jamais une personne.** Les parents de l'un n'entrent pas dans l'arbre de l'autre.

## Règles
- Le document fait foi : autre type ou autre personne que prévu, il est classé pour ce qu'il est, et l'avis le dit. S'il ne cite pas la personne, une ligne mène à l'acte.
- Image déjà gardée, avec l'acte de cette personne : rien n'est relu. Acte déjà en base : l'image le rejoint.
- Acte dont la cote est déjà notée : l'image la reprend.
- Une transcription existante n'est jamais changée ; un écart devient un doute.
- Personne n'est cité ni créé deux fois : une personne déjà dans l'acte est reconnue. Si quelqu'un de l'arbre lui ressemble, elle reste citée dans l'acte, sans fiche, et c'est signalé. Le document entre toujours.
- Un second père ou une seconde mère n'est jamais écrit : c'est signalé.
- Page fermée, site fermé : rien n'est perdu. Échec : le fichier est gardé, « Réessayer » ou « Retirer ». Rien n'est relancé sans l'utilisateur.
- La page ne se redessine jamais pendant qu'il écrit ou prépare un autre dépôt. S'il regarde un autre acte, celui-là reste ouvert.
- L'image ne sort dans la version partagée que selon les règles de la fiche 06.

## Limites
- Le site local doit être ouvert. HEIC (photo d'iPhone) : à exporter en JPEG.
- Consomme le forfait. Mesuré le 26/12/2026 : 37 000 à 49 000 tokens pour une image ajoutée à un acte, 82 000 pour un acte nouveau et l'autre acte de sa page ; 75 à 95 secondes. Suivi : `./gen televersement bilan`.
