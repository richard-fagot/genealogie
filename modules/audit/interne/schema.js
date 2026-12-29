import { declarerSchema } from '../../../commun/base.js';
// Une ligne par geste, écrite une fois. le : UTC, vide si inconnue. detail : JSON {changements, consequences, refs}. origine : d'où vient une ligne reconstituée, pour ne pas la doubler.
// audit_cibles : actes et personnes touchés, avec leur nom ce jour-là. audit_fts : tout le contenu, pour la recherche ; il ne garde que l'index.
// REPLACE efface sans déclencher DELETE : les déclencheurs d'insertion le refusent aussi.
const fige = (t, cle) => ['UPDATE', 'DELETE'].map((g) => `CREATE TRIGGER IF NOT EXISTS ${t}_${g.toLowerCase()} BEFORE ${g} ON ${t} BEGIN SELECT RAISE(ABORT, 'Le journal d’audit ne se modifie pas'); END;`).join('\n')
  + `CREATE TRIGGER IF NOT EXISTS ${t}_remplacer BEFORE INSERT ON ${t} WHEN EXISTS(SELECT 1 FROM ${t} WHERE ${cle}) BEGIN SELECT RAISE(ABORT, 'Le journal d’audit ne se modifie pas'); END;`;
declarerSchema(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, le TEXT NOT NULL, auteur TEXT CHECK(auteur IN ('Utilisateur','Claude')), contexte TEXT, agent TEXT, action TEXT NOT NULL, detail TEXT NOT NULL,
  reconstitue INTEGER NOT NULL DEFAULT 0, origine TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS audit_ordre ON audit(le, id);
CREATE TABLE IF NOT EXISTS audit_cibles(audit_id INTEGER NOT NULL REFERENCES audit(id), rang INTEGER NOT NULL, genre TEXT NOT NULL CHECK(genre IN ('acte','individu')), cible TEXT NOT NULL, nom TEXT NOT NULL, PRIMARY KEY(audit_id, rang)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS audit_cibles_cible ON audit_cibles(genre, cible, audit_id);
CREATE VIRTUAL TABLE IF NOT EXISTS audit_fts USING fts5(texte, content='', tokenize="unicode61 remove_diacritics 2");
${fige('audit', 'id=NEW.id OR origine=NEW.origine')}
${fige('audit_cibles', 'audit_id=NEW.audit_id AND rang=NEW.rang')}`);
