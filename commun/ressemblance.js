// Une personne citée peut-elle être quelqu'un de l'arbre ? Calcul pur : ce qui concorde, ce qui s'y oppose. Jamais une preuve.
import { readFileSync } from 'node:fs';
import jaroWinkler from 'talisman/metrics/jaro-winkler.js';
import { nomsDe, phonetique, plat } from './noms.js';

const score = jaroWinkler.default ?? jaroWinkler, memo = (f) => { const m = new Map(); return (x, y) => { const k = x < y ? `${x}|${y}` : `${y}|${x}`; let r = m.get(k); if (r === undefined) m.set(k, r = x === y || f(x, y)); return r; }; };
/** Mesuré sur de vrais rattachements : à 0,90, « Verbrughe » et « Verbruge » se rejoignent. */
const NOM = 0.9, PRENOM = 0.92, VOISINS = 0.95;

// --- Prénoms : la langue d'abord (table), l'orthographe ensuite (distance).
/** Usages de Flandre et de Pologne que Wikidata n'a pas, ou pas reliés. */
const EN_PLUS = ['M judocus josse joos joost', 'F judoca josine', 'M audomarus omer', 'M vedastus vaast vedast', 'M eligius eloi elooi', 'M gislenus guislain ghislain guilain guillain', 'F gislena guislaine ghislaine', 'M livinus lievin lieven', 'M winocus winoc', 'M adalbertus wojciech adalbert', 'F hedwigis jadwiga edwige', 'M stanislaus stanislas stanislaw', 'F ludovica louise ludwika', 'M ludovicus louis ludwik lodewijk', 'F jacoba jacqueline', 'F petronilla petronille pieternelle peronne', 'M bartholomeus barthelemy bartlomiej', 'M laurentius laurent wawrzyniec', 'M joannes joannis johannes jean jan johan jehan', 'F joanna johanna jeanne jehanne', 'M symphorianus symphorien', 'M aegidius egidius gilles', 'M guilielmus guillelmus gulielmus guillaume willem', 'F maria marie maryja', 'M jacobus jacques jaques jacob jakub', 'M cornelius cornelis corneille cornil corneel', 'F caecilia cecilia cecile', 'F angela angele', 'F juliana julianna julienne', 'F emerentiana emerence', 'M matthaeus mathaeus matheus mattheus mathieu', 'F victoria victoire wiktoria', 'F octavia octavie', 'M octavius octave', 'F joachima joachine', 'F josepha josephe jozefa', 'M constantius constant', 'F constantia constance'];
const lireTable = () => {
  const t = new Map(Object.entries(JSON.parse(readFileSync(new URL('./prenoms.json', import.meta.url), 'utf8'))).map(([p, [genre, langues, v]]) => [p, { genre, langues: new Set(langues.split(' ').filter(Boolean)), vers: new Set(v.split(' ').filter(Boolean)), sur: new Set() }]));
  for (const [p, f] of t) for (const v of f.vers) t.get(v)?.vers.add(p);
  for (const [g, ...l] of EN_PLUS.map((x) => x.split(' '))) for (const p of l) { const f = t.get(p) ?? { genre: g, langues: new Set(), vers: new Set(), sur: new Set() }; f.genre = g; t.set(p, f); for (const v of l) if (v !== p) f.sur.add(v); }
  return t;
};
let table = null; const T = () => table ??= lireTable();
/** « Petri », « Petro », « Mariae » : le latin décline, l'acte donne rarement le nominatif. */
const nominatif = (p) => T().has(p) ? p : [[/(i|o|um)$/, 'us'], [/(ae|am)$/, 'a'], [/(is|em|e)$/, 'es']].map(([de, vers]) => p.replace(de, vers)).find((x) => x !== p && T().get(x)?.langues.has('la')) ?? p;
/** « Joseph » et « Josèphe », « Jacobus » et « Jacoba » : une seule terminaison d'écart, mais deux sexes. */
const accord = (x, y) => { const [c, l] = x.length <= y.length ? [x, y] : [y, x]; const s = c.replace(/e$/, ''), fin = l.startsWith(s) && l.slice(s.length); return ['ne', 'le', 'ine', 'ette'].includes(fin) || [`${c}e`, `${c}a`, `${c}ia`].includes(l) && !/e$/.test(c) || (/(us|es)$/.test(l) && /a$/.test(c) && l.slice(0, -2) === c.slice(0, -1)); };
/** « Amandus » et « Amand », « Theresia » et « Thérèse » : le même radical, la terminaison latine en plus. */
const radical = (t, fin) => t.replace(fin, ''), latine = (x, y) => [[x, y], [y, x]].some(([l, f]) => (/us$/.test(l) && T().get(f)?.genre !== 'U' && radical(l, /i?us$/) === radical(f, /i?e?$/)) || (/a$/.test(l) && /e$/.test(f) && radical(l, /i?a$/) === radical(f, /i?e$/)));
const unPrenom = memo((x, y) => {
  const [p, q] = [nominatif(x), nominatif(y)], a = T().get(p), b = T().get(q); if (p === q || a?.sur.has(q)) return true;
  if (a && b) {
    if (a.genre !== b.genre && a.genre !== 'U' && b.genre !== 'U') return false;
    if (accord(p, q)) return false; if (latine(p, q)) return true;
    // Deux prénoms français reliés, « Louis » et « Clovis », ne sont pas une traduction l'un de l'autre.
    const voisins = ['fr', 'la', 'pl'].some((l) => a.langues.has(l) && b.langues.has(l)); if (voisins) return score(p, q) >= VOISINS;
    if (a.vers.has(q)) return true; let communs = 0; for (const v of a.vers) if (b.vers.has(v) && ++communs > 1) return true; return score(p, q) >= VOISINS;
  }
  return p.length > 3 && q.length > 3 && !accord(p, q) && score(p, q) >= PRENOM;
});
export const estPrenom = (p) => T().has(plat(p));
/** Le même prénom, d'une langue ou d'une orthographe à l'autre. */
export const prenomProche = (x, y) => unPrenom(plat(x), plat(y));
const prenoms = (t) => plat(t).split(' ').filter((p) => p.length > 1), chez = (p, l) => l.some((q) => unPrenom(p, q));
/** 2 : le premier prénom est le même ; 1 : le premier de l'un est chez l'autre ; 0 : aucun. */
export function memePrenom(x, y) { const p = prenoms(x), q = prenoms(y); return !p.length || !q.length ? 0 : unPrenom(p[0], q[0]) ? 2 : chez(q[0], p) || chez(p[0], q) ? 1 : 0; }
/** Un prénom de l'un, à n'importe quelle place, est chez l'autre. */
export const prenomCommun = (x, y) => { const q = prenoms(y); return prenoms(x).some((p) => chez(p, q)); };
/** Tous les prénoms de l'un sont chez l'autre : « Marie » et « Marie Anne », pas « Jean Joseph » et « Joseph Amable », qui peuvent être deux frères. */
export function prenomsInclus(x, y) { const p = prenoms(x), q = prenoms(y); return p.every((c) => chez(c, q)) || q.every((c) => chez(c, p)); }

