import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statfsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';

const ALERTE_ESPACE = 2 * 1024 ** 3;
export const empreinte = (tampon) => createHash('sha256').update(tampon).digest('hex');

/** Range un fichier sous son empreinte ; l'original n'est jamais modifié. */
export async function ranger(arbre, source, ext = '.jpg') {
  const tampon = Buffer.isBuffer(source) ? source : readFileSync(source);
  if (!Buffer.isBuffer(source)) ext = extname(source).toLowerCase() || ext;
  // Déchiffre tous les pixels : une image tronquée est refusée au lieu d'être archivée.
  let largeur = null, hauteur = null;
  if (ext !== '.pdf') {
    const { info } = await sharp(tampon, { failOn: 'warning', limitInputPixels: false }).raw().toBuffer({ resolveWithObject: true })
      .catch((e) => { throw new Error(`Image illisible ou incomplète : ${e.message}`); });
    ({ width: largeur, height: hauteur } = info);
  }
  const h = empreinte(tampon), image = `images/${h.slice(0, 2)}/${h}${ext}`, chemin = join(arbre.dossier, image);
  if (!existsSync(chemin)) { mkdirSync(dirname(chemin), { recursive: true }); writeFileSync(chemin, tampon); }
  return { image, largeur, hauteur, alerte: espace(arbre) };
}

export function espace(arbre) {
  const s = statfsSync(arbre.dossier), libre = s.bavail * s.bsize;
  return libre < ALERTE_ESPACE ? `Espace disque faible : ${(libre / 1024 ** 3).toFixed(1)} Go` : null;
}

/** Tuiles nommées colonne_ligne.ext (depuis 0). Toute tuile absente ou de taille incohérente est une erreur. */
export async function assembler(dossier, colonnes, lignes) {
  if (!(colonnes > 0 && lignes > 0)) throw new Error('Indique le nombre de colonnes et de lignes de tuiles.');
  const fichiers = new Map(readdirSync(dossier).map((f) => [f.replace(/\.\w+$/, ''), join(dossier, f)]));
  const manquantes = [], tuiles = [];
  for (let l = 0; l < lignes; l++) for (let c = 0; c < colonnes; c++) {
    const f = fichiers.get(`${c}_${l}`);
    if (!f) { manquantes.push(`${c}_${l}`); continue; }
    try { const m = await sharp(f, { failOn: 'warning' }).toBuffer({ resolveWithObject: true }); tuiles.push({ c, l, f, w: m.info.width, h: m.info.height }); }
    catch { manquantes.push(`${c}_${l} (illisible)`); }
  }
  if (manquantes.length) throw new Error(`Tuiles manquantes (${manquantes.length}) : ${manquantes.slice(0, 10).join(', ')}`);
  const larg = Array(colonnes), haut = Array(lignes);
  for (const t of tuiles) {
    if ((larg[t.c] ??= t.w) !== t.w || (haut[t.l] ??= t.h) !== t.h) throw new Error(`Tuile ${t.c}_${t.l} : taille incohérente`);
  }
  const debut = (tab, n) => tab.slice(0, n).reduce((a, b) => a + b, 0);
  return sharp({ create: { width: debut(larg, colonnes), height: debut(haut, lignes), channels: 3, background: '#fff' }, limitInputPixels: false })
    .composite(tuiles.map((t) => ({ input: t.f, left: debut(larg, t.c), top: debut(haut, t.l) })))
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer();
}

/** Copie réduite, jetable, pour repérer une date. */
export async function reduire(arbre, image, largeur) {
  const sortie = join(arbre.dossier, 'cache', `${image.split('/').pop().slice(0, 16)}-${largeur}.jpg`);
  mkdirSync(dirname(sortie), { recursive: true });
  if (!existsSync(sortie)) await sharp(join(arbre.dossier, image), { limitInputPixels: false }).resize({ width: largeur, withoutEnlargement: true }).jpeg({ quality: 75 }).toFile(sortie);
  return sortie;
}

/** zone = [gauche, haut, largeur, hauteur] en % de la vue. */
export async function recadrer(arbre, vue, zone) {
  const [g, h, l, t] = zone;
  if (zone.length !== 4 || zone.some((n) => !(n >= 0 && n <= 100)) || l <= 0 || t <= 0 || g + l > 100 || h + t > 100) throw new Error('Zone attendue : gauche,haut,largeur,hauteur en %');
  const px = (p, total) => Math.round(p * total / 100);
  const tampon = await sharp(join(arbre.dossier, vue.image), { limitInputPixels: false })
    .extract({ left: px(g, vue.largeur), top: px(h, vue.hauteur), width: Math.max(1, px(l, vue.largeur) - 1), height: Math.max(1, px(t, vue.hauteur) - 1) })
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer();
  return (await ranger(arbre, tampon)).image;
}
