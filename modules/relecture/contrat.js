// Contrat public du module relecture. Seul fichier importable par les autres modules.
import './interne/schema.js';
import { geste } from '../audit/contrat.js';
import { zoomer } from './interne/dossier.js';
import { surveiller } from './interne/surveiller.js';

export { surveiller };
const suites = (a) => a.db.prepare('SELECT * FROM relectures WHERE suite IS NOT NULL AND suite_faite=0 ORDER BY id').all();
export const commandes = {
  zoom: { aide: '<vue> <g,h,l,h en %> [--largeur 1500] recadre une image gardée ; rend le fichier', faire: (a, o, [v, z]) => zoomer(a, +v, z?.split(',').map(Number), o.largeur ? +o.largeur : undefined) },
  traiter: { aide: 'relit tout de suite les commentaires en attente, sans le site', faire: async (a) => { const s = surveiller(a); s.rattraper(); await s.attendre(); return commandes.bilan.faire(a); } },
  bilan: { aide: 'dernières relectures, et ce qui reste à faire par la session principale', faire: (a) => [
    ...suites(a).flatMap((r) => JSON.parse(r.suite).map((t) => `À FAIRE n° ${r.id}, A${r.acte_id} : ${t}`)),
    ...a.db.prepare('SELECT * FROM relectures ORDER BY id DESC LIMIT 6').all().map((r) => `n° ${r.id} A${r.acte_id} ${r.le} : ${r.etat === 'echec' ? `ÉCHEC, ${r.erreur}` : `répondu${r.apres ? `, corrigé (${Object.keys(JSON.parse(r.apres)).join(', ')})` : ''}`}, ${r.secondes ?? '?'} s, ${r.tokens ?? '?'} tokens neufs`)].join('\n') || 'Aucune relecture.' },
  fait: { aide: '<n°> la suite demandée par cette relecture est faite', faire: (a, o, [n]) => geste(a, () => a.db.prepare('UPDATE relectures SET suite_faite=1 WHERE id=? AND suite IS NOT NULL').run(+n).changes) ? 'Noté.' : 'Relecture inconnue.' },
};
