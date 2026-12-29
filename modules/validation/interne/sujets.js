// À qui est chaque acte, et entre quelles dates chacun a vécu. Calcul pur sur { individus, unions, filiations, actes }.
import { AN, lireDate } from '../../../commun/dates.js';
import { bornesVie, naissance, borne } from '../../../commun/vie.js';
const GENRE = { naissance: 'naissance', table_naissance: 'naissance', table_naissances: 'naissance', mariage: 'mariage', table_mariage: 'mariage', table_mariages: 'mariage', deces: 'deces', table_deces: 'deces',
  bapteme: 'bapteme', mariage_religieux: 'mariage_religieux', sepulture: 'sepulture', tombe: 'sepulture' };
const AUTRES = [[/^recensement|domicil/, 'habitation'], [/milit|matricule|soldat|conscri|guerre/, 'militaire'], [/cadastr/, 'cadastre'], [/justice|jugement|tribunal|divorce/, 'justice'], [/nota|contrat|testament|succession|inventaire/, 'notaire']];
export const genre = (t) => GENRE[t] ?? AUTRES.find(([r]) => r.test(t))?.[1] ?? 'autre';
const FAITS = { NAISSANCE: ['naissance', 'bapteme'], BAPTEME: ['naissance', 'bapteme'], DECES: ['deces', 'sepulture'], INHUMATION: ['deces', 'sepulture'], MARIAGE: ['mariage', 'mariage_religieux'], CONTRAT: ['notaire'], DIVORCE: ['justice', 'mariage'] };

const ROLES = { naissance: /^(enfant|fils|fille)/, bapteme: /^(enfant|fils|fille)/, deces: /^defunt/, sepulture: /^defunt/, mariage: /^(epou[xs]|conjoint(?! prec))/, mariage_religieux: /^(epou[xs]|conjoint(?! prec))/ };

/**
 * À qui est chaque acte : « naissance de », « mariage de »… Le rôle dans l'acte d'abord ; à défaut, le fait daté comme l'acte.
 * Un acte cité pour l'âge d'un parent n'est pas l'acte de naissance de ce parent.
 * Un mariage est l'acte des deux époux : si un seul y est rattaché, l'union datée comme l'acte donne l'autre.
 * @returns {Map<string, string[]>} acte → individus
 */
export function sujets(lot) {
  const roles = new Map(), faits = new Map(), ajouter = (m, acte, x) => { if (!m.has(acte)) m.set(acte, []); m.get(acte).push(x); };
  for (const i of lot.individus) for (const m of i.mentions ?? []) if (ROLES[genre(lot.actes.get(m.acte)?.type ?? '')]?.test(m.role ?? '')) ajouter(roles, m.acte, i.id);
  const lire = (f, ids) => { const d = f.date && lireDate(f.date); for (const s of f.sources) if (s.acte && FAITS[f.type]?.includes(genre(lot.actes.get(s.acte)?.type ?? ''))) for (const id of ids) if (id) ajouter(faits, s.acte, { id, d, avec: ids.find((y) => y && y !== id) }); };
  for (const u of lot.unions) for (const f of u.faits) lire(f, [u.a, u.b]);
  for (const i of lot.individus) for (const f of i.faits) lire(f, [i.id]);
  const r = new Map();
  for (const x of lot.actes.values()) {
    const d = x.date && lireDate(x.date), l = faits.get(x.id) ?? [], proches = d ? l.filter((f) => f.d && f.d.type === 'simple' && f.d.min <= d.max + 31 && f.d.max >= d.min - 31) : [];
    const seul = new Set(l.map((f) => f.id)).size === 1 || /^mariage/.test(genre(x.type)) ? l : [];
    // Sans date sur l'acte, deux faits possibles : rien ne tranche, on ne devine pas.
    const siens = roles.get(x.id), conjoints = siens && /^mariage/.test(genre(x.type)) ? proches.filter((f) => siens.includes(f.avec)).map((f) => f.id) : [];
    r.set(x.id, [...new Set(siens ? [...siens, ...conjoints] : (d && l.some((f) => f.d) ? proches : seul).map((f) => f.id))]);
  }
  // Acte de naissance qui ne prouve encore que la filiation : c'est celui de l'enfant.
  const enfants = new Map(); for (const f of lot.filiations) for (const s of f.sources) if (s.acte && FAITS.NAISSANCE.includes(genre(lot.actes.get(s.acte)?.type ?? '')) && !r.get(s.acte).length) ajouter(enfants, s.acte, f.enfant);
  for (const [acte, l] of enfants) if (new Set(l).size === 1) r.set(acte, [l[0]]);
  return r;
}

/** Bornes de vie de tous, enfants et unions compris. @returns {Map<string,{n,d,decede}>} */
export function vies(lot) {
  const preuves = new Map(lot.individus.map((i) => [i.id, []])), index = new Map(lot.individus.map((i) => [i.id, i]));
  for (const u of lot.unions) for (const f of u.faits) if (f.date && f.type !== 'DIVORCE') for (const id of [u.a, u.b]) preuves.get(id)?.push(borne(f));
  for (const f of lot.filiations) if (f.nature === 'biologique' && index.has(f.enfant)) {
    const e = naissance(index.get(f.enfant)), avance = f.role === 'pere' ? Math.round(AN * 10 / 12) : 0;
    // Un parent a au moins 12 ans : sa naissance recule d'autant.
    preuves.get(f.parent)?.push({ min: e.min - avance, max: e.max });
    if (Number.isFinite(e.max)) preuves.get(f.parent)?.push({ min: -Infinity, max: e.max - Math.round(12 * AN) });
  }
  return new Map(lot.individus.map((i) => [i.id, bornesVie(i, preuves.get(i.id))]));
}
