// Reconnaître un registre : même site et même cote. Jamais par son adresse web, que certains sites donnent à tous (décision 039).
import './schema.js';
import { inserer, modifier } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { plat } from '../../../commun/noms.js';
import { sauvegarder } from './sauvegarde.js';

const LIEUX = ['pays', 'region', 'departement'], CHAMPS = ['site', 'depot', 'cote', 'commune', 'type', 'debut', 'fin', 'url', 'reserve', 'note'];
/** Un registre avec son pays, sa région et son département : à mettre à la place de la table dans une requête. */
export const REGISTRES = '(SELECT g.*,l.pays,l.region,l.departement FROM registres g LEFT JOIN registres_lieux l ON l.registre_id=g.id)';
const tous = (a) => a.db.prepare(`SELECT * FROM ${REGISTRES} ORDER BY id`).all();
const lire = (a, id) => { const g = a.db.prepare(`SELECT * FROM ${REGISTRES} WHERE id=?`).get(id); if (!g) throw new Error(`Registre ${id} inconnu`); return g; };
const vide = (v) => v == null || v === '';

/** « V4E 12 » et « v4e12 » sont la même cote ; « 1 23 » et « 12 3 » non. */
const cote = (c) => String(c ?? '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/(?<=\d) (?=\p{L})|(?<=\p{L}) (?=\d)/gu, '');
const mots = (t) => plat(t).split(' ').filter(Boolean).map((m) => m.replace(/s$/, ''));
/** « mariages » et « mariages, table » se complètent ; « mariages » et « naissances » se contredisent. */
const contredit = (x, y) => { const m = mots(x), n = mots(y); return m.length > 0 && n.length > 0 && !m.every((k) => n.includes(k)) && !n.every((k) => m.includes(k)); };
const disjoints = (g, r) => { const [d, f, e, h] = [g.debut ?? g.fin, g.fin ?? g.debut, r.debut ?? r.fin, r.fin ?? r.debut].map((n) => vide(n) ? null : +n); return d != null && e != null && (f < e || h < d); };
const ecarts = (g, r) => [contredit(g.commune, r.commune) && 'commune', contredit(g.type, r.type) && 'type', disjoints(g, r) && 'années'].filter(Boolean);
/** null : l'un dit le site, l'autre le dépôt, on ne peut pas comparer. */
const memeSite = (g, r) => !vide(g.site) && !vide(r.site) ? plat(g.site) === plat(r.site) : !vide(g.depot) && !vide(r.depot) ? plat(g.depot) === plat(r.depot) : [g.site, g.depot, r.site, r.depot].every(vide) ? true : null;
const memeDescription = (g, r) => !vide(r.commune) && plat(g.commune) === plat(r.commune) && plat(g.type) === plat(r.type) && (g.debut ?? null) === (r.debut ?? null) && (g.fin ?? null) === (r.fin ?? null);
const decrire = (g) => `R${g.id} (${[g.site ?? g.depot, g.commune, g.type, [g.debut, g.fin].filter((n) => n != null).join('-'), g.cote ? `cote ${g.cote}` : 'sans cote'].filter(Boolean).join(', ')})`;

/**
 * Le registre déjà connu que décrit r. Refuse de choisir quand la cote est la même et que le reste se contredit.
 * @param {{id?:number, distinct_de?:number[], si_doute?:'autre'}} r id : c'est lui ; distinct_de : ce n'est pas ceux-là ; si_doute « autre » : un doute fait un registre à part, au lieu d'un refus
 * @returns {number|null}
 */
export function trouverRegistre(a, r) {
  if (r.id) return lire(a, r.id).id;
  const sauf = new Set([r.distinct_de ?? []].flat().map((n) => lire(a, n).id)), surs = [], doutes = [];
  for (const g of tous(a)) {
    if (sauf.has(g.id)) continue;
    const site = memeSite(g, r); if (site === false) continue;
    if (!vide(g.cote) && !vide(r.cote)) {
      if (cote(g.cote) !== cote(r.cote)) continue;
      const e = ecarts(g, r);
      if (site && !e.length) surs.push(g); else if (site) doutes.push([g, `même cote, mais ${e.join(', ')} différent`]); else if (!e.length) doutes.push([g, 'même cote, mais l’un dit son site et l’autre son dépôt']);
    } else if (site && memeDescription(g, r)) { if (vide(g.cote) && vide(r.cote)) surs.push(g); else doutes.push([g, 'même description, mais l’un des deux est sans cote']); }
  }
  if (surs.length > 1) { const exacts = surs.filter((g) => memeDescription(g, r)); if (exacts.length === 1) return exacts[0].id; doutes.unshift(...surs.map((g) => [g, 'lui aussi possible'])); }
  else if (surs.length) return surs[0].id;
  if (!doutes.length || r.si_doute === 'autre') return null;
  throw new Error(`Registre à trancher : ${doutes.map(([g, m]) => `${decrire(g)}, ${m}`).join(' ; ')}. Le même : ajoute « id » au registre. Un autre : ajoute « distinct_de »:[${doutes.map(([g]) => g.id).join(',')}]`);
}

function poserLieu(a, id, r) {
  const l = Object.fromEntries(LIEUX.filter((c) => r[c] !== undefined).map((c) => [c, r[c]])); if (!Object.keys(l).length) return;
  a.db.prepare('INSERT OR IGNORE INTO registres_lieux(registre_id) VALUES(?)').run(id);
  a.db.prepare(`UPDATE registres_lieux SET ${Object.keys(l).map((c) => `${c}=?`)} WHERE registre_id=?`).run(...Object.values(l), id);
}
/** Crée un registre, ou complète celui qui est reconnu : seuls ses champs vides se remplissent. Corriger une valeur demande son id, sans « completer ». */
export function enregistrerRegistre(a, r) {
  return geste(a, () => {
    const connu = trouverRegistre(a, r); let o = Object.fromEntries([...CHAMPS, ...LIEUX].filter((c) => r[c] !== undefined).map((c) => [c, r[c]]));
    if (connu && (!r.id || r.completer)) {
      const g = lire(a, connu); o = Object.fromEntries(Object.entries(o).filter(([c, v]) => !vide(v) && (vide(g[c]) || (c === 'reserve' && v))));
      if (r.note && !g.note?.includes(r.note)) o.note = [g.note, r.note].filter(Boolean).join(' ; ');
    }
    if (o.commune !== undefined) o.commune_plat = plat(o.commune);
    const { pays, region, departement, ...reste } = o; let id = connu;
    if (id) modifier(a.db, 'registres', id, reste); else id = inserer(a.db, 'registres', reste);
    poserLieu(a, id, { pays, region, departement }); return id;
  });
}
/** Ce qui était demandé et que la base dit autrement : une valeur connue ne se remplace pas en silence. */
export const gardes = (ligne, demande) => Object.keys(demande).filter((c) => c in ligne && !['id', 'note', 'reserve', 'releve'].includes(c) && !vide(demande[c]) && String(ligne[c]) !== String(demande[c]));
export const registreGarde = (a, id, r) => gardes(lire(a, id), r);

/** Une image de depot/ n'a pas de vraie cote : celle qu'on lui écrit redit son type et ses années. */
export const coteDuDepot = ({ type, debut, fin }) => `${type} ${debut}-${fin}`;
/** Ce qui reste à compléter ou à trancher. Lecture seule. */
export function controlerRegistres(a) {
  const l = tous(a), groupes = [], reels = l.filter((g) => !vide(g.cote) && g.cote !== coteDuDepot(g));
  for (const g of reels) { const x = groupes.find(([y]) => cote(y.cote) === cote(g.cote) && memeSite(y, g) !== false); if (x) x.push(g); else groupes.push([g]); }
  const lieux = Map.groupBy(l.filter((g) => !vide(g.commune) && LIEUX.some((c) => vide(g[c]))), (g) => JSON.stringify([g.site ?? null, g.commune]));
  return { total: l.length, sansCote: l.filter((g) => vide(g.cote)).map(decrire), memeCote: groupes.filter((x) => x.length > 1).map((x) => x.map(decrire)),
    lieux: [...lieux].map(([k, x]) => { const [site, commune] = JSON.parse(k); return { ...(site && { site }), commune, registres: x.map((g) => g.id), ...Object.fromEntries(LIEUX.map((c) => [c, x.find((g) => !vide(g[c]))?.[c] ?? null])) }; }) };
}
/**
 * Pose pays, région et département sur les registres de chaque commune, après une sauvegarde. Rien de déjà écrit ne change.
 * @param {{site?:string, commune:string, pays?:string, region?:string, departement?:string}[]} liste
 */
export async function situerRegistres(a, liste, dossier) {
  if (!Array.isArray(liste) || !liste.length) throw new Error('Attendu : une liste [{"site","commune","pays","region","departement"}]');
  const l = tous(a), vus = new Set(), plan = [];
  for (const x of liste) {
    if (vide(x.commune)) throw new Error('Chaque ligne demande sa « commune »');
    const siens = l.filter((g) => plat(g.commune) === plat(x.commune) && (vide(x.site) || plat(g.site) === plat(x.site))); if (!siens.length) throw new Error(`Aucun registre pour ${[x.site, x.commune].filter(Boolean).join(', ')}`);
    for (const g of siens) { if (vus.has(g.id)) throw new Error(`R${g.id} (${x.commune}) est visé deux fois : précise le « site »`); vus.add(g.id); plan.push([g.id, Object.fromEntries(LIEUX.filter((c) => !vide(x[c]) && vide(g[c])).map((c) => [c, x[c]]))]); }
  }
  const utiles = plan.filter(([, o]) => Object.keys(o).length); if (!utiles.length) return { archive: null, completes: 0 };
  const { archive } = await sauvegarder(a, dossier);
  geste(a, () => { for (const [id, o] of utiles) enregistrerRegistre(a, { id, completer: true, ...o }); });
  return { archive, completes: utiles.length };
}
