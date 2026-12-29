// Refait `commun/prenoms.json` : les prénoms qui se traduisent l'un l'autre, d'après Wikidata (licence CC0). À lancer à la main, rarement : node commun/outils/prenoms.mjs
import { writeFileSync } from 'node:fs';
import { plat } from '../noms.js';

const GENRE = { Q12308941: 'M', Q11879590: 'F', Q3409032: 'U' }, TYPES = `VALUES ?t { ${Object.keys(GENRE).map((q) => `wd:${q}`).join(' ')} } ?a wdt:P31 ?t`;
// L'ordre compte : « Jean » est un homme en français et une femme en anglais.
const LANGUES = { Q150: 'fr', Q397: 'la', Q809: 'pl', Q7411: 'nl', Q188: 'de', Q652: 'it', Q1321: 'es', Q1860: 'en' }, ORDRE = Object.values(LANGUES);
async function lire(requete) {
  const r = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(requete)}`, { headers: { accept: 'text/tab-separated-values', 'user-agent': 'genealogy-name-table/1.0' } }); if (!r.ok) throw new Error(`Wikidata : ${r.status}`);
  return (await r.text()).split('\n').slice(1).filter(Boolean).map((l) => l.split('\t').map((c) => c.match(/entity\/(Q\d+)/)?.[1] ?? c.match(/^"(.*)"/)?.[1]));
}
const [genres, langues, liens] = await Promise.all([lire(`SELECT ?a ?t WHERE { ${TYPES} . ?a wdt:P460 [] }`), lire(`SELECT ?a ?l WHERE { ${TYPES} . ?a wdt:P460 [] ; wdt:P407 ?l }`), lire('SELECT ?a ?x ?b ?y WHERE { ?a wdt:P460 ?b ; wdt:P1705 ?x . ?b wdt:P1705 ?y }')]);
const fiches = new Map(), formes = new Map();
for (const [q, t] of genres) { const f = fiches.get(q) ?? { g: new Set(), l: new Set(), v: new Set() }; f.g.add(GENRE[t]); fiches.set(q, f); }
for (const [q, l] of langues) fiches.get(q)?.l.add(LANGUES[l] ?? 'autre');
for (const [a, x, b, y] of liens) for (const [q, t, v] of [[a, x, b], [b, y, a]]) { const p = plat(t), f = fiches.get(q); if (!f || !fiches.has(v) || !/^[a-z]{2,}$/.test(p)) continue; f.v.add(v); formes.set(p, (formes.get(p) ?? new Set()).add(q)); }
// Pour une forme, seules comptent les fiches de la première langue qui la connaît.
const garde = new Map(), porte = new Map();
for (const [p, qs] of formes) {
  const l = ORDRE.find((c) => [...qs].some((q) => fiches.get(q).l.has(c))), bons = [...qs].filter((q) => l ? fiches.get(q).l.has(l) : !fiches.get(q).l.size); if (!bons.length) continue;
  const g = new Set(bons.flatMap((q) => [...fiches.get(q).g])); garde.set(p, { genre: g.size === 1 ? [...g][0] : 'U', langues: ORDRE.filter((c) => bons.some((q) => fiches.get(q).l.has(c))), vers: new Set(bons.flatMap((q) => [...fiches.get(q).v])) }); for (const q of bons) porte.set(q, [...porte.get(q) ?? [], p]);
}
// [genre, langues, formes reliées] ; un lien n'est écrit qu'une fois.
const r = {}; for (const p of [...garde.keys()].sort()) { const f = garde.get(p), v = [...new Set([...f.vers].flatMap((q) => porte.get(q) ?? []))].filter((x) => x > p).sort(); r[p] = [f.genre, f.langues.join(' '), v.join(' ')]; }
writeFileSync(new URL('../prenoms.json', import.meta.url), `{\n${Object.entries(r).map(([p, v]) => `${JSON.stringify(p)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`); console.log(`${Object.keys(r).length} prénoms`);
