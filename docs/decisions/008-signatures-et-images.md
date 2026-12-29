# 008. Signatures, et image de chaque acte (24/12/2026, accepté par l'utilisateur)

- **Table `signatures`** dans `memoire` : acte, vue, zone, image, lecture, rôle, mention, confiance, raison, statut. À part, donc aucune décision déjà prise n'est périmée ; une colonne dans `rattachements` en périmait 4 sur 5.
- **Attribution par la mention**, pas par l'individu : détacher la mention déplace la signature. Maire ou témoin non relevé : sans mention.
- **Décision propre à chaque signature**, dans le site seulement, sur la version affichée, annulable. Changer l'attribution la remet à décider.
- **Contrats, ajouts** : `memoire` (`enregistrerSignature`, `lireSignature`, `lireSignatures`, `statuerSignature`, `vues[].signatures` dans `lireActe`) ; `validation` (`signatures`, `deciderSignature`, `versionSignature`, `actesSansImage`) ; `site.lireLot` (`id` sur les mentions).
- **Publication** : une signature ne sort que si elle est acceptée et si son site autorise la diffusion.
- **Images** : un acte utilisé sans image est signalé (fiche, `proposer`, `./gen validation sans-image`), sans bloquer.
