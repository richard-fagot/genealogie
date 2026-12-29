// Ce que Claude reçoit pour lire un dépôt : les pages réduites, l'acte attendu, la personne et ses proches.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { nomZone, recadrerVers } from '../../../commun/images.js';
import { lireActe } from '../../memoire/contrat.js';
import { informations, lireIndividus, nomComplet } from '../../validation/contrat.js';
import { exiger } from './depots.js';

const TOUS = ['valide', 'a_valider', 'en_cours'], travail = (a) => join(a.dossier, 'cache', 'televersement');
export const court = (id) => id.slice(0, 8);
/** Recadre une page d'un dépôt dans le dossier de travail. zone = gauche, haut, largeur, hauteur en %. */
export function zoomer(a, n, page, zone = [0, 0, 100, 100], largeur = 1500) {
  const p = exiger(a, n).pages[page - 1]; if (!p) throw new Error(`Page ${page} inconnue dans le dépôt ${n}`);
  return recadrerVers({ ...p, fichier: join(a.dossier, p.fichier) }, zone, largeur, join(travail(a), nomZone(`d${n}-p${page}`, zone, largeur)));
}
export const viderTravail = (a) => rmSync(travail(a), { recursive: true, force: true });
const images = (a, d) => Promise.all(d.pages.map(async (p, i) => ({ page: i + 1, nom_du_fichier: p.nom, taille: `${p.largeur} × ${p.hauteur}`, fichier: await zoomer(a, d.id, i + 1) })));

/** La personne, ses parents, sa fratrie, ses conjoints et leurs parents, ses enfants : ceux que l'acte peut citer. */
function proches(a, id, avec) {
  const { individus, unions, filiations } = lireIndividus(a, TOUS), index = new Map(individus.map((i) => [i.id, i])), l = new Map();
  const mettre = (x, lien) => { if (x && index.has(x) && !l.has(x)) l.set(x, lien); }, parents = (x) => filiations.filter((f) => f.enfant === x), enfants = (x) => filiations.filter((f) => f.parent === x);
  mettre(id, 'LA PERSONNE de la fiche'); if (avec) mettre(avec, 'conjoint attendu dans cet acte');
  for (const u of unions) if (u.a === id || u.b === id) mettre(u.a === id ? u.b : u.a, 'conjoint');
  const conjoints = [...l.keys()].filter((x) => x !== id);
  for (const f of parents(id)) mettre(f.parent, f.role === 'pere' ? 'père' : 'mère');
  for (const f of enfants(id)) mettre(f.enfant, 'enfant');
  for (const c of conjoints) for (const f of parents(c)) mettre(f.parent, `${f.role === 'pere' ? 'père' : 'mère'} de ${nomComplet(index.get(c))}`);
  for (const f of parents(id)) { for (const g of enfants(f.parent)) mettre(g.enfant, 'frère ou sœur'); for (const g of parents(f.parent)) mettre(g.parent, 'grand-parent'); }
  const dire = (f) => [f.type, f.valeur, f.date, f.lieu].filter(Boolean).join(' | ');
  return [...l].map(([x, lien]) => { const i = index.get(x), u = unions.filter((y) => (y.a === x || y.b === x) && y.a && y.b); return { id: court(x), nom: nomComplet(i), sexe: i.sexe, lien, faits: i.faits.map(dire), unions: u.map((y) => [`avec ${court(y.a === x ? y.b : y.a)}`, ...y.faits.map(dire)].join(' | ')), parents: parents(x).map((f) => `${f.role} ${court(f.parent)}`) }; });
}

const CHAMPS = ['type', 'date', 'lieu', 'texte', 'doutes', 'lecture', 'langue', 'traduction', 'reference'];
/** L'acte tel qu'il est en base ; exploite : des personnes de l'arbre y sont déjà rattachées, Claude n'y touche plus. */
export function connaitre(a, n) {
  const x = lireActe(a, n), g = informations(a, n).groupes, de = new Map(g.flatMap((y) => y.donnees.map((d) => [+(d.cle.match(/^mention\/(\d+)\/identite$/)?.[1] ?? 0), y.individu])).filter(([m, i]) => m && i));
  return { x, de, exploite: de.size > 0 };
}
const montrer = (a, n) => { const { x, de } = connaitre(a, n); return { id: n, ...Object.fromEntries(CHAMPS.map((c) => [c, x[c] ?? null])), personnes: x.mentions.map(({ id, ...m }) => ({ mention: id, ...m, rattachee_a: de.has(id) ? court(de.get(id)) : null })) }; };

/** @returns {Promise<string>} demande du premier passage */
export async function demander(a, d) {
  const p = proches(a, d.individu, d.avec);
  return JSON.stringify({ depot: d.id, pages: await images(a, d), provenance_dite_par_utilisateur: d.provenance, attendu: d.acte_vise ? `L’image de l’acte A${d.acte_vise}, déjà transcrit` : d.element ? `${d.libelle ?? d.element} de ${p[0].nom}${d.avec ? ` avec ${p.find((x) => x.id === court(d.avec))?.nom}` : ''}` : `Un document sur ${p[0].nom}, type non précisé`,
    ...(d.acte_vise && { acte_existant: montrer(a, d.acte_vise) }), personnes_de_l_arbre: p }, null, 1);
}
/** @returns {Promise<string>} demande du second passage : les autres actes des mêmes pages */
export async function demanderReste(a, d) {
  const vus = new Set(d.vues.flatMap((v) => v.actes ?? []));
  return JSON.stringify({ depot: d.id, pages: await images(a, d), noms_de_la_famille: [...new Set(lireIndividus(a, TOUS).individus.map((i) => i.nom).filter(Boolean))].sort(), deja_transcrits: [...new Set([d.acte_id, ...vus])].map((n) => { const x = lireActe(a, n); return { id: n, type: x.type, date: x.date, personnes: x.mentions.map((m) => [m.prenoms, m.nom].filter(Boolean).join(' ')).slice(0, 4), ou: x.vues.map((v) => ({ page: d.vues.findIndex((y) => y.id === v.id) + 1, zone: v.zone })).filter((v) => v.page) }; }) }, null, 1);
}
