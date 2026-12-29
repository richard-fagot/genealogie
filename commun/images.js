// Recadrages jetables, pour qu'un Claude séparé lise une image de près. Les images gardées appartiennent à « memoire ».
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

/**
 * Recadre une image vers un fichier de travail, contraste étendu. L'original n'est pas touché.
 * @param {{fichier:string, largeur:number, hauteur:number}} image taille en points
 * @param {number[]} zone gauche, haut, largeur, hauteur en % de l'image
 */
export async function recadrerVers(image, zone, largeur, sortie) {
  if (zone.length !== 4 || zone.some((n) => !Number.isFinite(n)) || zone[2] <= 0 || zone[3] <= 0) throw new Error('Zone attendue : gauche,haut,largeur,hauteur en %');
  const { largeur: L, hauteur: H } = image, borne = (n, max) => Math.max(0, Math.min(max, Math.round(n))), g = borne(zone[0] * L / 100, L - 1), h = borne(zone[1] * H / 100, H - 1);
  mkdirSync(dirname(sortie), { recursive: true });
  await sharp(image.fichier).extract({ left: g, top: h, width: Math.max(1, borne(zone[2] * L / 100, L - g)), height: Math.max(1, borne(zone[3] * H / 100, H - h)) }).resize({ width: Math.min(2000, Math.max(200, largeur)), height: 2000, fit: 'inside' }).normalise().jpeg({ quality: 85 }).toFile(sortie);
  return sortie;
}
/** Nom de fichier propre à un recadrage. */
export const nomZone = (debut, zone, largeur) => `${debut}-${zone.map((n) => Math.round(n * 10)).join('-')}-${largeur}.jpg`;
