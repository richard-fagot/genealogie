// Où se trouve chaque passage de la transcription dans l'image. On note le début de chaque ligne ; le reste se calcule.
import './schema.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from './lectures.js';

/**
 * Lignes du texte, dans l'ordre du texte, avec leur place. Une ligne introuvable (texte corrigé depuis) partage la place des voisines.
 * @returns {{debut:number, fin:number, bloc:object, rang:number, nombre:number, g:number, d:number}[]}
 */
function lignes(texte, blocs) {
  const l = []; let suite = 0;
  for (const bloc of blocs) for (const [rang, x] of bloc.lignes.entries()) {
    const [mots, g = 0, d = 100] = Array.isArray(x) ? x : [x];
    let debut = texte.indexOf(mots, suite); if (debut < 0) debut = texte.indexOf(mots);
    if (debut < 0) { const p = l.at(-1); if (p?.bloc === bloc) p.nombre++; continue; }
    l.push({ debut, bloc, rang, nombre: 1, g, d }); suite = debut + mots.length;
  }
  l.sort((p, q) => p.debut - q.debut);
  return l.map((x, i) => ({ ...x, fin: l[i + 1]?.debut ?? texte.length }));
}

/**
 * Rectangles couvrant le passage [d, f[ du texte, un par ligne.
 * @returns {{vue:number, zone:number[]}[]} zone = gauche, haut, largeur, hauteur en % de la vue
 */
export function situer(texte, blocs, d, f) {
  const r = [];
  for (const x of lignes(texte, blocs)) {
    if (!x.bloc.zone || d >= x.fin || f <= x.debut) continue;
    const [g, h, l, H] = x.bloc.zone, haut = H / x.bloc.lignes.length, long = Math.max(1, texte.slice(x.debut, x.fin).trimEnd().length) / x.nombre;
    for (let k = 0; k < x.nombre; k++) {
      const p = Math.max(0, d - x.debut - k * long) / long, q = Math.min(long, f - x.debut - k * long) / long; if (p >= 1 || q <= p) continue;
      const placer = (t) => g + l * (x.g + t * (x.d - x.g)) / 100, a = placer(p), b = placer(q);
      // La pente suit une page photographiée de travers.
      r.push({ vue: x.bloc.vue, zone: [a, h + (x.rang + k) * haut + (x.bloc.pente ?? 0) * ((a + b) / 2 - g) / l, b - a, haut].map((n) => Math.round(n * 100) / 100) });
    }
  }
  return r;
}

/** @param {{acte:number, blocs?:object[], passages?:Record<string,string[]>}} o ce qui n'est pas donné est gardé */
export function enregistrerReperes(a, o) {
  const x = lireActe(a, o.acte); if (!x) throw new Error(`Acte ${o.acte} inconnu`);
  const ancien = lireReperes(a, o.acte), blocs = o.blocs ?? ancien.blocs, passages = o.passages ?? ancien.passages, texte = x.texte ?? '';
  for (const b of blocs) {
    if (!b.lignes?.length) throw new Error('Bloc sans ligne');
    if (!b.zone) continue; // texte absent de l'image, ou qu'on ne sait pas placer
    if (!x.vues.some((v) => v.id === b.vue)) throw new Error(`La vue ${b.vue} n'est pas une vue de l'acte A${o.acte}`);
    const [g, h, l, H] = b.zone; if (!(b.zone.length === 4 && b.zone.every(Number.isFinite) && g >= 0 && h >= 0 && l > 0 && H > 0 && g + l <= 100.01 && h + H <= 100.01)) throw new Error(`Zone hors de l'image : ${b.zone}`);
  }
  for (const m of blocs.flatMap((b) => b.lignes.map((y) => Array.isArray(y) ? y[0] : y))) if (!m || !texte.includes(m)) throw new Error(`Début de ligne absent de la transcription : « ${m} »`);
  for (const p of Object.values(passages).flat()) if (!p || !texte.includes(p)) throw new Error(`Passage absent de la transcription : « ${p} »`);
  geste(a, () => a.db.prepare('INSERT OR REPLACE INTO actes_reperes(acte_id,blocs,passages) VALUES(?,?,?)').run(o.acte, JSON.stringify(blocs), JSON.stringify(passages)));
  return { lignes: blocs.reduce((n, b) => n + (b.zone ? b.lignes.length : 0), 0) };
}
/** @returns {{blocs:object[], passages:Record<string,string[]>}} */
export function lireReperes(a, acte) {
  const r = a.db.prepare('SELECT blocs,passages FROM actes_reperes WHERE acte_id=?').get(acte);
  return r ? { blocs: JSON.parse(r.blocs), passages: JSON.parse(r.passages) } : { blocs: [], passages: {} };
}
