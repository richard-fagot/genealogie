import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// Une ligne par passage de Claude sur un acte. avant/apres : pour revenir en arrière. suite : ce que Claude ne peut pas faire seul.
declarerSchema(`CREATE TABLE IF NOT EXISTS relectures(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, fils TEXT NOT NULL, etat TEXT NOT NULL CHECK(etat IN ('fait','echec')),
  avant TEXT, apres TEXT, suite TEXT, suite_faite INTEGER NOT NULL DEFAULT 0, erreur TEXT, tokens INTEGER, secondes INTEGER, le TEXT DEFAULT CURRENT_TIMESTAMP);`);
