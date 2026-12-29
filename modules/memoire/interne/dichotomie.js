// Quelle vue ouvrir ensuite ? Calcul pur : des vues datées, une date cherchée, le plus petit intervalle. Méthode : docs/methode.md, partie 2.
import { lireDate } from '../../../commun/dates.js';
import { etatRegistre } from './lectures.js';

/** Au-delà, une date de plus coûte moins que de tout lire. */
const FINAL = 3, SANS_ORDRE = /table|recensement|matricule|index|repertoire|répertoire/i, MOIS = 31;
const jours = (t) => { try { const d = lireDate(t); return d && Number.isFinite(d.min) && Number.isFinite(d.max) ? d : null; } catch { return null; } };
const refus = (t) => Object.assign(new Error(t), { code: 'invalide' });
/** « 112=12 mai 1845;200=3 juin 1850 » : ce que l'agent a lu et qui n'est pas encore dans la base. */
const lireBornes = (t) => String(t ?? '').split(';').filter((x) => x.trim()).map((x) => { const m = x.match(/^\s*v?(\d+)\s*=\s*(.+?)\s*$/), d = m && jours(m[2]); if (!d) throw refus(`Borne illisible : « ${x.trim()} ». Écris 112=12 mai 1845`); return { numero: +m[1], ...d }; });

/** Des dates qui reculent : plusieurs années, paroisses ou types d'actes dans le volume. La dichotomie mentirait. */
const morceler = (l) => { const r = []; for (const p of l) { const c = r.at(-1); if (c && p.max >= c.at(-1).min - MOIS) c.push(p); else r.push([p]); } return r; };
const parNumero = (l) => l.sort((x, y) => x.numero - y.numero), an = (j) => new Date(j * 864e5).getUTCFullYear(), annees = ({ min, max }) => ({ min: Date.UTC(an(min), 0, 1) / 864e5, max: Date.UTC(an(max), 11, 31) / 864e5 }), retourner = (p) => ({ numero: -p.numero, ...annees(p) });
/**
 * @param {number} registre @param {string} date cherchée
 * @param {{de?:number, a?:number, bornes?:string}} [o] de, a : première et dernière vue de la partie du volume où chercher
 * @returns {{etat:'ouvrir', vue:number, entre:[number, number], reste:number}|{etat:'lire', vues:number[], lues:number[]}|{etat:'rupture', parties:[number, number][]}} reste : ouvertures à prévoir, au plus près
 */
export function prochaineVue(a, registre, date, { de, a: fin, bornes } = {}) {
  const { registre: r, vues } = etatRegistre(a, registre), cible = jours(date); if (!cible) throw refus(`Date cherchée illisible : « ${date ?? ''} »`);
  if (SANS_ORDRE.test(r.type ?? '')) throw refus(`« ${r.type} » n’est pas rangé par date : cherche la lettre ou la rue, puis lis-la en entier (docs/methode.md, partie 2).`);
  const dedans = (n) => (de == null || n >= de) && (fin == null || n <= fin), points = new Map();
  for (const v of vues) { const p = jours(v.date_debut ?? v.date_fin), q = jours(v.date_fin ?? v.date_debut); if (p && q && dedans(v.numero)) points.set(v.numero, { numero: v.numero, min: p.min, max: q.max }); }
  for (const p of lireBornes(bornes)) if (dedans(p.numero)) points.set(p.numero, p);
  const l = parNumero([...points.values()]), parties = morceler(l), complets = vues.filter((v) => v.releve === 'complet').map((v) => v.numero);
  if (parties.length < 2) return serrer(r, l, cible, de ?? 1, fin, complets);
  // Un volume relié du plus récent au plus ancien se lit à l'envers : même calcul, vues comptées à rebours, et par année entière, car les actes d'une année y restent souvent dans l'ordre.
  const envers = parNumero(l.map(retourner)); if (l.length < 3 || morceler(envers).length > 1) return { etat: 'rupture', parties: parties.map((c) => [c[0].numero, c.at(-1).numero]) };
  const x = serrer(r, envers, annees(cible), fin == null ? null : -fin, -(de ?? 1), complets.map((n) => -n)), net = (t) => t.map((n) => -n).sort((p, q) => p - q);
  return x.etat === 'ouvrir' ? { ...x, vue: -x.vue, entre: net(x.entre) } : { ...x, vues: net(x.vues), lues: net(x.lues) };
}
/** Le plus petit intervalle autour de la date, dans des vues qui se suivent dans l'ordre du temps. */
function serrer(r, l, cible, de, fin, complets) {
  const avant = l.filter((p) => p.max < cible.min).at(-1), apres = l.find((p) => p.min > cible.max), pleins = l.filter((p) => p !== avant && p !== apres && p.max >= cible.min && p.min <= cible.max);
  const bas = avant?.numero ?? de, haut = apres?.numero ?? fin; if (haut == null || bas == null) throw refus('Dernière vue inconnue : donne-la avec --a, elle est affichée par la visionneuse.'); if (haut < bas) throw refus(`Vues ${bas} à ${haut} : l’intervalle est à l’envers.`);
  // La date est déjà vue : il reste à serrer de chaque côté, tout près d'abord, puis deux fois plus loin.
  const trous = pleins.length ? [[bas, pleins[0].numero], [pleins.at(-1).numero, haut]] : [[bas, haut]], [x, y] = trous.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
  if (y - x <= FINAL) { const toutes = Array.from({ length: haut - bas + 1 }, (_, i) => bas + i); return { etat: 'lire', vues: toutes.filter((n) => !complets.includes(n)), lues: toutes.filter((n) => complets.includes(n)) }; }
  if (pleins.length) { const p0 = pleins[0].numero, p1 = pleins.at(-1).numero, pas = Math.max(2, p1 - p0); return { etat: 'ouvrir', vue: x === p1 ? Math.min(y - 1, p1 + pas) : Math.max(x + 1, p0 - pas), entre: [x, y], reste: 2 }; }
  // Par proportion, sans coller aux bords : une mauvaise estimation ne doit pas faire avancer page à page.
  const t0 = avant?.max ?? jours(String(r.debut ?? ''))?.min, t1 = apres?.min ?? jours(String(r.fin ?? ''))?.max, part = t1 > t0 ? ((cible.min + cible.max) / 2 - t0) / (t1 - t0) : 0.5;
  return { etat: 'ouvrir', vue: Math.min(y - 1, Math.max(x + 1, Math.round(x + (y - x) * Math.min(0.75, Math.max(0.25, part))))), entre: [x, y], reste: Math.ceil(Math.log2((y - x) / FINAL)) };
}
/** @param {object} r rendu par `prochaineVue` */
export const direProchaine = (r) => r.etat === 'ouvrir' ? `Ouvre la vue ${r.vue} (entre ${r.entre[0]} et ${r.entre[1]}), lis une seule date et enregistre-la. Encore ${r.reste} ouverture(s) environ.`
  : r.etat === 'rupture' ? ['Les dates reculent : plusieurs parties dans ce volume, à chercher séparément. Relance avec --de et --a.', ...r.parties.map(([x, y]) => `  vues ${x} à ${y}`)]
    : r.vues.length ? `Intervalle final : lis en entier ${r.vues.length > 1 ? 'les vues' : 'la vue'} ${r.vues.join(', ')}${r.lues.length ? ` (${r.lues.join(', ')} déjà relevée(s))` : ''}.` : `Vues ${r.lues.join(', ')} toutes relevées en entier : tu peux conclure « absent », si aucune ne manque.`;
