// File d'attente : un acte à la fois, sans jamais bloquer le site. La vérité est dans la base : un arrêt ne perd rien.
import { inserer } from '../../../commun/base.js';
import { agir, geste } from '../../audit/contrat.js';
import { actesAValider } from '../../validation/contrat.js';
import { lancer } from './claude.js';
import { appliquer } from './appliquer.js';
import { filsEnAttente, preparer, viderImages } from './dossier.js';

export function surveiller(a, { executer = lancer, fini = () => {} } = {}) {
  const file = [], echecs = new Map(); let encours = null, claude = null, ferme = false, repos = Promise.resolve();
  async function traiter(n) {
    for (let essai = 1; !ferme && filsEnAttente(a, n).length; essai++) {
      const debut = Date.now();
      try { const d = await preparer(a, n); if (ferme) return; claude = executer(a, d.demande); const { resultat, tokens } = await claude.fin; if (ferme) return; appliquer(a, n, d, resultat, { tokens, secondes: Math.round((Date.now() - debut) / 1000) }); }
      catch (e) { if (ferme) return; if (e.code === 'perimee' && essai < 3) continue; echecs.set(n, e.message); geste(a, () => inserer(a.db, 'relectures', { acte_id: n, fils: JSON.stringify(filsEnAttente(a, n).map((f) => f.id)), etat: 'echec', erreur: e.message, secondes: Math.round((Date.now() - debut) / 1000) })); return; }
      finally { claude = null; }
    }
  }
  async function tourner() { while (file.length && !ferme) { encours = file.shift(); try { await traiter(encours); } catch (e) { echecs.set(encours, e.message); } const n = encours; encours = null; fini(n); } if (!ferme) viderImages(a); }
  const prevenir = (n) => { echecs.delete(n); if (ferme || file.includes(n)) return; file.push(n); if (encours === null && file.length === 1) repos = repos.then(() => agir({ auteur: 'Claude', contexte: 'relecture' }, tourner)); };
  return { prevenir, rattraper: () => { for (const x of actesAValider(a)) if (x.attente) prevenir(x.id); },
    etat: (n) => encours === n || (encours === null && file[0] === n) ? { etat: 'en_cours' } : file.includes(n) ? { etat: 'en_file' } : echecs.has(n) ? { etat: 'echec', raison: echecs.get(n) } : null,
    attendre: () => repos, fermer: () => { ferme = true; claude?.arreter(); } };
}
