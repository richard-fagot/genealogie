// Chiffres de l'onglet 1. Calcul pur : un lot en entrée, un objet en sortie.
import { situer } from '../../carte/contrat.js';
import { indexer, sosa } from '../../arbre/contrat.js';
import { nomComplet } from '../../validation/contrat.js';
import { afficherDate, AN } from '../../../commun/dates.js';
import { naissance, deces, borne } from '../../../commun/vie.js';
import { plat } from '../../../commun/noms.js';
import { etat, solidite } from './lot.js';

const milieu = (p) => (p.min + p.max) / 2;
/** Une date sert aux moyennes si elle est connue à deux ans près. */
const precise = (p) => Number.isFinite(p.min) && Number.isFinite(p.max) && p.max - p.min <= 2 * AN;
const annee = (p) => new Date(milieu(p) * 864e5).getUTCFullYear();
const siecle = (p) => Math.ceil(annee(p) / 100);
const arrondi = (x) => Math.round(x * 10) / 10;
const moyenne = (l) => l.length ? arrondi(l.reduce((s, x) => s + x, 0) / l.length) : null;
/** Années révolues, au calendrier. Un jour de tolérance quand une des dates n'est pas au jour près. */
function revolus(p, q) {
  const flou = p.min !== p.max || q.min !== q.max, a = new Date(Math.floor(milieu(p)) * 864e5), b = new Date((Math.floor(milieu(q)) + (flou ? 1 : 0)) * 864e5);
  return b.getUTCFullYear() - a.getUTCFullYear() - (b.getUTCMonth() * 100 + b.getUTCDate() < a.getUTCMonth() * 100 + a.getUTCDate() ? 1 : 0);
}

function frequents(valeurs, n = 10) {
  const g = new Map();
  for (const v of valeurs) if (v) { const c = plat(v), x = g.get(c) ?? { nom: v, n: 0 }; x.n++; g.set(c, x); }
  return [...g.values()].sort((x, y) => y.n - x.n || x.nom.localeCompare(y.nom, 'fr')).slice(0, n);
}

export function distance([a, b], [c, d]) {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(x)));
}

