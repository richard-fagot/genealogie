# 019. Un acte validé valide les personnes qu'il cite (25/12/2026, demandé par l'utilisateur)

- **Règle** : la généalogie repose sur les actes. Juger juste « Nom et rôle », un lien ou un couple place la personne dans l'arbre, avec ce que l'acte prouve. Remplace « deux jugements séparés » (009) et la limite de deux générations (007).
- **Lien sans acte** vers le descendant : validé avec la personne, il garde sa confiance. Trancher, c'est accepter ce que cela implique. Une date venue d'un arbre en ligne reste proposée.
- **Doute sur l'identité** (rattachement probable ou possible) ou transcription inachevée : l'acte est « candidat », rangé à part jusqu'à ce que l'utilisateur le valide.
- **Trace** (`validations_actes`) : quel acte soutient quoi, et l'état d'avant. Actes et témoignages se superposent ; retirer l'un ne touche pas à l'autre.
- **Claude ne valide toujours rien** : seul un clic de l'utilisateur agit, et seulement sur ce qu'il juge. Une personne rattachée ensuite à un acte validé le fait revenir dans la liste.
- **Témoignage** : personne connue autrement, avec une phrase obligatoire.
- **Fratries** : dans l'arbre et le GEDCOM, absentes de l'éventail ; cherchées seulement pour débloquer un ascendant (026). Calculées à partir des liens, jamais enregistrées.
- **Contrats** : `validation` (`verifier` rend les personnes validées ou retirées ; `lignee`, `fratrieDe`, `racineDe` ajoutés ; `decider` accepte un candidat), `site.lireLot` (`fratrie`). Modules touchés : `site`, `fusion`, `publication`.
- **Écarté** : recalculer le statut à chaque lecture ; une correction de Claude aurait fait sortir une personne sans que l'utilisateur le sache.
