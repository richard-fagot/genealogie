import { declarerSchema } from '../../../commun/base.js';
import { garder } from '../../../commun/porte.js';
import './audit.js';
declarerSchema(`
CREATE TABLE IF NOT EXISTS registres(id INTEGER PRIMARY KEY, site TEXT, depot TEXT, cote TEXT, commune TEXT, commune_plat TEXT,
  type TEXT, debut INTEGER, fin INTEGER, url TEXT, reserve INTEGER DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS registres_lieux(registre_id INTEGER PRIMARY KEY REFERENCES registres(id), pays TEXT, region TEXT, departement TEXT);
CREATE TABLE IF NOT EXISTS vues(id INTEGER PRIMARY KEY, registre_id INTEGER REFERENCES registres(id), numero INTEGER, url TEXT,
  reference TEXT, image TEXT, largeur INTEGER, hauteur INTEGER, date_debut TEXT, date_fin TEXT,
  releve TEXT DEFAULT 'aucun' CHECK(releve IN ('aucun','partiel','complet')), reserve INTEGER DEFAULT 0, note TEXT,
  UNIQUE(registre_id, numero));
CREATE TABLE IF NOT EXISTS actes(id INTEGER PRIMARY KEY, type TEXT NOT NULL, date TEXT, jour_min REAL, jour_max REAL, lieu TEXT, lieu_plat TEXT,
  texte TEXT, lecture TEXT DEFAULT 'partielle' CHECK(lecture IN ('partielle','complete')), doutes TEXT, seconde_lecture TEXT,
  reference TEXT, url TEXT, reserve INTEGER DEFAULT 0, cree TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS actes_vues(acte_id INTEGER REFERENCES actes(id), vue_id INTEGER REFERENCES vues(id), recadrage TEXT, PRIMARY KEY(acte_id, vue_id));
CREATE TABLE IF NOT EXISTS signatures(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL REFERENCES actes(id), vue_id INTEGER NOT NULL REFERENCES vues(id), zone TEXT NOT NULL, image TEXT NOT NULL,
  lu TEXT, role TEXT, mention_id INTEGER REFERENCES mentions(id), confiance TEXT NOT NULL CHECK(confiance IN ('prouve','probable','possible')), raison TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'propose' CHECK(statut IN ('propose','valide','ecarte')), UNIQUE(acte_id, vue_id, zone));
CREATE TABLE IF NOT EXISTS actes_traductions(acte_id INTEGER PRIMARY KEY REFERENCES actes(id), langue TEXT NOT NULL, traduction TEXT, par TEXT);
CREATE TABLE IF NOT EXISTS actes_sans_transcription(acte_id INTEGER PRIMARY KEY REFERENCES actes(id), motif TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS actes_zones(acte_id INTEGER REFERENCES actes(id), vue_id INTEGER REFERENCES vues(id), zone TEXT NOT NULL, PRIMARY KEY(acte_id, vue_id));
CREATE TABLE IF NOT EXISTS actes_sans_localisation(acte_id INTEGER PRIMARY KEY REFERENCES actes(id), motif TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vues_images_retirees(vue_id INTEGER PRIMARY KEY REFERENCES vues(id), empreinte TEXT NOT NULL, le TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS actes_reperes(acte_id INTEGER PRIMARY KEY REFERENCES actes(id), blocs TEXT NOT NULL, passages TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mentions(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL REFERENCES actes(id), role TEXT, nom TEXT, prenoms TEXT,
  sexe TEXT, age TEXT, metier TEXT, lieu TEXT, note TEXT, nom_plat TEXT, nom_phon TEXT, prenoms_plat TEXT);
CREATE INDEX IF NOT EXISTS mentions_phon ON mentions(nom_phon);
CREATE TABLE IF NOT EXISTS recherches(id INTEGER PRIMARY KEY, nom TEXT, nom_phon TEXT, prenoms TEXT, prenoms_plat TEXT, type TEXT, lieu TEXT, lieu_plat TEXT,
  debut INTEGER, fin INTEGER, ou TEXT, ou_plat TEXT, trouve INTEGER, resultat TEXT, faite TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS recherches_suites(recherche_id INTEGER PRIMARY KEY REFERENCES recherches(id),
  issue TEXT NOT NULL CHECK(issue IN ('trouve','absent','lacune','incomplet')), par TEXT);
CREATE TABLE IF NOT EXISTS recherches_registres(recherche_id INTEGER REFERENCES recherches(id), registre_id INTEGER REFERENCES registres(id), vues INTEGER NOT NULL,
  PRIMARY KEY(recherche_id, registre_id));
CREATE TABLE IF NOT EXISTS depots(empreinte TEXT PRIMARY KEY, fichier TEXT, vue_id INTEGER, acte_id INTEGER);
CREATE VIRTUAL TABLE IF NOT EXISTS actes_fts USING fts5(texte, tokenize="unicode61 remove_diacritics 2");
`);
// Un fichier texte de depot/ entre tel quel, comme « document » : il n'y a rien à y relever.
declarerSchema([garder('actes', [['INSERT', "NEW.type<>'document'"], ['UPDATE OF type,date,lieu,texte'], ['DELETE']]), garder('mentions', [['INSERT'], ['UPDATE'], ['DELETE']])].join('\n'));
