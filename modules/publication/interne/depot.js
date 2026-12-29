// Rien de familial dans les fichiers versionnés. Un signalement n'est pas une faute : l'utilisateur tranche.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET, listerArbres, ouvrirArbre } from '../../../commun/base.js';
import { nomsDe } from '../../../commun/noms.js';
import { lireIndividus } from '../../validation/contrat.js';

const CHEMIN = /(?:\/Users\/|\/home\/(?!vscode\b)|C:\\Users\\)[\w.-]+/g, MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, TEXTE = /\.(js|md|json|css|html|svg|txt|yml|yaml)$|(^|\/)[^.]+$|(^|\/)\.\w+$/;
/** Adresses sans personne derrière : exemples, robots, services d'archives. */
const NEUTRE = /noreply|@example\.|@exemple\.|^(archives|archives62|kancelaria)@/i;
const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Tous les noms des arbres de cette machine : un candidat, ou quelqu'un que l'utilisateur a écarté, a droit à la même discrétion qu'une personne validée. */
export const nomsDesArbres = (parent) => listerArbres(parent).filter((n) => n !== 'exemple').flatMap((n) => { const a = ouvrirArbre(n, parent, { ecriture: false }); try { return lireIndividus(a, ['valide', 'a_valider', 'en_cours', 'rejete']).individus.flatMap(nomsDe); } finally { a.db.close(); } });
/** Fichiers suivis par Git, et ceux qu'un « git add » prendrait. */
export const fichiersDuDepot = (racine = PROJET) => execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: racine, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter((f) => f && existsSync(join(racine, f)));

/** Ce que cherche un contrôle. Majuscule exigée : « roux » ou « blanc » sont aussi des mots. */
function motifs(noms, ignorer = []) {
  const laisser = new Set(ignorer.map((n) => n.toLowerCase())), cherches = [...new Set(noms.map((n) => n?.trim()).filter((n) => n?.length >= 4 && !laisser.has(n.toLowerCase())))].sort((x, y) => y.length - x.length);
  return [['nom de famille', cherches.length ? new RegExp(`(?<![\\p{L}\\d])(?:${cherches.flatMap((n) => [echapper(n), echapper(n.toUpperCase())]).join('|')})(?![\\p{L}\\d])`, 'gu') : null], ['adresse mail', MAIL], ['chemin privé', CHEMIN]].filter(([, m]) => m);
}
/** @param {string} fichier d'où vient le texte @returns {{fichier:string, ligne:number, quoi:string, trouve:string}[]} */
export function chercher(texte, fichier, { noms, ignorer = [], liste = motifs(noms, ignorer) }) {
  const r = [];
  texte.split('\n').forEach((t, i) => {
    // La licence nomme son auteur : c'est voulu.
    if (fichier === 'LICENSE' && t.startsWith('Required Notice:')) return;
    for (const [quoi, motif] of liste) for (const [m] of t.matchAll(motif)) if (quoi !== 'adresse mail' || !(NEUTRE.test(m) || ignorer.includes(m))) r.push({ fichier, ligne: i + 1, quoi, trouve: m });
  });
  return r;
}
/**
 * @param {{racine?:string, fichiers?:string[], noms:string[], ignorer?:string[], lire?:(f:string)=>string}} o noms : noms de famille des arbres de cette machine
 */
export function verifierDepot({ racine = PROJET, fichiers = fichiersDuDepot(racine), noms, ignorer = [], lire = (f) => readFileSync(join(racine, f), 'utf8') }) {
  const liste = motifs(noms, ignorer), nom = liste.find(([q]) => q === 'nom de famille')?.[1], r = [];
  for (const f of fichiers) {
    for (const [m] of nom ? f.matchAll(new RegExp(nom.source, 'giu')) : []) r.push({ fichier: f, ligne: 0, quoi: 'nom dans le chemin', trouve: m });
    if (TEXTE.test(f)) r.push(...chercher(lire(f), f, { ignorer, liste }));
  }
  return r;
}
