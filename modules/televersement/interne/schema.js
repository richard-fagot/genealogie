import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// Un dépôt = les pages d'un seul acte. etat : attente (à lire), lu (acte écrit), retire. reste : autres actes de la page à transcrire. vu : l’utilisateur a vu où est l'acte.
declarerSchema(`CREATE TABLE IF NOT EXISTS televersements(id INTEGER PRIMARY KEY, individu TEXT NOT NULL, element TEXT, avec TEXT, libelle TEXT, acte_vise INTEGER, provenance TEXT, pages TEXT NOT NULL,
  etat TEXT NOT NULL DEFAULT 'attente' CHECK(etat IN ('attente','lu','retire')), acte_id INTEGER, vues TEXT, reste INTEGER NOT NULL DEFAULT 0, vu INTEGER NOT NULL DEFAULT 0,
  suite TEXT, suite_faite INTEGER NOT NULL DEFAULT 0, erreur TEXT, tokens INTEGER NOT NULL DEFAULT 0, secondes INTEGER NOT NULL DEFAULT 0, le TEXT DEFAULT CURRENT_TIMESTAMP);`);
