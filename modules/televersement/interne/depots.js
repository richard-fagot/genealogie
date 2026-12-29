// Les dépôts de l’utilisateur : les noter, les montrer, les retirer. Aucune lecture ici.
import './schema.js';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { inserer, modifier } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { lireActe, vuesAvecImage } from '../../memoire/contrat.js';
import { ELEMENTS, informations, trouverId } from '../../validation/contrat.js';
import { PAGES, dossierDe, oublierRecus, pagesRecues, ranger } from './fichiers.js';

const refus = (texte) => Object.assign(new Error(texte), { code: 'invalide' });
const ouvrir = (r) => r && { ...r, pages: JSON.parse(r.pages), vues: r.vues ? JSON.parse(r.vues) : [], suite: r.suite ? JSON.parse(r.suite) : [] };
export const lireDepot = (a, n) => ouvrir(a.db.prepare('SELECT * FROM televersements WHERE id=?').get(n)) ?? null;
export const tousDepots = (a, cond = '1=1', ...p) => a.db.prepare(`SELECT * FROM televersements WHERE ${cond} ORDER BY id`).all(...p).map(ouvrir);
export const noter = (a, n, o) => geste(a, () => modifier(a.db, 'televersements', n, o));
export const exiger = (a, n) => { const d = lireDepot(a, n); if (!d || d.etat === 'retire') throw refus(`Dépôt inconnu : ${n}`); return d; };

const image = (empreinte) => new RegExp(`/${empreinte}\\.`);
/** Vue qui garde déjà exactement cette image, ou null. */
export const vueConnue = (a, empreinte, vues = vuesAvecImage(a)) => vues.find((v) => image(empreinte).test(v.image)) ?? null;
/** Actes de cette personne déjà lus sur ces mêmes images : rien à refaire. */
function dejaLus(a, individu, pages) {
  const vues = vuesAvecImage(a), l = pages.map((p) => vueConnue(a, p.empreinte, vues)); if (l.some((v) => !v)) return [];
  return [...new Set(l.flatMap((v) => v.actes))].filter((n) => informations(a, n).groupes.some((g) => g.individu === individu));
}

/**
 * Note un dépôt, sans le lire.
 * @param {{individu:string, element?:string, avec?:string, libelle?:string, acte?:number, provenance?:string, fichiers:{cle:string, nom:string}[]}} o acte : acte connu à qui il manque l'image
 * @returns {{id?:number, connus?:number[]}} connus : cette image est déjà là, avec ces actes de la personne
 */
export function deposer(a, { individu, element, avec, libelle, acte, provenance, fichiers }) {
  individu = trouverId(a, individu); if (avec) avec = trouverId(a, avec);
  // Un document sans carré classique (« autre ») est classé par Claude.
  if (!ELEMENTS.includes(element)) element = null;
  if (!Array.isArray(fichiers) || !fichiers.length) throw refus('Choisis au moins un fichier.');
  const pages = fichiers.flatMap((f) => pagesRecues(a, String(f.cle))); if (pages.length > PAGES) throw refus(`${pages.length} pages : ${PAGES} au plus pour un acte.`);
  if (new Set(pages.map((p) => p.empreinte)).size < pages.length) throw refus('Deux fois la même page : retire l’une des deux.');
  if (acte != null) { const x = lireActe(a, acte); if (!x) throw refus(`Acte inconnu : A${acte}`); if (x.vues.some((v) => v.image)) throw refus(`A${acte} a déjà son image.`); }
  else { const connus = dejaLus(a, individu, pages); if (connus.length) return { connus }; }
  const cours = tousDepots(a, "etat='attente' AND individu=?", individu).find((d) => d.pages.some((p) => pages.some((q) => q.empreinte === p.empreinte))); if (cours) throw refus('Ce document est déjà déposé, sa lecture n’est pas finie.');
  let id = null;
  try {
    geste(a, () => {
      id = inserer(a.db, 'televersements', { individu, element, avec, libelle: String(libelle ?? '').trim().slice(0, 200) || null, acte_vise: acte ?? null, provenance: String(provenance ?? '').trim().slice(0, 1000) || null, pages: '[]' });
      noter(a, id, { pages: JSON.stringify(ranger(a, id, fichiers.map((f) => ({ cle: f.cle, nom: String(f.nom ?? 'document').slice(0, 120) })))) });
    });
  } catch (e) { if (id) rmSync(dossierDe(a, id), { recursive: true, force: true }); throw e; }
  oublierRecus(a, fichiers.map((f) => f.cle));
  return { id };
}

/** L'acte lu, ses pages sont dans la mémoire : ici ne restent que les originaux convertis. */
export function alleger(a, d) {
  for (const p of d.pages) rmSync(join(a.dossier, p.fichier), { force: true });
  const dir = dossierDe(a, d.id); if (existsSync(dir) && !readdirSync(dir).length) rmSync(dir, { recursive: true });
}

/** Un dépôt pas encore lu peut être retiré, fichiers compris. Un acte écrit ne se retire pas d'ici. */
export function retirer(a, n) {
  const d = exiger(a, n); if (d.etat !== 'attente') throw refus('Cet acte est déjà enregistré : commente-le sur sa page s’il est faux.');
  noter(a, n, { etat: 'retire', pages: '[]' }); rmSync(dossierDe(a, n), { recursive: true, force: true });
}
