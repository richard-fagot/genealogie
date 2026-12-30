// Où retrouver un acte sans son adresse web : site, commune, registre, cote, vue, endroit de la page. Calcul pur.
import { plat } from '../../../commun/noms.js';

/** @param {number[]} zone gauche, haut, largeur, hauteur en % de la vue */
export function verifierZone(zone) {
  const [g, h, l, t] = Array.isArray(zone) ? zone : [];
  if (zone?.length !== 4 || !zone.every(Number.isFinite) || g < 0 || h < 0 || l <= 0 || t <= 0 || g + l > 100.01 || h + t > 100.01) throw new Error('Zone attendue : [gauche, haut, largeur, hauteur] en % de la vue');
  return zone.map((n) => Math.round(n * 100) / 100);
}
/** Le plus petit rectangle qui couvre toutes les zones ; null s'il n'y en a pas. */
export function englober(zones) {
  if (!zones.length) return null;
  const g = Math.min(...zones.map((z) => z[0])), h = Math.min(...zones.map((z) => z[1])), d = Math.max(...zones.map((z) => z[0] + z[2])), b = Math.max(...zones.map((z) => z[1] + z[3]));
  return [g, h, d - g, b - h].map((n) => Math.round(n * 100) / 100);
}
/** Deux zones d'une même vue ont en commun au moins la moitié de la plus petite. */
export function seRecouvrent([g, h, l, t], [g2, h2, l2, t2]) { const c = (d, x, e, y) => Math.max(0, Math.min(d + x, e + y) - Math.max(d, e)); return c(g, l, g2, l2) * c(h, t, h2, t2) >= Math.min(l * t, l2 * t2) / 2; }
/** « en bas à gauche » : pour chercher à l'œil. */
export function direZone([g, h, l, t]) {
  if (l * t >= 7000) return 'page entière';
  const tiers = (c, x) => c < 38 ? x[0] : c > 62 ? x[1] : null, v = t >= 80 ? 'sur toute la hauteur' : tiers(h + t / 2, ['en haut', 'en bas']), c = l >= 80 ? null : tiers(g + l / 2, ['à gauche', 'à droite']);
  return [v, c].filter(Boolean).join(' ') || 'au milieu';
}
/** Agatha nomme ses images : ce nom reste dans le registre même si l'adresse change. */
const nomImage = (url) => url?.match(/agatha\.arch\.be\/.*\/images\/.*\/([^/?#]+)$/)?.[1] ?? null;

/** @param {object} v vue d'un acte, telle que la rend lireActe */
export function localiser(v) {
  const image = nomImage(v.url), annees = v.debut && (v.fin && v.fin !== v.debut ? `${v.debut}-${v.fin}` : v.debut);
  // Une référence de fichier du dépôt dit d'où vient l'image, pas où elle est en ligne.
  const page = v.reference && !v.reference.includes('depot/') ? v.reference : null;
  return [v.site ?? v.depot, v.departement && !plat(v.commune).includes(plat(v.departement)) ? `${v.commune} (${v.departement})` : v.commune, [v.registre, annees].filter(Boolean).join(' '), v.cote && `cote ${v.cote}`, v.numero != null && `vue ${v.numero}${image ? ` (image ${image})` : ''}`, page, v.zone && direZone(v.zone)].filter(Boolean).join(' › ');
}
/** Ce qui manque pour retrouver l'acte dans cette vue. */
export const manqueLieu = (v) => [!(v.site ?? v.depot) && 'site', !v.cote && 'cote', v.numero == null && 'numéro de vue', !v.zone && 'zone'].filter(Boolean);
