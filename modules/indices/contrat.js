// Contrat public du module indices. Seul fichier importable par les autres modules.
import './interne/schema.js';
import { lister, inscrire, effacer, suivre } from './interne/indices.js';
import { lireIndividus, nomComplet } from '../validation/contrat.js';

export { lister, inscrire, effacer, suivre };
export const commandes = {
  bilan: { aide: 'indices de l’utilisateur à exploiter, par personne', faire: (a) => {
    const l = lister(a).filter((x) => !x.issue); if (!l.length) return 'Aucun indice à exploiter.';
    const noms = new Map(lireIndividus(a, ['valide', 'a_valider', 'en_cours', 'rejete']).individus.map((i) => [i.id, nomComplet(i)]));
    return l.map((x) => `n° ${x.id} ${noms.get(x.individu)} (${x.individu.slice(0, 8)}) : « ${x.texte.replace(/\s+/g, ' ')} »${x.temoin ? `, d’après ${x.temoin}` : ''}`).join('\n');
  } },
  inscrire: { aide: '<json> {individu,texte,temoin?,id?} note un indice donné par l’utilisateur dans la conversation', json: true, faire: (a, o) => `Indice n° ${inscrire(a, o)}` },
  suivre: { aide: '<json> {id,issue:"confirme|dementi|introuvable",suite,actes?:[n°]} dit ce que l’indice a donné', json: true, faire: (a, { id, ...o }) => { suivre(a, id, o); return 'Noté.'; } },
};