export function statistiques(lot, racine) {
  const arbre = indexer(lot), { index } = arbre, nom = (id) => ({ id, nom: nomComplet(index.get(id)) });
  const N = new Map(lot.individus.map((i) => [i.id, naissance(i)])), D = new Map(lot.individus.map((i) => [i.id, deces(i)]));
  // Les cases anonymes d'un site publié relient les branches, mais ne comptent pas.
  const connus = lot.individus.filter((i) => !i.masque);
  const s = {
    total: connus.length, hommes: lot.individus.filter((i) => i.sexe === 'M').length, femmes: lot.individus.filter((i) => i.sexe === 'F').length,
    statuts: Object.fromEntries(['valide', 'a_valider', 'en_cours', 'sans_acte', 'a_revoir'].map((x) => [x, connus.filter((i) => etat(i) === x).length])),
  };

  // Ascendance de la racine. Un ancêtre est prouvé quand chaque lien jusqu'à lui l'est.
  const numeros = racine && index.has(racine) ? sosa(arbre, racine) : new Map(), gen = (n) => n.toString(2).length;
  const parNumero = new Map([...numeros].flatMap(([id, l]) => l.map((n) => [n, id])));
  const lien = (enfant, parent) => Math.max(...(arbre.parentsDe.get(enfant) ?? []).filter((f) => f.parent === parent).map(solidite));
  const force = (n) => { let f = 3; for (; n > 1n; n /= 2n) f = Math.min(f, lien(parNumero.get(n / 2n), parNumero.get(n))); return f; };
  const cases = [...parNumero].filter(([n]) => n > 1n).map(([n, id]) => ({ id, g: gen(n), prouve: force(n) === 3 }));
  const lointain = (l) => {
    const dates = l.filter((x) => Number.isFinite(N.get(x.id).min)).sort((x, y) => milieu(N.get(x.id)) - milieu(N.get(y.id)))[0];
    const g = [...l].sort((x, y) => y.g - x.g)[0];
    return { date: dates ? { ...nom(dates.id), date: afficherDate(index.get(dates.id).faits.find((f) => f.type === 'NAISSANCE')?.date) } : null, generation: g ? { ...nom(g.id), g: g.g } : null };
  };
  s.racine = numeros.size ? nom(racine) : null;
  s.lointain = { prouve: lointain(cases.filter((c) => c.prouve)), suppose: lointain(cases) };
  const profondeur = Math.max(1, ...cases.map((c) => c.g));
  s.generations = Array.from({ length: Math.max(0, profondeur - 1) }, (_, k) => ({ g: k + 2, trouves: cases.filter((c) => c.g === k + 2).length, possibles: 2 ** (k + 1) }));
  s.communs = [...numeros].filter(([, l]) => l.length > 1).map(([id, l]) => ({ ...nom(id), numeros: l.map(String) }));

  // Âges et fratries, par siècle.
  const S = new Map(), ranger = (c, cle, v) => { const x = S.get(c) ?? { siecle: c, mariageH: [], mariageF: [], deces: [], enfants: [] }; x[cle].push(v); S.set(c, x); };
  const mariages = lot.unions.map((u) => ({ u, d: borne(u.faits.find((f) => f.type === 'MARIAGE' && f.date)) })).filter((m) => precise(m.d)).sort((x, y) => x.d.min - y.d.min);
  const maries = new Set();
  for (const { u, d } of mariages) for (const id of [u.a, u.b]) if (id && !maries.has(id)) {
    maries.add(id);
    const i = index.get(id); if (i?.sexe && precise(N.get(id))) ranger(siecle(d), i.sexe === 'M' ? 'mariageH' : 'mariageF', (milieu(d) - milieu(N.get(id))) / AN);
  }
  const vies = [];
  for (const i of lot.individus) if (precise(N.get(i.id)) && precise(D.get(i.id))) {
    const age = (milieu(D.get(i.id)) - milieu(N.get(i.id))) / AN; ranger(siecle(D.get(i.id)), 'deces', age); vies.push({ ...nom(i.id), ans: revolus(N.get(i.id), D.get(i.id)) });
  }
  // Fratrie = enfants d'un même couple ; un parent inconnu compte comme un couple à part.
  const couples = new Map();
  for (const [enfant, l] of arbre.parentsDe) {
    const p = l.filter((f) => f.nature !== 'adoption'), par = (r) => p.find((f) => f.role === r)?.parent;
    if (p.length) { const c = `${par('pere') ?? ''}|${par('mere') ?? ''}`; couples.set(c, [...(couples.get(c) ?? []), enfant]); }
  }
  for (const e of couples.values()) { const d = e.map((x) => N.get(x)).filter(precise).sort((x, y) => x.min - y.min)[0]; if (d) ranger(siecle(d), 'enfants', e.length); }
  s.siecles = [...S.values()].sort((x, y) => x.siecle - y.siecle).map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Array.isArray(v) ? { moyenne: moyenne(v), n: v.length } : v])));

  const faits = lot.individus.flatMap((i) => i.faits), metiers = lot.individus.flatMap((i) => [...new Set(i.faits.filter((f) => f.type === 'METIER').map((f) => f.valeur))]);
  s.noms = frequents(lot.individus.map((i) => i.nom)); s.prenoms = frequents(lot.individus.map((i) => i.prenoms?.split(/\s+/)[0]));
  s.metiers = frequents(metiers); s.lieux = frequents([...faits, ...lot.unions.flatMap((u) => u.faits)].map((f) => f.lieu));

  // Distance entre naissance et décès.
  const km = [], lieuDe = (i, t) => i.faits.find((f) => f.type === t && f.lieu)?.lieu;
  for (const i of lot.individus) { const p = situer(lot.lieux, lieuDe(i, 'NAISSANCE')), q = situer(lot.lieux, lieuDe(i, 'DECES')); if (p && q) km.push({ ...nom(i.id), km: distance(p, q) }); }
  s.distance = { moyenne: moyenne(km.map((x) => x.km)), n: km.length, max: km.sort((x, y) => y.km - x.km)[0] ?? null };

  // Records.
  const durees = mariages.flatMap(({ u, d }) => {
    if (!u.a || !u.b) return [];
    const divorce = u.faits.find((f) => f.type === 'DIVORCE'), fins = [D.get(u.a), D.get(u.b), divorce ? borne(divorce) : null].filter(Boolean);
    // Tant qu'un décès manque, la fin du mariage est inconnue.
    if (!fins.every(precise)) return [];
    return [{ a: nom(u.a), b: nom(u.b), ans: revolus(d, fins.sort((x, y) => milieu(x) - milieu(y))[0]) }];
  });
  const fratrie = [...couples].sort((x, y) => y[1].length - x[1].length)[0];
  s.records = {
    vie: vies.sort((x, y) => y.ans - x.ans)[0] ?? null, mariage: durees.sort((x, y) => y.ans - x.ans)[0] ?? null,
    fratrie: fratrie && fratrie[1].length > 1 ? { n: fratrie[1].length, parents: fratrie[0].split('|').filter(Boolean).map(nom) } : null,
  };

  const elements = [...faits, ...lot.unions.flatMap((u) => u.faits), ...lot.filiations];
  s.avancement = {
    actes: lot.comptes.actes, vues: lot.comptes.vues,
    sourceUnique: elements.filter((f) => f.sources.length === 1).length, elements: elements.length,
    bloquees: [...numeros.keys()].filter((id) => !(arbre.parentsDe.get(id) ?? []).length).map(nom),
  };
  return s;
}

/** Racine par défaut : la personne sans enfant connu qui a le plus d'ancêtres. */
export function racineParDefaut(lot) {
  const arbre = indexer(lot); let r = null, max = -1;
  for (const i of lot.individus) if (!arbre.enfantsDe.has(i.id)) {
    const vus = new Set([i.id]), file = [i.id];
    while (file.length) for (const f of arbre.parentsDe.get(file.pop()) ?? []) if (!vus.has(f.parent)) { vus.add(f.parent); file.push(f.parent); }
    if (vus.size > max || (vus.size === max && i.statut === 'valide' && r.statut !== 'valide')) { max = vus.size; r = i; }
  }
  return (r ?? lot.individus[0])?.id;
}
