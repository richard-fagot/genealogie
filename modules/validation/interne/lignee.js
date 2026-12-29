// Ascendants directs et fratries, calculés à partir des liens. Rien n'est enregistré.
import './schema.js';
import { dirname } from 'node:path';
import { listerArbres, ouvrirArbre } from '../../../commun/base.js';

/** Racine : la personne sans enfant connu qui a le plus d'ancêtres. */
export function racineDe({ individus, filiations }) {
  const parents = Map.groupBy(filiations, (f) => f.enfant), avecEnfant = new Set(filiations.map((f) => f.parent)); let r = null, max = -1;
  for (const i of individus) if (!avecEnfant.has(i.id)) {
    const vus = new Set([i.id]); for (const x of vus) for (const f of parents.get(x) ?? []) vus.add(f.parent);
    if (vus.size > max || (vus.size === max && i.statut === 'valide' && r.statut !== 'valide')) { max = vus.size; r = i; }
  }
  return (r ?? individus[0])?.id;
}
/** La racine et ses ascendants. */
export function directsDe({ filiations }, racine) {
  const parents = Map.groupBy(filiations, (f) => f.enfant), vus = new Set(racine ? [racine] : []);
  for (const x of vus) for (const f of parents.get(x) ?? []) vus.add(f.parent);
  return vus;
}
/**
 * Fratrie : les autres enfants d'un ascendant direct, et ceux qu'on ne rejoint que par eux.
 * Conjoints d'un ascendant, enfants de la racine et personnes sans lien n'en sont pas.
 * @returns {Set<string>}
 */
export function fratrieDe({ filiations, unions }, racine) {
  const D = directsDe({ filiations }, racine), voisins = new Map(), lier = (x, y) => { if (x && y) for (const [p, q] of [[x, y], [y, x]]) voisins.set(p, [...(voisins.get(p) ?? []), q]); };
  for (const f of filiations) lier(f.enfant, f.parent); for (const u of unions) lier(u.a, u.b);
  const freres = new Set(filiations.filter((f) => f.parent !== racine && D.has(f.parent) && !D.has(f.enfant)).map((f) => f.enfant));
  const proches = new Set(D); for (const x of proches) for (const y of voisins.get(x) ?? []) if (!freres.has(y)) proches.add(y);
  for (const x of freres) for (const y of voisins.get(x) ?? []) if (!proches.has(y)) freres.add(y);
  return freres;
}

const tous = (a, sql) => a.db.prepare(sql).all();
const graphe = (a) => ({ individus: tous(a, "SELECT id,statut,origine FROM individus WHERE statut<>'rejete' ORDER BY cree,rowid"), filiations: tous(a, "SELECT enfant,parent FROM filiations WHERE statut<>'ecarte'"), unions: tous(a, "SELECT a,b FROM unions WHERE statut<>'ecarte'") });
/** La lignée d'un arbre ouvert. */
export function lignee(a) {
  const g = graphe(a), racine = g.individus.find((i) => i.origine === 'famille:1')?.id ?? racineDe(g);
  return { racine, directs: directsDe(g, racine), fratrie: fratrieDe(g, racine) };
}

/** Racines des autres arbres du même dossier : leur ascendance ne s'écrit que chez eux. @returns {Map<string,string>} individu → arbre */
export function racinesAilleurs(a) {
  const parent = dirname(a.dossier), sienne = lignee(a).racine, r = new Map();
  for (const nom of listerArbres(parent)) if (nom !== a.nom) { const b = ouvrirArbre(nom, parent, { ecriture: false }); try { const { racine } = lignee(b); if (racine && racine !== sienne) r.set(racine, nom); } finally { b.db.close(); } }
  return r;
}
