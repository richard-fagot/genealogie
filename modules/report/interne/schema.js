import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// Une donnée lue dans un acte, que l'utilisateur ne veut pas sur la fiche. Toujours motivée, toujours réversible ; l'audit garde ce qui est annulé.
declarerSchema(`
CREATE TABLE IF NOT EXISTS donnees_ecartees(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, individu_id TEXT NOT NULL, nature TEXT NOT NULL, valeur TEXT NOT NULL, motif TEXT NOT NULL,
  auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')), le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(acte_id, individu_id, nature, valeur));
-- Un passage corrigé dans la transcription : la donnée qui s'y appuie est à revérifier (L7). Son jugement reste, l'utilisateur le confirme ou le change.
CREATE TABLE IF NOT EXISTS a_reverifier(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, cle TEXT NOT NULL, quoi TEXT NOT NULL, avant TEXT NOT NULL, apres TEXT, auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')),
  le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(acte_id, cle));
`);
