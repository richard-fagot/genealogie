// Ce que l’utilisateur dépose devient des pages droites et lisibles par le navigateur. Le contenu décide du format, jamais le nom.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

export const PAGES = 10, TAILLE = 60e6;
const executer = promisify(execFile), refus = (texte) => Object.assign(new Error(texte), { code: 'invalide' });
const GARDES = { jpeg: '.jpg', png: '.png', webp: '.webp' }, FORMATS = 'JPEG, PNG, WebP, TIFF ou PDF';
const enJpeg = (s) => s.jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer();
const empreinte = (t) => createHash('sha256').update(t).digest('hex');
const recus = (a) => join(a.dossier, 'cache', 'televersements');

/** Une page par image. Un scan inclus dans le PDF garde sa définition. */
async function pagesPdf(tampon, dossier) {
  const f = join(dossier, 'document.pdf'); writeFileSync(f, tampon);
  const lancer = async (c, p) => { try { return (await executer(c, p, { timeout: 120000, maxBuffer: 1e7 })).stdout; } catch (e) { throw refus(e.code === 'ENOENT' ? 'PDF : l’outil de lecture manque (paquet poppler-utils). Dépose plutôt une image.' : /password/i.test(e.stderr ?? '') ? 'PDF protégé par un mot de passe : enregistre-le sans protection.' : 'PDF illisible ou incomplet.'); } };
  const n = +((await lancer('pdfinfo', [f])).match(/^Pages:\s+(\d+)/m)?.[1] ?? 0);
  if (!n) throw refus('PDF sans page.'); if (n > PAGES) throw refus(`PDF de ${n} pages : ${PAGES} au plus. Garde seulement les pages de l’acte.`);
  const taille = new Map(); for (const l of (await lancer('pdfimages', ['-list', f])).split('\n').slice(2)) { const c = l.trim().split(/\s+/); if (+c[3]) taille.set(+c[0], Math.max(taille.get(+c[0]) ?? 0, +c[3], +c[4])); }
  const l = []; for (let p = 1; p <= n; p++) { await lancer('pdftoppm', ['-f', p, '-l', p, '-png', '-singlefile', '-scale-to', Math.min(8000, Math.max(2500, taille.get(p) ?? 0)), f, join(dossier, `p${p}`)].map(String)); l.push(await enJpeg(sharp(join(dossier, `p${p}.png`)))); }
  return l;
}
async function pagesImage(tampon) {
  if (tampon.subarray(4, 8).toString('latin1') === 'ftyp' && /^(hei|hev|mif1|msf1)/.test(tampon.subarray(8, 12).toString('latin1'))) throw refus('Photo HEIC : je ne sais pas la lire. Sur l’ordinateur, exporte-la en JPEG, puis dépose-la.');
  const m = await sharp(tampon).metadata().catch(() => null); if (!m || !(GARDES[m.format] || m.format === 'tiff')) throw refus(`Ce fichier n’est pas une image lisible. Formats acceptés : ${FORMATS}.`);
  if ((m.pages ?? 1) > 1 && m.format !== 'tiff') throw refus('Image animée : dépose une image fixe.'); if (m.pages > PAGES) throw refus(`Fichier de ${m.pages} pages : ${PAGES} au plus.`);
  const casse = (e) => { throw refus(/pixel limit/.test(e.message) ? 'Image trop grande.' : 'Image illisible ou incomplète : télécharge-la de nouveau.'); };
  // Déjà droite, sans défaut : gardée telle quelle.
  if (GARDES[m.format] && (m.orientation ?? 1) === 1 && await sharp(tampon, { failOn: 'warning' }).stats().then(() => true, () => false)) return [{ tampon, ext: GARDES[m.format] }];
  // Une photo de téléphone est couchée, avec une étiquette qui la redresse : sans cela les zones tomberaient à côté.
  const l = []; for (let page = 0; page < (m.pages ?? 1); page++) l.push(await enJpeg(sharp(tampon, { failOn: 'error', page }).autoOrient()).catch(casse));
  return l;
}

