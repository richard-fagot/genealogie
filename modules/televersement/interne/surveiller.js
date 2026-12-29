// Lit les dépôts un par un, sans bloquer le site. La file est la base elle-même : un arrêt ne perd rien.
import { agir } from '../../audit/contrat.js';
import { lancer } from './forme.js';
import { appliquer, appliquerReste } from './appliquer.js';
import { exiger, lireDepot, noter, tousDepots } from './depots.js';
import { demander, demanderReste, viderTravail } from './dossier.js';

const PRET = "erreur IS NULL AND (etat='attente' OR (etat='lu' AND reste=1))";
export function surveiller(a, { executer = lancer, fini = () => {} } = {}) {
  let encours = null, claude = null, ferme = false, tourne = false, repos = Promise.resolve();
  async function traiter(d) {
    const debut = Date.now(), passage = d.etat === 'attente' ? 'acte' : 'reste';
    try {
      const demande = await (passage === 'acte' ? demander : demanderReste)(a, d); if (ferme) return;
      claude = executer(a, passage, demande); const { resultat, tokens } = await claude.fin; if (ferme || lireDepot(a, d.id).etat === 'retire') return;
      await (passage === 'acte' ? appliquer : appliquerReste)(a, d.id, resultat, { tokens, secondes: Math.round((Date.now() - debut) / 1000) });
    } catch (e) { if (!ferme && lireDepot(a, d.id).etat !== 'retire') noter(a, d.id, { erreur: e.message.slice(0, 500), secondes: d.secondes + Math.round((Date.now() - debut) / 1000) }); }
    finally { claude = null; }
  }
  /** Un acte attendu par l’utilisateur passe avant les autres actes des pages déjà lues. */
  const suivant = () => tousDepots(a, PRET).sort((x, y) => (x.etat === 'lu') - (y.etat === 'lu') || x.id - y.id)[0];
  async function tourner() { try { for (let d; !ferme && (d = suivant());) { encours = d.id; await traiter(d); encours = null; if (!ferme) fini(d.id); } } finally { tourne = false; encours = null; } if (!ferme) viderTravail(a); }
  const reveiller = () => { if (ferme || tourne) return; tourne = true; repos = repos.then(() => agir({ auteur: 'Claude', contexte: 'lecture d’un dépôt' }, tourner)); };
  return { reveiller, relancer: (n) => { exiger(a, n); noter(a, n, { erreur: null }); reveiller(); },
    /** Ce que fait Claude pour un dépôt. */
    etat: (n) => { const d = exiger(a, n); return d.etat === 'lu' ? 'lu' : d.erreur ? 'echec' : encours === n || (encours === null && tourne && suivant()?.id === n) ? 'en_cours' : 'en_file'; },
    attendre: () => repos, fermer: () => { ferme = true; claude?.arreter(); } };
}
