// La base est hors Git : une copie datée et vérifiée par jour, dans sauvegardes/, à côté de celles de l'arbre.
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET } from '../../../commun/base.js';

export const DOSSIER = join(PROJET, 'sauvegardes');
const NOM = /^consommation-(\d{4}-\d\d)-\d\d\.sqlite$/, GARDEES = 7;
const jour = (d = new Date()) => d.toLocaleDateString('sv-SE');

/** Lève une erreur si la copie est abîmée ou n'est pas une base de consommation. */
function verifier(fichier) {
  let db; try { db = new DatabaseSync(fichier, { readOnly: true }); const r = db.prepare('PRAGMA integrity_check').get(); if (r.integrity_check !== 'ok') throw new Error(r.integrity_check); return db.prepare('SELECT count(*) n FROM requetes').get().n; }
  catch (e) { throw new Error(`Copie inutilisable : ${fichier} (${e.message})`); } finally { db?.close(); }
}
/** Une fois par jour. Garde les 7 dernières et la première de chaque mois ; ne touche à aucun autre fichier. */
export function sauvegarder(base, dossier = DOSSIER, date = jour()) {
  const cible = join(dossier, `consommation-${date}.sqlite`); if (existsSync(cible)) return null;
  mkdirSync(dossier, { recursive: true }); const essai = `${cible}.essai`; rmSync(essai, { force: true });
  base.db.prepare('VACUUM INTO ?').run(essai); verifier(essai); renameSync(essai, cible);
  const copies = readdirSync(dossier).filter((f) => NOM.test(f)).sort(), mois = new Set();
  const premieres = copies.filter((f) => { const m = f.match(NOM)[1]; return !mois.has(m) && mois.add(m); });
  for (const f of copies.slice(0, -GARDEES)) if (!premieres.includes(f)) rmSync(join(dossier, f));
  return cible;
}
/** La base en place est mise de côté, jamais effacée. */
export function restaurer(copie, fichier) {
  if (!copie || !existsSync(copie)) throw new Error('Indique une copie de sauvegardes/consommation-….sqlite');
  const n = verifier(copie); let ancienne = null; if (existsSync(fichier)) { ancienne = fichier.replace(/\.sqlite$/, `-avant-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.sqlite`); renameSync(fichier, ancienne); }
  copyFileSync(copie, fichier); return { n, ancienne };
}