/**
 * Reçoit un fichier et le prépare, sans rien écrire dans la base.
 * @param {Buffer} tampon @param {string} nom nom chez l’utilisateur : montré, jamais utilisé comme chemin
 * @returns {Promise<{cle:string, nom:string, pages:number}>}
 */
export async function recevoir(a, tampon, nom) {
  if (!tampon?.length) throw refus('Fichier vide.'); if (tampon.length > TAILLE) throw refus(`Fichier trop gros : ${TAILLE / 1e6} Mo au plus.`);
  const cle = empreinte(tampon), d = join(recus(a), cle), titre = String(nom ?? '').replace(/[\u0000-\u001f/\\]/g, ' ').trim().slice(0, 120) || 'document';
  if (existsSync(join(d, 'infos.json'))) return { cle, nom: titre, pages: JSON.parse(readFileSync(join(d, 'infos.json'), 'utf8')).pages.length };
  mkdirSync(recus(a), { recursive: true }); const tmp = mkdtempSync(join(recus(a), 'tmp-'));
  try {
    const pdf = tampon.subarray(0, 1024).includes('%PDF-'), l = (pdf ? await pagesPdf(tampon, tmp) : await pagesImage(tampon)).map((p) => Buffer.isBuffer(p) ? { tampon: p, ext: '.jpg' } : p), range = join(tmp, 'pret'); mkdirSync(range);
    const pages = []; for (const [i, p] of l.entries()) { const { width, height } = await sharp(p.tampon).metadata(), fichier = `${i + 1}${p.ext}`; writeFileSync(join(range, fichier), p.tampon); pages.push({ fichier, largeur: width, hauteur: height, empreinte: empreinte(p.tampon) }); }
    // Converti : l'original de l’utilisateur est gardé à côté.
    if (l.length > 1 || l[0].tampon !== tampon) writeFileSync(join(range, `original${pdf ? '.pdf' : `.${(await sharp(tampon).metadata()).format}`}`), tampon);
    writeFileSync(join(range, 'infos.json'), JSON.stringify({ pages })); rmSync(d, { recursive: true, force: true }); renameSync(range, d);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return { cle, nom: titre, pages: JSON.parse(readFileSync(join(d, 'infos.json'), 'utf8')).pages.length };
}

/** Pages d'un fichier reçu. */
export function pagesRecues(a, cle) {
  const d = join(recus(a), /^[0-9a-f]{64}$/.test(cle) ? cle : 'inconnu'); if (!existsSync(join(d, 'infos.json'))) throw refus('Ce fichier n’est plus là : choisis-le de nouveau.');
  return JSON.parse(readFileSync(join(d, 'infos.json'), 'utf8')).pages.map((p) => ({ ...p, depuis: d }));
}
export const dossierDe = (a, n) => join(a.dossier, 'televersements', String(n));
/** Range les fichiers d'un dépôt à leur place définitive, originaux compris. @returns pages, avec leur chemin dans le dossier de l'arbre */
export function ranger(a, n, fichiers) {
  const d = dossierDe(a, n); mkdirSync(d, { recursive: true });
  return fichiers.flatMap(({ cle, nom }, i) => {
    const pages = pagesRecues(a, cle), { depuis } = pages[0]; for (const f of readdirSync(depuis)) if (f !== 'infos.json') cpSync(join(depuis, f), join(d, `${i + 1}-${f}`));
    return pages.map(({ depuis: _, fichier, ...p }) => ({ ...p, nom, fichier: `televersements/${n}/${i + 1}-${fichier}` }));
  });
}
export const oublierRecus = (a, cles) => { for (const c of cles) if (/^[0-9a-f]{64}$/.test(c)) rmSync(join(recus(a), c), { recursive: true, force: true }); };
