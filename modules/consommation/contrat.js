// Contrat public du module consommation : où partent les tokens. N'écrit jamais dans un arbre.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ouvrirArbre, PROJET } from '../../commun/base.js';
import { pageDeposee } from '../collecte/contrat.js';
import { dossierJournaux } from './interne/journaux.js';
import { BASE, ouvrir } from './interne/schema.js';
import { relever as lireJournaux, verrou } from './interne/releve.js';
import { restaurer, sauvegarder } from './interne/sauvegarde.js';
import { donnees } from './interne/donnees.js';
import { agreger } from './interne/agreger.js';
import { TYPES } from './interne/classer.js';
import { page } from './interne/page.js';

/** Lit la suite des journaux, puis fait la copie du jour. Rend null si un relevé tourne déjà. */
export async function relever({ tout = false } = {}) {
  const base = ouvrir(), lacher = verrou(base); if (!lacher) { base.db.close(); return null; }
  let a = null; try { a = ouvrirArbre(undefined, undefined, { ecriture: false }); } catch { /* sans arbre : pages sans cote */ }
  try { const r = await lireJournaux(base, dossierJournaux(), { tout, page: (n) => a && pageDeposee(a, n) }); return { ...r, copie: sauvegarder(base) }; } finally { lacher(); a?.db.close(); base.db.close(); }
}
const lues = () => { const base = ouvrir(); try { return donnees(base); } finally { base.db.close(); } };
export const bilan = (de, a) => agreger(lues(), de, a);
const k = (n) => n == null ? '–' : n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : `${Math.round(n / 1e3)} k`;

export const commandes = {
  relever: { aide: '[--tout] lit la suite des journaux et enregistre les chiffres ; --tout relit tout, après un changement de classement', sansArbre: true, faire: async (_, o) => { const r = await relever({ tout: !!o.tout }); return r ? `${r.requetes} requête(s) nouvelle(s), ${r.fichiers} journal(aux) lu(s)${r.copie ? ` ; copie du jour : ${r.copie}` : ''}` : 'Un relevé tourne déjà'; } },
  page: { aide: 'relève, puis écrit la page de statistiques', sansArbre: true, faire: async () => { await relever(); const f = join(PROJET, 'sorties/consommation.html'); mkdirSync(join(PROJET, 'sorties'), { recursive: true }); writeFileSync(f, page(lues())); return f; } },
  bilan: { aide: '[--depuis AAAA-MM-JJ] l’essentiel, sans ouvrir la page', sansArbre: true, faire: async (_, o) => {
    await relever(); const r = bilan(o.depuis), t = r.total;
    return [`Mesuré : ${k(t.neufs)} neufs (cache écrit ${k(t.cache_ecrit)}, sortie ${k(t.sortie)}, entrée ${k(t.entree)}) ; relu en cache ${k(t.cache_lu)}`, ...r.types.slice(0, 5).map((x) => `${TYPES[x.cle]} : ${k(x.neufs)} neufs (${Math.round(100 * x.mesure / (x.neufs || 1))} % mesuré), ~${k(x.portage)} relus`),
      ...r.natures.map((n) => `${n.nature} : ~${k(n.mediane)} neufs par page (médiane de ${n.pages})`), ...r.agents.slice(0, 3).map((x) => `${x.code ?? x.nom} : ${k(x.neufs)} neufs`)]; } },
  restaurer: { aide: '<copie> remet une copie de sauvegardes/ ; la base en place est mise de côté', sansArbre: true, faire: (_, o, [f]) => { const r = restaurer(f, BASE); return `${r.n} requêtes restaurées${r.ancienne ? ` ; ancienne base : ${r.ancienne}` : ''}`; } },
};
