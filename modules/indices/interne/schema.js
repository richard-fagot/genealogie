import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// Ce qu'on a raconté à l’utilisateur sur une personne. temoin : de qui il le tient. issue, suite, actes : ce que Claude en a fait. efface_le : retiré de la fiche, gardé en base.
declarerSchema(`CREATE TABLE IF NOT EXISTS indices(id INTEGER PRIMARY KEY, individu_id TEXT NOT NULL REFERENCES individus(id), texte TEXT NOT NULL, temoin TEXT,
  issue TEXT CHECK(issue IN ('confirme','dementi','introuvable')), suite TEXT, actes TEXT NOT NULL DEFAULT '[]', suivi_le TEXT, efface_le TEXT, cree TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE INDEX IF NOT EXISTS indices_individu ON indices(individu_id);`);
