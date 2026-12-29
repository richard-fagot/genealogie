// Images dérivées, gardées dans cache/ : vignettes du mur d'actes, et copies lisibles des TIFF que le navigateur ne sait pas ouvrir.
import { closeSync, existsSync, mkdirSync, openSync, readSync, renameSync } from 'node:fs';
import { basename, join } from 'node:path';
import sharp from 'sharp';

/** Deux fois la largeur d'une case, pour les écrans fins. */
const LARGEUR = 608, enCours = new Map();
/**
 * Fabriquée une fois, puis gardée. Dans cache/, nommée comme les aperçus de `memoire` : elle part avec son image, et jamais dans une sauvegarde.
 * @param {string} image chemin absolu ; son nom est l'empreinte du contenu, donc une vignette n'est jamais périmée
 * @returns {Promise<string>} chemin de la vignette
 */
export const vignette = (a, image) => deriver(a, image, 'vignette.webp', (s) => s.resize({ width: LARGEUR, withoutEnlargement: true }).webp({ quality: 75 }));
/** Certains sites livrent un TIFF nommé « .jpg » : le contenu fait foi, pas le nom. */
function estTiff(image) { const f = openSync(image), b = Buffer.alloc(4); try { readSync(f, b, 0, 4, 0); } finally { closeSync(f); } return ['49492a00', '4d4d002a'].includes(b.toString('hex')); }
/** L'image telle quelle, ou sa copie JPEG en pleine taille si c'est un TIFF. L'original n'est jamais touché. */
export const lisible = async (a, image) => estTiff(image) ? deriver(a, image, 'lisible.jpg', (s) => s.jpeg({ quality: 92 })) : image;

function deriver(a, image, suffixe, faire) {
  const dossier = join(a.dossier, 'cache'), sortie = join(dossier, `${basename(image).slice(0, 16)}-${suffixe}`);
  if (existsSync(sortie)) return Promise.resolve(sortie);
  // Deux demandes pour la même image : un seul calcul. Écrite à côté, puis renommée : jamais servie à moitié.
  if (!enCours.has(sortie)) enCours.set(sortie, (async () => {
    mkdirSync(dossier, { recursive: true }); const tmp = `${sortie}.${process.pid}.tmp`;
    await faire(sharp(image, { limitInputPixels: false }).rotate()).toFile(tmp); renameSync(tmp, sortie); return sortie;
  })().finally(() => enCours.delete(sortie)));
  return enCours.get(sortie);
}
