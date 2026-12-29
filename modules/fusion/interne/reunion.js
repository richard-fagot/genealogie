// Réunion calculée : les lots des arbres, lus à travers les équivalences validées. Retirer une équivalence suffit à séparer.
import { lireLot } from '../../site/contrat.js';
import { indexer, controler } from '../../arbre/contrat.js';
import { nomComplet } from '../../validation/contrat.js';
import { lireDate } from '../../../commun/dates.js';
import { naissance, deces } from '../../../commun/vie.js';
import { plat } from '../../../commun/noms.js';
import { arbresDe, ouvrir } from './base.js';

const FORCE = { prouve: 3, probable: 2, possible: 1, declare: 0 }, STATUTS = ['en_cours', 'a_valider', 'valide'];

/** Les lots des arbres, actes renommés « arbre-12 » pour rester uniques. */
export function lireLots(r) {
  return arbresDe(r).map((x) => {
    const a = ouvrir(x), lot = lireLot(a), id = (n) => `${x.nom}-${n}`; a.db.close();
    const src = (l) => { for (const y of l) y.sources = y.sources.map((s) => s.acte ? { acte: id(s.acte) } : { libelle: `${s.libelle} (arbre ${x.nom})` }); };
    for (const i of lot.individus) { src(i.faits); for (const m of i.mentions) m.acte = id(m.acte); }
    src(lot.unions); for (const u of lot.unions) src(u.faits); src(lot.filiations);
    return { ...lot, arbre: x.nom, responsable: x.responsable, actes: new Map([...lot.actes].map(([k, v]) => [id(k), { ...v, id: id(k), reference: [v.reference, `arbre ${x.nom}`].filter(Boolean).join(' ; ') }])) };
  });
}

export const validees = (r) => r.db.prepare("SELECT a,b FROM equivalences WHERE statut='valide' ORDER BY id").all();

/** Chaque identifiant → celui de l'arbre ajouté le premier. */
export function classes(lots, paires) {
  const rang = new Map(); for (const l of lots) for (const i of l.individus) if (!rang.has(i.id)) rang.set(i.id, rang.size);
  const chef = new Map([...rang.keys()].map((k) => [k, k])), racine = (x) => { while (chef.get(x) !== x) x = chef.get(x); return x; };
  for (const { a, b } of paires) if (chef.has(a) && chef.has(b)) { const x = racine(a), y = racine(b); if (x !== y) rang.get(x) < rang.get(y) ? chef.set(y, x) : chef.set(x, y); }
  return new Map([...rang.keys()].map((k) => [k, racine(k)]));
}

const mieux = (x, y) => FORCE[y.confiance] > FORCE[x.confiance] ? y.confiance : x.confiance;
const statutDe = (x, y) => x.statut === 'valide' || y.statut === 'valide' ? 'valide' : x.statut;
function unir(liste, cle, fondre) {
  const m = new Map();
  for (const x of liste) {
    const c = cle(x), y = m.get(c);
    if (!y) { m.set(c, { ...x, sources: [...x.sources] }); continue; }
    const vues = new Set(y.sources.map((s) => JSON.stringify(s)));
    y.sources.push(...x.sources.filter((s) => !vues.has(JSON.stringify(s)))); y.confiance = mieux(y, x); y.statut = statutDe(y, x); fondre?.(y, x);
  }
  return [...m.values()];
}
const faits = (l) => unir(l, (f) => [f.type, JSON.stringify(f.date ? [lireDate(f.date).type, lireDate(f.date).min, lireDate(f.date).max] : null), plat(f.lieu), plat(f.valeur)].join('|'), (y, x) => { if (x.note && x.note !== y.note) y.note = [y.note, x.note].filter(Boolean).join(' ; '); });
const joindre = (lots, champ, canon, f) => { const m = new Map(); for (const l of lots) for (const [id, v] of l[champ]) { const c = canon.get(id); m.set(c, m.has(c) ? f(m.get(c), v) : v); } return m; };