// --- Noms de famille : même son, ou distance de Jaro-Winkler. Un nom court n'a pas assez de lettres pour être « presque » un autre.
const unNom = memo((x, y) => phonetique(x) === phonetique(y) || (Math.min(x.length, y.length) > 4 && score(x, y) >= NOM));
export const nomProche = (x, y) => { const p = plat(x).replace(/ /g, ''), q = plat(y).replace(/ /g, ''); return !!p && !!q && unNom(p, q); };
export const memeNom = (x, y) => nomsDe(x).some((n) => nomsDe(y).some((m) => nomProche(n, m)));
/**
 * Parmi les personnes d'un même acte, celles que cette description désigne peut-être déjà, la plus sûre d'abord. Un nom ou un prénom manquant ne laisse que le même rôle pour en juger.
 * @param {{role?:string, nom?:string, prenoms?:string}} m @template T @param {T[]} liste @returns {T[]}
 */
export function dejaCitees(m, liste) {
  const meme = (y) => plat(y.role) === plat(m.role), dit = (x, y, f) => plat(x) && plat(y) ? f(x, y) : null;
  return liste.filter((y) => { const l = [dit(m.nom, y.nom, nomProche), dit(m.prenoms, y.prenoms, prenomsInclus)]; return !l.includes(false) && l.includes(true) && (!l.includes(null) || meme(y)); }).sort((x, y) => meme(y) - meme(x));
}
/** Même nom et même prénom, à la graphie près. */
export const semblables = (x, y) => memeNom(x, y) && !!memePrenom(x.prenoms, y.prenoms);
