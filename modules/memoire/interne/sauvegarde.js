import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, existsSync, readdirSync, readFileSync, writeFileSync, cpSync, renameSync, createReadStream, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve } from 'node:path';
import { PROJET, listerArbres, ouvrirArbre } from '../../../commun/base.js';

const EXCLUS = new Set(['cache', 'journal', 'base.sqlite', 'base.sqlite-journal']);
const lister = (d) => readdirSync(d, { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
async function somme(f) { const h = createHash('sha256'); for await (const b of createReadStream(f)) h.update(b); return h.digest('hex'); }
async function sommes(dossier) {
  const r = {};
  for (const f of lister(dossier).sort()) if (relative(dossier, f) !== 'manifeste.json') r[relative(dossier, f)] = await somme(f);
  return r;
}

/** Archive .tar unique : base cohérente, images, fiches, manifeste de contrôle. Non chiffrée. */
export async function sauvegarder(a, dossier = join(PROJET, 'sauvegardes'), marque = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')) {
  mkdirSync(dossier, { recursive: true });
  const tmp = mkdtempSync(join(resolve(dossier), '.tmp-')), copie = join(tmp, a.nom);
  try {
    mkdirSync(copie);
    a.db.prepare('VACUUM INTO ?').run(join(copie, 'base.sqlite'));
    for (const e of readdirSync(a.dossier)) if (!EXCLUS.has(e)) cpSync(join(a.dossier, e), join(copie, e), { recursive: true });
    const fichiers = await sommes(copie);
    writeFileSync(join(copie, 'manifeste.json'), JSON.stringify({ arbre: a.nom, fichiers }));
    const archive = join(resolve(dossier), `${a.nom}-${marque}.tar`), essai = join(tmp, 'essai.tar');
    // Écrite à côté, puis renommée : un arrêt en cours de route ne laisse jamais une archive incomplète.
    execFileSync('tar', ['-cf', essai, '-C', tmp, a.nom]); renameSync(essai, archive);
    return { archive, fichiers: Object.keys(fichiers).length };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const AUTO = /^(.+)-auto-(\d{4}-\d\d-\d\d)\.tar$/, GARDEES = 3;
/** Une archive par arbre et par jour, si l'arbre a changé depuis la précédente. Garde les 3 dernières ; ne touche jamais à une archive faite à la main. */
export async function sauvegardeDuJour(parent = join(PROJET, 'arbres'), dossier = join(PROJET, 'sauvegardes'), jour = new Date().toLocaleDateString('sv-SE')) {
  const faites = [];
  for (const nom of listerArbres(parent)) {
    const siennes = () => existsSync(dossier) ? readdirSync(dossier).filter((f) => f.match(AUTO)?.[1] === nom).sort() : [], derniere = siennes().at(-1);
    if (derniere?.match(AUTO)[2] === jour) continue;
    if (derniere) { const depuis = statSync(join(dossier, derniere)).mtimeMs, d = join(parent, nom); if (!readdirSync(d, { withFileTypes: true, recursive: true }).some((f) => f.isFile() && !/[\\/](cache|journal)([\\/]|$)/.test(f.parentPath.slice(d.length)) && statSync(join(f.parentPath, f.name)).mtimeMs > depuis)) continue; }
    const a = ouvrirArbre(nom, parent, { ecriture: false }); try { faites.push((await sauvegarder(a, dossier, `auto-${jour}`)).archive); } finally { a.db.close(); }
    for (const f of siennes().slice(0, -GARDEES)) rmSync(join(dossier, f));
  }
  return faites;
}

/** Restaure et vérifie chaque fichier. Refuse d'écraser un arbre existant. */
export async function restaurer(archive, parent = join(PROJET, 'arbres')) {
  mkdirSync(parent, { recursive: true });
  const tmp = mkdtempSync(join(resolve(parent), '.tmp-'));
  try {
    execFileSync('tar', ['-xf', resolve(archive), '-C', tmp]);
    const [nom] = readdirSync(tmp), copie = join(tmp, nom ?? '');
    if (!nom || !existsSync(join(copie, 'manifeste.json'))) throw new Error('Archive sans manifeste');
    const { fichiers } = JSON.parse(readFileSync(join(copie, 'manifeste.json'), 'utf8')), reels = await sommes(copie);
    const ecarts = [...new Set([...Object.keys(fichiers), ...Object.keys(reels)])].filter((f) => fichiers[f] !== reels[f]);
    if (ecarts.length) throw new Error(`Archive abîmée : ${ecarts.length} fichier(s), dont ${ecarts[0]}`);
    const cible = join(parent, nom);
    if (existsSync(cible)) throw new Error(`L'arbre « ${nom} » existe déjà (${cible}). Renomme-le d'abord.`);
    rmSync(join(copie, 'manifeste.json'));
    renameSync(copie, cible);
    return { nom, fichiers: Object.keys(fichiers).length };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
