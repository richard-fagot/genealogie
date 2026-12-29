// Bornes de vie d'un individu, en jours : ce que ses faits datés permettent d'affirmer.
import { lireDate, AN } from './dates.js';

export const LIBRE = { min: -Infinity, max: Infinity };
/** Durée de vie maximale supposée quand une des deux dates manque. */
export const VIE_MAX = 110;
export const POSTHUMES = new Set(['INHUMATION', 'SUCCESSION', 'POSTHUME', 'TRANSCRIPTION', 'DECES']);
export const borne = (f) => (f && lireDate(f.date)) || LIBRE;

/** Intersection des faits d'un type ; des dates qui se contredisent : celle que la fiche retient (« retenu », module validation), sinon la plage qui les couvre toutes. */
function plage(i, type, repli) {
  const l = i.faits.filter((f) => f.type === type && f.date).map(borne);
  if (l.length) {
    const min = Math.max(...l.map((d) => d.min)), max = Math.min(...l.map((d) => d.max));
    const tenu = min > max && i.faits.find((f) => f.type === type && f.retenu && f.date); if (tenu) return borne(tenu);
    return min <= max ? { min, max } : { min: Math.min(...l.map((d) => d.min)), max: Math.max(...l.map((d) => d.max)) };
  }
  const r = i.faits.find((f) => f.type === repli && f.date);
  // Baptême et inhumation suivent toujours l'événement : ils n'en donnent que la limite haute.
  return r ? { min: -Infinity, max: borne(r).max } : LIBRE;
}
export const naissance = (i) => plage(i, 'NAISSANCE', 'BAPTEME');
export const deces = (i) => plage(i, 'DECES', 'INHUMATION');

/**
 * Naissance et décès resserrés par les autres preuves de vie (métier, mariage, naissance d'un enfant…).
 * @param {object[]} preuves faits ou plages {min,max} pendant lesquels la personne était en vie
 * @returns {{n:{min,max}, d:{min,max}, decede:boolean}} decede : un décès ou une inhumation est connu
 */
export function bornesVie(i, preuves = []) {
  const n = { ...naissance(i) }, d = { ...deces(i) }, decede = i.faits.some((f) => f.type === 'DECES' || f.type === 'INHUMATION');
  const vivant = [...i.faits.filter((f) => f.date && !POSTHUMES.has(f.type) && f.retenu !== false).map(borne), ...preuves];
  // Vivant à un moment de [min, max] : né au plus tard à max, mort au plus tôt à min.
  for (const p of vivant) { n.max = Math.min(n.max, p.max); d.min = Math.max(d.min, p.min); }
  const vie = Math.round(VIE_MAX * AN);
  n.max = Math.min(n.max, d.max); d.min = Math.max(d.min, n.min);
  n.min = Math.max(n.min, d.min - vie); d.max = Math.min(d.max, n.max + vie);
  return { n, d, decede };
}

/** @returns {'oui'|'peut-etre'|'non'|'inconnu'} en vie au jour t */
export function enVie({ n, d }, t) {
  if (![n.min, n.max, d.min, d.max].some(Number.isFinite)) return 'inconnu';
  if (t < n.min || t > d.max) return 'non';
  return t >= n.max && t <= d.min ? 'oui' : 'peut-etre';
}
