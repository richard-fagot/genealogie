// Le dossier de recherche d'un arbre neuf, copié depuis modeles/.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET } from '../../../commun/base.js';

const texte = (v) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
export function valider(o) {
  const x = Object.fromEntries(['arbre', 'nom', 'prenoms', 'sexe', 'naissance'].map((c) => [c, texte(o[c])])); x.arbre = x.arbre.toLowerCase(); x.sexe = x.sexe.toUpperCase();
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(x.arbre)) throw new Error('Nom d’arbre : lettres sans accent, chiffres et tirets seulement (--arbre)');
  if (!x.nom || !x.prenoms) throw new Error('Il faut le nom et les prénoms de la personne de départ (--nom, --prenoms)');
  if (x.nom.includes(',')) throw new Error('Pas de virgule dans le nom');
  if (x.sexe && !/^[MF]$/.test(x.sexe)) throw new Error('Sexe : M, F, ou rien');
  return x;
}
/** @returns {string} chemin de famille.md, première personne remplie */
export function poserModeles(a, x, modeles = join(PROJET, 'modeles')) {
  const d = join(a.dossier, 'recherche'); mkdirSync(join(d, 'demandes'), { recursive: true }); copyFileSync(join(modeles, 'demande.md'), join(d, 'demandes', 'MODELE.md')); copyFileSync(join(modeles, 'reprise.md'), join(d, 'reprise.md'));
  const f = join(d, 'famille.md'); writeFileSync(f, readFileSync(join(modeles, 'famille.md'), 'utf8').replace('- Nom, prénoms :', () => `- Nom, prénoms : ${x.nom}, ${x.prenoms}`).replace('- Naissance (date, lieu) :', () => `- Naissance (date, lieu) :${x.naissance ? ` ${x.naissance}` : ''}`));
  return f;
}
