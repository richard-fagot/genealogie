// Rien de familial dans les fichiers versionnés. Un signalement n'est pas une faute : l'utilisateur tranche.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET } from '../../../commun/base.js';

const CHEMIN = /(?:\/Users\/|\/home\/(?!vscode\b)|C:\\Users\\)[\w.-]+/g, MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, TEXTE = /\.(js|md|json|css|html|svg|txt|yml|yaml)$|(^|\/)[^.]+$|(^|\/)\.\w+$/;
/** Adresses sans personne derrière : exemples, robots, services d'archives. */
const NEUTRE = /noreply|@example\.|@exemple\.|^(archives|archives62|kancelaria)@/i;
const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Fichiers suivis par Git, et ceux qu'un « git add » prendrait. */
export const fichiersDuDepot = (racine = PROJET) => execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: racine, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter((f) => f && existsSync(join(racine, f)));

/**
 * @param {{racine?:string, fichiers?:string[], noms:string[], ignorer?:string[]}} o noms : noms de famille des arbres de cette machine
 * @returns {{fichier:string, ligne:number, quoi:string, trouve:string}[]}
 */
export function verifierDepot({ racine = PROJET, fichiers = fichiersDuDepot(racine), noms, ignorer = [] }) {
  const laisser = new Set(ignorer.map((n) => n.toLowerCase())), cherches = [...new Set(noms.map((n) => n?.trim()).filter((n) => n?.length >= 4 && !laisser.has(n.toLowerCase())))].sort((x, y) => y.length - x.length), r = [];
  // Majuscule exigée : « roux » ou « blanc » sont aussi des mots.
  const nom = cherches.length ? new RegExp(`(?<![\\p{L}\\d])(?:${cherches.flatMap((n) => [echapper(n), echapper(n.toUpperCase())]).join('|')})(?![\\p{L}\\d])`, 'gu') : null;
  for (const f of fichiers) {
    for (const [m] of nom ? f.matchAll(new RegExp(nom.source, 'giu')) : []) r.push({ fichier: f, ligne: 0, quoi: 'nom dans le chemin', trouve: m });
    if (!TEXTE.test(f)) continue;
    readFileSync(join(racine, f), 'utf8').split('\n').forEach((t, i) => {
      for (const [quoi, motif] of [['nom de famille', nom], ['adresse mail', MAIL], ['chemin privé', CHEMIN]]) for (const [m] of motif ? t.matchAll(motif) : []) if (quoi !== 'adresse mail' || !NEUTRE.test(m)) r.push({ fichier: f, ligne: i + 1, quoi, trouve: m });
    });
  }
  return r;
}
