// Un métier ou un domicile dit par plusieurs actes est un seul fait : ses dates et ses sources se réunissent. Calcul pur.
import { lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';

const CLE = { METIER: (f) => plat(f.valeur), RESIDENCE: (f) => plat(`${f.lieu ?? ''} ${f.valeur ?? ''}`) };
const debut = (f) => { const d = f.date && lireDate(f.date); return !d ? Infinity : Number.isFinite(d.min) ? d.min : d.max; }, annee = (j) => new Date(j * 864e5).getUTCFullYear();
/** Un même acte ne se cite qu'une fois ; un jugement de l’utilisateur l'emporte sur son absence. */
const sources = (l) => { const r = new Map(); for (const s of l) { const c = s.acte ? `A${s.acte}` : s.libelle, v = r.get(c); if (!v || (s.verif && v.verif !== 'valide')) r.set(c, s); } return [...r.values()]; };

/**
 * @param {object[]} faits faits d'une personne, tels que lus en base
 * @returns {object[]} les mêmes ; un fait réuni porte `periode`, sa première et sa dernière mention datée, sans rien supposer au-delà
 */
export function reunir(faits) {
  const seuls = faits.filter((f) => !CLE[f.type]), groupes = [];
  for (const type of Object.keys(CLE)) {
    let dernier = null;
    for (const f of faits.filter((x) => x.type === type).sort((x, y) => debut(x) - debut(y))) {
      const cle = CLE[type](f);
      // Revenir au même domicile après un autre fait deux périodes ; un métier, lui, peut se croiser avec un second.
      const g = type === 'METIER' || !f.date ? groupes.find((x) => x.type === type && x.cle === cle) : dernier?.cle === cle ? dernier : null;
      if (g) g.l.push(f); else groupes.push({ type, cle, l: [f] });
      if (f.date) dernier = g ?? groupes.at(-1);
    }
  }
  return [...seuls, ...groupes.map(({ l }) => {
    if (l.length === 1) return l[0]; const dates = l.filter((f) => f.date).map((f) => lireDate(f.date)), lieux = new Set(l.map((f) => f.lieu ?? '')), notes = [...new Set(l.map((f) => f.note).filter(Boolean))];
    const min = Math.min(...dates.map((d) => d.min)), max = Math.max(...dates.map((d) => d.max)), bornes = dates.length && Number.isFinite(min) && Number.isFinite(max);
    return { ...l[0], date: null, lieu: lieux.size === 1 ? l[0].lieu : null, note: notes.join(' ') || null, sources: sources(l.flatMap((f) => f.sources)), ...(bornes && { periode: { min, max, texte: annee(min) === annee(max) ? `en ${annee(min)}` : `de ${annee(min)} à ${annee(max)}` } }) };
  })];
}
