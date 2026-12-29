import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// Ce qui est dit d'un acte cherché. element : un de ELEMENTS (validation). avec : le conjoint, pour un mariage. attendu : carré ajouté, avec son libelle et son lieu.
// Une ligne par affirmation ; retiree_le et refusee_le la retirent de la fiche, elle reste en base.
declarerSchema(`CREATE TABLE IF NOT EXISTS elements_declares(id INTEGER PRIMARY KEY, individu_id TEXT NOT NULL REFERENCES individus(id), element TEXT NOT NULL, avec TEXT REFERENCES individus(id), libelle TEXT, lieu TEXT,
  etat TEXT NOT NULL CHECK(etat IN ('introuvable','sans_objet','attente','attendu')), motif TEXT NOT NULL, echeance TEXT, auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')),
  confirmee_le TEXT, refusee_le TEXT, retiree_le TEXT, cree TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE INDEX IF NOT EXISTS elements_declares_individu ON elements_declares(individu_id);
  -- Actes que l’utilisateur remet à chercher : son geste passe avant le « sans objet » calculé.
  CREATE TABLE IF NOT EXISTS elements_remis(id INTEGER PRIMARY KEY, individu_id TEXT NOT NULL REFERENCES individus(id), element TEXT NOT NULL, avec TEXT REFERENCES individus(id), libelle TEXT, cree TEXT DEFAULT CURRENT_TIMESTAMP, annule_le TEXT);
  CREATE INDEX IF NOT EXISTS elements_remis_individu ON elements_remis(individu_id);`);
