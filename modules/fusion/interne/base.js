// Base de la réunion : la liste des arbres et les équivalences. Les arbres d'origine n'y sont jamais écrits.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET, ouvrirArbre } from '../../../commun/base.js';
import { restaurer } from '../../memoire/contrat.js';

export function ouvrirReunion(dossier = join(PROJET, 'fusions', 'commune')) {
  mkdirSync(dossier, { recursive: true });
  const db = new DatabaseSync(join(dossier, 'fusion.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS arbres_reunis(rang INTEGER PRIMARY KEY, nom TEXT NOT NULL UNIQUE, responsable TEXT, parent TEXT NOT NULL, dossier TEXT NOT NULL, ajoute TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS equivalences(id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, statut TEXT NOT NULL CHECK(statut IN('propose','valide','rejete','annule')), score INTEGER, raisons TEXT, version TEXT, commentaire TEXT, decide TEXT);`);
  return { dossier, db };
}
export const arbresDe = (r) => r.db.prepare('SELECT * FROM arbres_reunis ORDER BY rang').all();

/** Ajoute un arbre local (lu sur place) ou une archive reçue ; une archive plus récente remplace la copie précédente. */
export async function ajouterArbre(r, source, { nom, responsable, parent = join(PROJET, 'arbres') } = {}) {
  let cle = nom, dossier;
  if (source.endsWith('.tar')) {
    const copies = join(r.dossier, 'arbres'), neuf = join(copies, `.neuf-${process.pid}`);
    let recu; try { recu = await restaurer(source, neuf); } catch (e) { rmSync(neuf, { recursive: true, force: true }); throw e; }
    cle ??= recu.nom; dossier = recu.nom; parent = join(copies, cle);
    const existant = r.db.prepare('SELECT * FROM arbres_reunis WHERE nom=?').get(cle);
    if (existant && existant.parent !== parent) { rmSync(neuf, { recursive: true }); throw new Error(`« ${cle} » est déjà un arbre de cette machine : ajoute --nom pour distinguer celui-ci`); }
    if (existsSync(parent)) { renameSync(parent, `${neuf}-ancien`); renameSync(neuf, parent); rmSync(`${neuf}-ancien`, { recursive: true }); } else renameSync(neuf, parent);
  } else {
    if (!existsSync(join(parent, source, 'base.sqlite'))) throw new Error(`Arbre « ${source} » introuvable dans ${parent}`);
    cle ??= source; dossier = source;
  }
  if (!/^[\w-]+$/.test(cle)) throw new Error(`Nom d'arbre invalide : ${cle}`);
  r.db.prepare(`INSERT INTO arbres_reunis(nom,responsable,parent,dossier) VALUES(?,?,?,?)
    ON CONFLICT(nom) DO UPDATE SET responsable=coalesce(excluded.responsable,responsable),parent=excluded.parent,dossier=excluded.dossier,ajoute=CURRENT_TIMESTAMP`).run(cle, responsable ?? null, parent, dossier);
  return cle;
}
export const ouvrir = (x) => { if (!existsSync(join(x.parent, x.dossier, 'base.sqlite'))) throw new Error(`Arbre « ${x.nom} » introuvable : ${join(x.parent, x.dossier)}`); return ouvrirArbre(x.dossier, x.parent); };