/** @returns {import('../../site/interne/lot.js').Lot} un lot ordinaire : statistiques, roue, publication s'en servent tel quel */
export function reunir(lots, paires) {
  const canon = classes(lots, paires), groupes = new Map();
  for (const l of lots) for (const i of l.individus) groupes.set(canon.get(i.id), [...(groupes.get(canon.get(i.id)) ?? []), i]);
  const individus = [...groupes].map(([id, l]) => {
    const x = l.find((i) => i.id === id), autres = new Map(l.filter((i) => plat(nomComplet(i)) !== plat(nomComplet(x))).map((i) => [plat(nomComplet(i)), i]));
    return {
      ...x, sexe: l.map((i) => i.sexe).find(Boolean) ?? null, statut: STATUTS[Math.max(...l.map((i) => STATUTS.indexOf(i.statut)))], avecActe: l.some((i) => i.avecActe), signale: [...new Set(l.map((i) => i.signale).filter(Boolean))].join(' ; ') || null,
      faits: faits([...l.flatMap((i) => i.faits), ...[...autres.values()].map((i) => ({ type: 'NOM', date: null, lieu: null, valeur: nomComplet(i), confiance: 'declare', statut: 'valide', sources: [{ libelle: 'autre arbre réuni' }] }))]), mentions: l.flatMap((i) => i.mentions),
    };
  });
  const c = (id) => id ? canon.get(id) ?? id : null, uns = lots.flatMap((l) => l.unions).map((u) => ({ ...u, a: c(u.a), b: c(u.b) }));
  const unions = unir(uns, (u) => u.a && u.b ? [u.a, u.b].sort().join('|') : u.id, (y, x) => { y.faits = [...y.faits, ...x.faits]; }).map((u) => ({ ...u, faits: faits(u.faits) }));
  const filiations = unir(lots.flatMap((l) => l.filiations).map((f) => ({ ...f, enfant: c(f.enfant), parent: c(f.parent) })), (f) => [f.enfant, f.parent, f.role, f.nature].join('|'));
  const alias = Object.fromEntries([...canon].filter(([k, v]) => k !== v));
  return {
    // Direct dans un seul des arbres suffit pour être montré.
    fratrie: new Set([...groupes].filter(([, l]) => l.every((i) => lots.some((x) => x.fratrie?.has(i.id)))).map(([id]) => id)),
    nom: 'reunion', individus, unions, filiations, alias, actes: new Map(lots.flatMap((l) => [...l.actes])), lieux: Object.assign({}, ...lots.map((l) => l.lieux)),
    dossiers: joindre(lots, 'dossiers', canon, (x, y) => Object.fromEntries(Object.keys(x).map((k) => [k, [x[k], y[k]].filter(Boolean).join('\n') || null]))), recits: joindre(lots, 'recits', canon, (x, y) => `${x}\n\n${y}`),
    comptes: Object.fromEntries(Object.keys(lots[0]?.comptes ?? { actes: 0, vues: 0 }).map((k) => [k, lots.reduce((s, l) => s + (l.comptes[k] ?? 0), 0)])),
  };
}

const disjoints = (p, q) => p.max < q.min || q.max < p.min;
/** Pourquoi cette réunion est impossible. Liste vide = possible. */
export function conflits(lots, paires, neuve) {
  const canon = classes(lots, [...paires, neuve]), tete = canon.get(neuve.a), dans = lots.flatMap((l) => l.individus.filter((i) => canon.get(i.id) === tete).map((i) => ({ i, arbre: l.arbre }))), r = [];
  const seuls = new Map(dans.map((x) => [x.i.id, x]));
  if (seuls.size < 2) return ['Une des deux personnes n\'existe plus dans les arbres.'];
  const l = [...seuls.values()], nom = (id) => nomComplet(lots.flatMap((x) => x.individus).find((i) => i.id === id) ?? {});
  for (const { i, arbre } of l) if (l.some((y) => y.i.id > i.id && y.arbre === arbre)) r.push(`Deux personnes différentes de l'arbre « ${arbre} » seraient confondues.`);
  if (new Set(l.map((x) => x.i.sexe).filter(Boolean)).size > 1) r.push('Les sexes diffèrent.');
  for (const [mot, f, types] of [['naissance', naissance, ['NAISSANCE', 'BAPTEME']], ['décès', deces, ['DECES', 'INHUMATION']]]) {
    const dates = (x) => x.i.faits.filter((y) => types.includes(y.type)).map((y) => y.date).filter(Boolean).join(', ');
    for (let j = 0; j < l.length; j++) for (let k = j + 1; k < l.length; k++) if (disjoints(f(l[j].i), f(l[k].i))) r.push(`Dates de ${mot} incompatibles : ${dates(l[j])} (${l[j].arbre}) et ${dates(l[k])} (${l[k].arbre}).`);
  }
  for (const role of ['pere', 'mere']) {
    const p = new Set(lots.flatMap((x) => x.filiations).filter((f) => f.role === role && f.nature === 'biologique' && canon.get(f.enfant) === tete).map((f) => canon.get(f.parent)));
    if (p.size > 1) r.push(`${role === 'pere' ? 'Deux pères' : 'Deux mères'} : ${[...p].map(nom).join(' et ')}. Si c'est la même personne, valide d'abord leur fiche.`);
  }
  if (!r.length) {
    // Boucles et incohérences entre générations : seulement celles que cette réunion ferait naître.
    const cle = (x) => `${x.code}|${x.individus.map((y) => canon.get(y)).sort().join()}`, impossibles = (p) => controler(indexer(reunir(lots, p))).filter((x) => x.niveau === 'impossible');
    const avant = new Set(impossibles(paires).map(cle)); for (const x of impossibles([...paires, neuve])) if (!avant.has(cle(x))) r.push(x.message);
  }
  return [...new Set(r)];
}
