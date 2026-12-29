// Base à part : ni l'arbre, ni aucun texte de conversation, de commande ou d'acte.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PROJET } from '../../../commun/base.js';

export const BASE = join(PROJET, 'mesures/consommation.sqlite');
const SQL = `
CREATE TABLE IF NOT EXISTS fichiers(fichier TEXT PRIMARY KEY, position INTEGER NOT NULL DEFAULT 0, taille INTEGER NOT NULL DEFAULT 0, nom TEXT, type TEXT);
CREATE TABLE IF NOT EXISTS requetes(id TEXT PRIMARY KEY, fichier TEXT NOT NULL, rang INTEGER NOT NULL, le TEXT, modele TEXT, entree INTEGER, sortie INTEGER, reflexion INTEGER, cache_lu INTEGER, cache_ecrit INTEGER,
  texte INTEGER NOT NULL DEFAULT 0, autre INTEGER NOT NULL DEFAULT 0, coupure INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS requetes_ordre ON requetes(fichier, rang);
CREATE TABLE IF NOT EXISTS actions(id TEXT PRIMARY KEY, requete TEXT NOT NULL, outil TEXT, type TEXT, longueur INTEGER, recue_par TEXT, resultat INTEGER);
CREATE TABLE IF NOT EXISTS images(action TEXT NOT NULL, n INTEGER NOT NULL, largeur INTEGER, hauteur INTEGER, empreinte TEXT, PRIMARY KEY(action, n));
CREATE TABLE IF NOT EXISTS pages(depot TEXT PRIMARY KEY, action TEXT NOT NULL, agent TEXT, nature TEXT, commune TEXT, cote TEXT, vue TEXT, actes INTEGER);`;
export function ouvrir(fichier = BASE) {
  mkdirSync(dirname(fichier), { recursive: true }); const db = new DatabaseSync(fichier); db.exec('PRAGMA busy_timeout=5000;'); db.exec(SQL); return { db, fichier };
}
