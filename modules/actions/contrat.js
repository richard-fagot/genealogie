// Contrat public du module actions. Seul fichier importable par les autres modules.
import './interne/schema.js';
import { lister, ajouter, repondre, reprendre, clore, oublis } from './interne/actions.js';

export { lister, ajouter, repondre, reprendre, clore };
const ligne = (x) => `n° ${x.id} ${x.titre}${x.actes.some((y) => y.manque) ? ` (${x.actes.filter((y) => y.manque).map((y) => `A${y.id}`).join(', ')})` : ''}`;
export const commandes = {
  bilan: { aide: 'réponses de l’utilisateur à traiter, puis ce qui l’attend encore', faire: (a) => {
    const l = lister(a), o = oublis(a);
    return [...l.filter((x) => x.etat === 'signalee').map((x) => `À TRAITER ${ligne(x)} : ${x.issue === 'fait' ? 'fait' : 'impossible'}${x.reponse ? `, « ${x.reponse} »` : ''}`), ...l.filter((x) => x.etat === 'a_faire').map((x) => `attend l’utilisateur : ${ligne(x)}`), o.length && `SANS IMAGE ET SANS DEMANDE : ${o.map((n) => `A${n}`).join(', ')}`].filter(Boolean).join('\n') || 'Rien en attente.';
  } },
  ajouter: { aide: '<json> {id?,genre:"deposer|demander|repondre|entretenir",titre,detail?,actes?:[n°],lien?} ajoute une action à l’utilisateur, ou corrige la n° id', json: true, faire: (a, o) => `Action n° ${ajouter(a, o)}` },
  clore: { aide: '<n°> --motif "…" action traitée ou devenue inutile', faire: (a, o, [n]) => { clore(a, +n, o.motif); return 'Noté.'; } },
};
