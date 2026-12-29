// Le passé, tiré des tables datées. Rien n'est inventé : ni date, ni auteur. Rejouable : chaque ligne garde son origine.
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET, lecture, transaction } from '../../../commun/base.js';
import { inscrire, rediger, refsDe, tables } from './geste.js';

const LOT = 200, ECART = 5000, heure = (le) => Date.parse(`${le.replace(' ', 'T')}Z`);
/** AAAA-MM-JJ, avec ou sans l'heure ; toute autre écriture n'est pas une date sûre. */
const dater = (le) => /^\d{4}-\d\d-\d\d( \d\d:\d\d:\d\d)?$/.test(le ?? '') ? le : '';

/** Ce que chaque module sait de son passé. Une table absente de cette base n'en a pas. */
async function evenements(a) {
  const d = join(PROJET, 'modules'); for (const m of readdirSync(d)) if (existsSync(join(d, m, 'contrat.js'))) await import(join(d, m, 'contrat.js'));
  const la = new Set(a.db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map((x) => x.name));
  return lecture(a, () => [...tables()].filter(([t, def]) => def.passe && la.has(t)).flatMap(([t, def]) => def.passe(a).map((e) => { const refs = [...new Set([...refsDe(a, e.changements), ...(e.refs ?? [])])]; return { table: t, refs, ...e, refs, le: dater(e.le), origine: e.origine ?? refs[0] }; })));
}
/** Ce que le journal a déjà vu en direct : une ligne de base et ses heures. */
function vecus(a) {
  const m = new Map(); for (const x of a.db.prepare('SELECT le,detail FROM audit WHERE reconstitue=0').iterate()) for (const r of JSON.parse(x.detail).refs) m.set(r, [...(m.get(r) ?? []), heure(x.le)]); return m;
}

/** @returns {Promise<{lignes:number, deja:number, par:Object<string,number>, sansAuteur:number, sansDate:number}>} sans « confirmer » : compte seulement */
export async function reprendre(a, { confirmer = false } = {}) {
  const l = await evenements(a), vus = vecus(a), faites = new Set(a.db.prepare('SELECT origine FROM audit WHERE origine IS NOT NULL').all().map((x) => x.origine)), couverts = new Set(l.flatMap((e) => e.couvre ?? []));
  const vecu = (e) => e.refs.some((r) => vus.get(r)?.some((t) => !e.le || (e.le.length === 10 ? new Date(t).toISOString().startsWith(e.le) : Math.abs(t - heure(e.le)) <= ECART)));
  const neufs = lecture(a, () => l.filter((e) => !faites.has(e.origine) && !couverts.has(e.origine) && !vecu(e)).map((e) => ({ e, dit: rediger(a, e.changements) })).filter((x) => x.dit)).sort((x, y) => x.e.le < y.e.le ? -1 : x.e.le > y.e.le ? 1 : 0);
  // Par lots : pendant une écriture, les autres programmes attendent.
  if (confirmer) for (let i = 0; i < neufs.length; i += LOT) transaction(a, () => { for (const { e, dit } of neufs.slice(i, i + LOT)) inscrire(a, { ...dit, le: e.le, auteur: e.auteur, contexte: e.contexte, agent: e.agent, reconstitue: true, origine: e.origine }); });
  return { lignes: neufs.length, deja: l.length - neufs.length, par: Object.fromEntries([...Map.groupBy(neufs, (x) => x.e.table)].map(([t, x]) => [t, x.length])), sansAuteur: neufs.filter((x) => !x.e.auteur).length, sansDate: neufs.filter((x) => !x.e.le).length };
}
