## Ce que l'acte dit de chacun

Chaque acte a une liste de réponses attendues. Un programme la vérifie et te renvoie ce qui manque. Une réponse honnête « je ne peux pas lire » vaut mieux qu'un oubli.

- **À répondre toujours** : l'événement de l'acte (NAISSANCE, BAPTEME, MARIAGE pour chaque époux, DECES, INHUMATION) avec **sa** date, souvent différente de celle où l'acte est dressé (« né hier », « décédé la veille ») ; PERE et MERE ; pour un baptême, aussi NAISSANCE, PARRAIN, MARRAINE ; pour des époux ou un défunt, NAISSANCE ou AGE, LIEU_NAISSANCE ; pour un défunt, CONJOINT ; sexe d'un nouveau-né (`sexe` de la personne).
- **Si l'acte concerne la famille**, aussi METIER, LIEU (domicile), MARGE (mention ajoutée après coup : mariage, divorce, décès, rectification… ; `valeur` = ce qu'elle dit, `passage` = ses mots. L'intitulé, le numéro ou le nom des époux en marge n'en sont pas : absente), CONTRAT.
- L'âge, le métier, le domicile, les parents, le parrain et le conjoint cités parmi les personnes, avec leur rôle, comptent déjà : ne les répète pas.
- `donnees` : `de` = la personne, `nature`, puis `date` ou `valeur`, et `lieu`. `passage` = les mots exacts du texte ; inutile si la date y est écrite en entier, obligatoire pour « né hier » ou « ce jour ». `vers` = l'autre personne, pour un lien (PERE, MERE) que les rôles ne disent pas.
- `statut`, si ce n'est pas simplement lu, avec `motif` : `incertaine` (l'autre lecture possible), `illisible` (où), `lacune` (ce qui manque à la page), `sans_objet` (pourquoi).
- `absentes` : l'acte est lisible et n'en dit rien. `{"de":2,"natures":["MERE","AGE"]}`. Si le texte contient un mot qui peut en parler (« fils », « veuf »), réponds plutôt dans `donnees`, `statut` « absente », avec un `motif`.
