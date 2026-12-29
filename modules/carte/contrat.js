// Contrat public du module carte : où chacun a vécu, dans l'ordre. Calcul pur, à partir d'un « lot » du site.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireDate, afficherDate } from '../../commun/dates.js';
import { plat } from '../../commun/noms.js';
import { verifDe } from '../validation/contrat.js';

const ICI = join(dirname(fileURLToPath(import.meta.url)), 'interne');
const TITRES = { NAISSANCE: 'Naissance', BAPTEME: 'Baptême', RESIDENCE: 'Résidence', METIER: 'Métier', MILITAIRE: 'Armée', MARIAGE: 'Mariage', DIVORCE: 'Divorce', DECES: 'Décès', INHUMATION: 'Inhumation' };
/** Avant tout, après tout : l'ordre se sait même sans date. */
const RANG = { NAISSANCE: 0, BAPTEME: 1, DECES: 3, INHUMATION: 4 }, rang = (t) => RANG[t] ?? 2;

/** Coordonnées d'un lieu : tel quel, puis sans l'adresse qui précède la commune. */
export function situer(lieux, lieu) { return trouver(lieux, lieu)?.p ?? null; }
function trouver(lieux, lieu) {
  const parts = String(lieu ?? '').split(',');
  for (let k = 0; k < parts.length; k++) { const nom = parts.slice(k).join(',').trim(), p = lieux[plat(nom)]; if (p) return Array.isArray(p) ? { nom, p } : null; }
  return null;
}
/** Lieux ni situés, ni déclarés impossibles à situer (une raison à la place des coordonnées). */
export function lieuxInconnus(lot) {
  const l = [...lot.individus.flatMap((i) => i.faits), ...lot.unions.flatMap((u) => u.faits)].filter((f) => TITRES[f.type]).map((f) => f.lieu).filter(Boolean);
  return [...new Set(l)].filter((x) => !x.split(',').some((_, k, t) => lot.lieux[plat(t.slice(k).join(','))])).sort((x, y) => x.localeCompare(y, 'fr'));
}

const milieu = (f) => Number.isFinite(f.min) && Number.isFinite(f.max) ? (f.min + f.max) / 2 : Number.isFinite(f.min) ? f.min : f.max;
/**
 * La vie de chacun, lieu par lieu.
 * @returns {{lieux:{nom:string,p:number[]}[], personnes:Record<string,{suite:object[], epars:object[]}>}}
 *   suite : étapes {l: rang du lieu, f: faits, doute: ordre incertain avec la précédente} ; epars : faits sans date, sans lien
 */
export function etapes(lot) {
  const lieux = [], rangs = new Map(), noms = [], index = new Map(lot.individus.map((i) => [i.id, i])), personnes = {};
  const poser = ({ nom, p }) => { const c = p.join(); if (!rangs.has(c)) { rangs.set(c, lieux.length); lieux.push({ nom, p }); noms.push(new Map()); } const l = rangs.get(c); noms[l].set(nom, (noms[l].get(nom) ?? 0) + 1); return l; };
  const lire = (f, plus) => {
    if (!TITRES[f.type] || verifDe(f.sources) === 'conteste') return null; const t = trouver(lot.lieux, f.lieu); if (!t) return null;
    const d = f.date && lireDate(f.date); return { t: TITRES[f.type], r: rang(f.type), lieu: t, d: afficherDate(f.date) || null, min: d?.min ?? null, max: d?.max ?? null, ...plus };
  };
  for (const i of lot.individus) {
    if (i.masque) continue;
    const faits = [...i.faits.map((f) => lire(f)), ...lot.unions.filter((u) => u.a === i.id || u.b === i.id).flatMap((u) => u.faits.map((f) => lire(f)))], mort = i.faits.filter((f) => f.type === 'DECES' && f.date).map((f) => lireDate(f.date).max)[0] ?? Infinity;
    for (const x of lot.filiations) if (x.parent === i.id && x.nature === 'biologique') {
      const e = index.get(x.enfant), n = e && ['NAISSANCE', 'BAPTEME'].map((t) => e.faits.find((f) => f.type === t && f.lieu)).find(Boolean); if (!n || e.masque) continue;
      // La mère y était ; le père probablement, s'il vivait encore.
      const f = lire(n, { t: 'Naissance d’un enfant', r: 2, ...(x.role === 'pere' && { probable: 1 }) }); if (f && !(f.min > mort)) faits.push(f);
    }
    const situes = faits.filter(Boolean), date = (f) => f.r !== 2 || Number.isFinite(f.min) || Number.isFinite(f.max), net = ({ r, lieu, min, max, ...f }) => ({ ...f, ...(Number.isFinite(min) && { min: Math.round(min) }), ...(Number.isFinite(max) && { max: Math.round(max) }) });
    if (!situes.length) continue;
    const suite = [], ordre = situes.filter(date).sort((x, y) => x.r - y.r || (milieu(x) ?? 0) - (milieu(y) ?? 0)); let avant = null;
    for (const f of ordre) {
      const l = poser(f.lieu), p = suite.at(-1);
      if (p?.l === l) p.f.push(net(f));
      // Deux périodes qui se chevauchent : l'ordre n'est pas sûr.
      else suite.push({ l, f: [net(f)], ...(avant && ((avant.r === f.r && !(avant.max <= f.min)) || avant.probable || f.probable) && { doute: 1 }) });
      avant = f;
    }
    personnes[i.id] = { suite, epars: situes.filter((f) => !date(f)).map((f) => ({ l: poser(f.lieu), f: [net(f)] })) };
  }
  // Le nom le plus employé pour ces coordonnées.
  noms.forEach((m, k) => { lieux[k].nom = [...m].sort((x, y) => y[1] - x[1] || x[0].length - y[0].length)[0][0]; });
  return { lieux, personnes };
}

/** Fichiers du navigateur : la page (window.GEN.carte) et Leaflet, copié ici pour ne rien demander à un tiers. */
export const scriptsCarte = () => new Map([['carte.js', 'carte.web.js'], ['leaflet.js', 'leaflet/leaflet.js'], ['leaflet.css', 'leaflet/leaflet.css']].map(([n, f]) => [n, readFileSync(join(ICI, f), 'utf8')]));
/** Seul serveur tiers du site, pour le fond de carte. */
export const TUILES = 'https://tile.openstreetmap.org';
export const commandes = {};
