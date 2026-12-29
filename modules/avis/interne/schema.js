import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// L'ordre de l'avis contradictoire est tenu par la base : la conclusion à l'aveugle s'écrit une fois, et rien ne se conclut avant elle.
const ajout = (t, nom) => ['UPDATE', 'DELETE'].map((g) => `CREATE TRIGGER IF NOT EXISTS ${t}_${g.toLowerCase()} BEFORE ${g} ON ${t} BEGIN SELECT RAISE(ABORT, '${nom} ne se change ni ne se supprime'); END;`).join('\n');
declarerSchema(`
CREATE TABLE IF NOT EXISTS avis(id INTEGER PRIMARY KEY, sorte TEXT NOT NULL CHECK(sorte IN ('contradictoire','ensemble','reponse')), objet TEXT NOT NULL, acte_id INTEGER, individu_id TEXT, cle TEXT, valeur TEXT, titre TEXT NOT NULL,
  individus TEXT NOT NULL DEFAULT '[]', decision TEXT, etat TEXT NOT NULL CHECK(etat IN ('attente','pret','en_cours','fait','echec','annule')), sur_avis INTEGER REFERENCES avis(id), sur_initiative INTEGER, pieces TEXT,
  aveugle TEXT, aveugle_le TEXT, final TEXT, final_le TEXT, consequences TEXT, erreur TEXT, tokens INTEGER NOT NULL DEFAULT 0, secondes INTEGER NOT NULL DEFAULT 0, le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS avis_objet ON avis(objet);
CREATE TRIGGER IF NOT EXISTS avis_delete BEFORE DELETE ON avis BEGIN SELECT RAISE(ABORT, 'Un avis ne se supprime pas'); END;
CREATE TRIGGER IF NOT EXISTS avis_fige BEFORE UPDATE ON avis WHEN (OLD.aveugle IS NOT NULL AND NEW.aveugle IS NOT OLD.aveugle) OR (OLD.final IS NOT NULL AND (NEW.final IS NOT OLD.final OR NEW.decision IS NOT OLD.decision)) BEGIN SELECT RAISE(ABORT, 'Une conclusion rendue ne se change pas'); END;
CREATE TRIGGER IF NOT EXISTS avis_ordre BEFORE UPDATE ON avis WHEN NEW.sorte='contradictoire' AND NEW.final IS NOT NULL AND OLD.aveugle IS NULL BEGIN SELECT RAISE(ABORT, 'Pas d’avis final avant la conclusion à l’aveugle'); END;
CREATE TABLE IF NOT EXISTS avis_suites(id INTEGER PRIMARY KEY, avis_id INTEGER NOT NULL REFERENCES avis(id), nature TEXT NOT NULL CHECK(nature IN ('maintenu','suivi','repondu','suspens','fait')), auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')), texte TEXT, le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS initiatives(id INTEGER PRIMARY KEY, avis_id INTEGER REFERENCES avis(id), genre TEXT NOT NULL, acte_id INTEGER, individus TEXT NOT NULL DEFAULT '[]', texte TEXT NOT NULL, dit TEXT NOT NULL DEFAULT '[]', deduit TEXT, pieces TEXT NOT NULL,
  reprend INTEGER REFERENCES initiatives(id), nouveau TEXT, le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS initiatives_suites(id INTEGER PRIMARY KEY, initiative_id INTEGER NOT NULL REFERENCES initiatives(id), nature TEXT NOT NULL CHECK(nature IN ('acceptee','refusee','repondu','fait')), auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')), texte TEXT, le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
${ajout('avis_suites', 'Une suite')}
${ajout('initiatives', 'Une initiative')}
${ajout('initiatives_suites', 'Une suite')}
`);
