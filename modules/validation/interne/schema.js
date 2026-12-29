import { declarerSchema } from '../../../commun/base.js';
import './audit.js';
// porteur : individu dont la fiche à valider présente l'élément. statut : propose | valide | ecarte.
const suivi = `porteur TEXT NOT NULL REFERENCES individus(id), confiance TEXT NOT NULL CHECK(confiance IN ('prouve','probable','possible','declare')),
  statut TEXT NOT NULL DEFAULT 'propose' CHECK(statut IN ('propose','valide','ecarte')), motif TEXT, note TEXT, origine TEXT`;
declarerSchema(`
CREATE TABLE IF NOT EXISTS individus(id TEXT PRIMARY KEY, nom TEXT, prenoms TEXT, sexe TEXT CHECK(sexe IN ('M','F') OR sexe IS NULL),
  statut TEXT NOT NULL CHECK(statut IN ('en_cours','a_valider','valide','rejete')), signale TEXT, origine TEXT UNIQUE, cree TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS unions(id INTEGER PRIMARY KEY, a TEXT NOT NULL REFERENCES individus(id), b TEXT REFERENCES individus(id), ${suivi});
CREATE TABLE IF NOT EXISTS faits(id INTEGER PRIMARY KEY, individu_id TEXT REFERENCES individus(id), union_id INTEGER REFERENCES unions(id),
  type TEXT NOT NULL, date TEXT, lieu TEXT, valeur TEXT, ${suivi}, CHECK((individu_id IS NULL) <> (union_id IS NULL)));
CREATE TABLE IF NOT EXISTS filiations(id INTEGER PRIMARY KEY, enfant TEXT NOT NULL REFERENCES individus(id), parent TEXT NOT NULL REFERENCES individus(id),
  role TEXT NOT NULL CHECK(role IN ('pere','mere')), nature TEXT NOT NULL DEFAULT 'biologique' CHECK(nature IN ('biologique','reconnaissance','adoption')), ${suivi});
CREATE TABLE IF NOT EXISTS rattachements(id INTEGER PRIMARY KEY, mention_id INTEGER NOT NULL, individu_id TEXT NOT NULL REFERENCES individus(id), ${suivi});
CREATE TABLE IF NOT EXISTS sources(cible TEXT NOT NULL, cible_id INTEGER NOT NULL, acte_id INTEGER, libelle TEXT, CHECK((acte_id IS NULL) <> (libelle IS NULL)));
CREATE INDEX IF NOT EXISTS sources_cible ON sources(cible, cible_id);
CREATE TABLE IF NOT EXISTS dossiers(individu_id TEXT PRIMARY KEY REFERENCES individus(id), nature TEXT NOT NULL CHECK(nature IN ('nouveau','complement','contradiction')),
  avis TEXT, preuves TEXT, doutes TEXT, contradictions TEXT, homonymes TEXT, leve TEXT, version TEXT, ouvert INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY, individu_id TEXT, version TEXT, decision TEXT, commentaire TEXT, appliquee INTEGER, le TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS decisions_avant(decision_id INTEGER PRIMARY KEY REFERENCES decisions(id), etat TEXT NOT NULL, annulee TEXT);
CREATE TABLE IF NOT EXISTS recherches_individus(recherche_id INTEGER NOT NULL, individu_id TEXT NOT NULL REFERENCES individus(id), PRIMARY KEY(recherche_id, individu_id));
CREATE TABLE IF NOT EXISTS recherches_sans_personne(recherche_id INTEGER PRIMARY KEY, raison TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recherches_elements(recherche_id INTEGER NOT NULL, individu_id TEXT NOT NULL REFERENCES individus(id), element TEXT NOT NULL, PRIMARY KEY(recherche_id, individu_id, element));
CREATE TABLE IF NOT EXISTS recherches_sans_element(recherche_id INTEGER PRIMARY KEY, raison TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS verifications(acte_id INTEGER NOT NULL, cle TEXT NOT NULL, valeur TEXT NOT NULL, decision TEXT NOT NULL CHECK(decision IN ('valide','conteste')), le TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(acte_id, cle, valeur));
CREATE TABLE IF NOT EXISTS validations_actes(acte_id INTEGER NOT NULL, cible TEXT NOT NULL, cible_id NOT NULL, avant TEXT NOT NULL, apres TEXT NOT NULL, cles TEXT NOT NULL, le TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(acte_id, cible, cible_id));
CREATE INDEX IF NOT EXISTS validations_cible ON validations_actes(cible, cible_id);
CREATE TABLE IF NOT EXISTS commentaires(id INTEGER PRIMARY KEY, acte_id INTEGER NOT NULL, fil INTEGER REFERENCES commentaires(id), auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')), texte TEXT NOT NULL,
  cle TEXT, debut INTEGER, extrait TEXT, transmis INTEGER NOT NULL DEFAULT 0, regle INTEGER NOT NULL DEFAULT 0, le TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS justifications(id INTEGER PRIMARY KEY, sujet TEXT NOT NULL, individu_id TEXT NOT NULL REFERENCES individus(id), auteur TEXT NOT NULL CHECK(auteur IN ('Utilisateur','Claude')),
  nature TEXT NOT NULL CHECK(nature IN ('justification','choix','saisie','doute','choix_annule','doute_leve')), valeur TEXT, presence TEXT, texte TEXT, le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TRIGGER IF NOT EXISTS justifications_update BEFORE UPDATE ON justifications BEGIN SELECT RAISE(ABORT, 'Une justification ne se modifie pas'); END;
CREATE TRIGGER IF NOT EXISTS justifications_delete BEFORE DELETE ON justifications BEGIN SELECT RAISE(ABORT, 'Une justification ne se supprime pas'); END;
CREATE TABLE IF NOT EXISTS fichiers(chemin TEXT PRIMARY KEY, empreinte TEXT);
CREATE TABLE IF NOT EXISTS noms_fiches(individu_id TEXT PRIMARY KEY, nom TEXT);
`);
