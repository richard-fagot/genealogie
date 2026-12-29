import { declarerSchema } from '../../../commun/base.js';
import { garder } from '../../../commun/porte.js';
import './audit.js';
// Une réponse par donnée cherchée dans un acte, sur une mention, qu'elle soit ou non une personne de l'arbre. Ce que l'acte dit, pas ce qu'on en retient.
declarerSchema(`
CREATE TABLE IF NOT EXISTS donnees_lues(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, mention_id INTEGER NOT NULL, nature TEXT NOT NULL,
  statut TEXT NOT NULL CHECK(statut IN ('lue','incertaine','illisible','lacune','absente','sans_objet')), date TEXT, lieu TEXT, valeur TEXT, passage TEXT, motif TEXT,
  auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')), le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS donnees_lues_acte ON donnees_lues(acte_id);
-- Un lien que l'acte dit entre deux de ses personnes, quand leurs rôles ne suffisent pas à le comprendre.
CREATE TABLE IF NOT EXISTS liens_lus(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, mention_id INTEGER NOT NULL, nature TEXT NOT NULL, vers_id INTEGER NOT NULL,
  auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')), le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(acte_id,mention_id,nature,vers_id));
${['donnees_lues', 'liens_lus'].map((t) => garder(t, [['INSERT'], ['UPDATE'], ['DELETE']])).join('\n')}
`);
