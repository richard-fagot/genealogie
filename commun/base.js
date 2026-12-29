// Ouverture d'un arbre : un dossier, une base SQLite. Seul fichier qui connaît node:sqlite.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { porteOuverte } from './porte.js';

export const PROJET = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ARBRES = join(PROJET, 'arbres'), schemas = [], fichierReglages = (parent) => join(parent, '.reglages.json');

/** Réglages de cette installation, hors Git. arbre : celui qui s'ouvre sans --arbre ; utilisateur : son prénom, tel qu'il figure dans d'anciennes notes ; verification_ignorer : noms que `publication verifier-depot` laisse passer.
 * @returns {{arbre?:string, utilisateur?:string, verification_ignorer?:string[]}} */
export const lireReglages = (parent = ARBRES) => existsSync(fichierReglages(parent)) ? JSON.parse(readFileSync(fichierReglages(parent), 'utf8')) : {};
export function regler(changements, parent = ARBRES) {
  mkdirSync(parent, { recursive: true }); const r = { ...lireReglages(parent), ...changements }; writeFileSync(fichierReglages(parent), `${JSON.stringify(r, null, 1)}\n`); return r;
}

/** Chaque module déclare ses tables (CREATE … IF NOT EXISTS). */
export function declarerSchema(sql) { schemas.push(sql); }

/** @typedef {{nom:string, dossier:string, db:DatabaseSync}} Arbre */

/** @returns {Arbre} */
export function ouvrirArbre(nom = process.env.GEN_ARBRE || lireReglages().arbre, parent = ARBRES, { ecriture = !process.env.GEN_LECTURE } = {}) {
  if (!nom) throw new Error('Aucun arbre pour l’instant : lance ./gen demarrer');
  if (!/^[\w-]+$/.test(nom)) throw new Error(`Nom d'arbre invalide : ${nom}`);
  const dossier = join(parent, nom);
  if (!existsSync(dossier)) mkdirSync(dossier, { recursive: true });
  // GEN_LECTURE=1 : un agent de recherche consulte, il n'écrit pas.
  const db = new DatabaseSync(join(dossier, 'base.sqlite'), { readOnly: !ecriture });
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.function('porte_ouverte', () => Number(porteOuverte(db)));
  if (ecriture) for (const s of schemas) db.exec(s);
  return { nom, dossier, db };
}

/** Noms des arbres d'un dossier : ceux qui ont une base. Ne crée rien. */
export const listerArbres = (parent = ARBRES) => !existsSync(parent) ? [] : readdirSync(parent, { withFileTypes: true }).filter((d) => d.isDirectory() && /^[\w-]+$/.test(d.name) && existsSync(join(parent, d.name, 'base.sqlite'))).map((d) => d.name).sort();

/** Où l’utilisateur dépose ses fichiers : depot/ pour l'arbre par défaut, depot/<nom>/ pour un autre. Un fichier n'entre ainsi que dans un arbre. */
export const dossierDepot = (arbre, { arbre: parDefaut } = lireReglages()) => arbre.nom === parDefaut ? join(PROJET, 'depot') : join(PROJET, 'depot', arbre.nom);

/** Tout ou rien ; réutilisable à l'intérieur d'une transaction déjà ouverte. */
export function transaction(arbre, faire) {
  if (arbre.db.isTransaction) return faire();
  arbre.db.exec('BEGIN IMMEDIATE');
  try { const r = faire(); arbre.db.exec('COMMIT'); return r; }
  catch (e) { arbre.db.exec('ROLLBACK'); throw e; }
}

/** Beaucoup de petites lectures d'affilée : un seul verrou, donc une vue cohérente, et dix fois plus vite sur un disque partagé. */
export function lecture(arbre, faire) {
  if (arbre.db.isTransaction) return faire();
  arbre.db.exec('BEGIN');
  try { return faire(); } finally { arbre.db.exec('COMMIT'); }
}

/** Insère un objet, renvoie l'identifiant de ligne. Les noms de colonnes viennent du code, jamais des données. */
export function inserer(db, table, objet) {
  const cles = Object.keys(objet);
  const r = db.prepare(`INSERT INTO ${table}(${cles.join(',')}) VALUES(${cles.map(() => '?').join(',')})`)
    .run(...cles.map((c) => valeur(objet[c])));
  return Number(r.lastInsertRowid);
}

export function modifier(db, table, id, objet) {
  const cles = Object.keys(objet).filter((c) => objet[c] !== undefined);
  if (cles.length) db.prepare(`UPDATE ${table} SET ${cles.map((c) => `${c}=?`).join(',')} WHERE id=?`)
    .run(...cles.map((c) => valeur(objet[c])), id);
}

const valeur = (v) => v === undefined ? null : typeof v === 'boolean' ? Number(v) : v;
