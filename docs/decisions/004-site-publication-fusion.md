# 004. Site, publication, fusion (23/12/2026, accepté, à réaliser)

- **Site** : HTML, CSS, JS et SVG sans framework, ouvrable hors ligne. Écarté : React, D3, inutiles pour 2 000 individus.
- **Publication** : WebCrypto, AES-256-GCM, clé dérivée par PBKDF2-SHA-256, mot de passe long généré. Écarté : Argon2, qui demande une bibliothèque dans le navigateur. Vivants et accès réservés retirés avant chiffrement.
- **Fusion** : équivalences dans une base à part, arbres d'origine jamais modifiés. Annuler = retirer les équivalences. Écarté : recopier un arbre dans l'autre, difficile à défaire.
