import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// Ce que l’utilisateur seul peut faire, hors validations. actes : numéros attendus, en JSON. issue : ce que l’utilisateur répond. close_le : traité par Claude.
declarerSchema(`CREATE TABLE IF NOT EXISTS actions(id INTEGER PRIMARY KEY, genre TEXT NOT NULL CHECK(genre IN ('deposer','demander','repondre','entretenir')), titre TEXT NOT NULL, detail TEXT, actes TEXT NOT NULL DEFAULT '[]', lien TEXT,
  issue TEXT CHECK(issue IN ('fait','impossible')), reponse TEXT, repondu_le TEXT, motif TEXT, close_le TEXT, cree TEXT DEFAULT CURRENT_TIMESTAMP);`);
