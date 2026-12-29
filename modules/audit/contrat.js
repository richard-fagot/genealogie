// Contrat public du module audit. Seul fichier importable par les autres modules.
import { geste, retenir, suivre, nommer, citer, oublis } from './interne/geste.js';
import { agir } from './interne/contexte.js';
import { lister, detailler } from './interne/lecture.js';
import { reprendre } from './interne/reprise.js';
import { enMots, enDate, compter, nombrer } from './interne/mots.js';

export { geste, retenir, suivre, nommer, citer, oublis, agir, lister, detailler, reprendre, enMots, enDate, compter, nombrer };

const paris = (le) => !le ? 'date inconnue' : le.length === 10 ? le.split('-').reverse().join('/') : new Date(`${le.replace(' ', 'T')}Z`).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
const ligne = (x) => `${paris(x.le)} ${x.auteur ?? 'auteur inconnu'}${x.contexte ? ` (${x.contexte}${x.agent ? `, ${x.agent}` : ''})` : ''} : ${x.action}${x.cibles.length ? ` | ${x.cibles.slice(0, 2).map((c) => c.nom).join(' ; ')}${x.cibles.length + x.autres > 2 ? ` et ${x.cibles.length + x.autres - 2} autre(s)` : ''}` : ''}`;
export const commandes = {
  bilan: { aide: 'combien de gestes, par qui, et les derniers', faire: (a) => { const l = a.db.prepare("SELECT coalesce(auteur,'auteur inconnu') qui,count(*) n,sum(reconstitue) r FROM audit GROUP BY auteur ORDER BY n DESC").all(); return l.length ? [`${l.reduce((n, x) => n + x.n, 0)} geste(s) dans l’arbre ${a.nom} : ${l.map((x) => `${x.qui} ${x.n}${x.r ? ` (dont ${x.r} reconstitués)` : ''}`).join(', ')}`, ...lister([a], { limite: 6 }).lignes.map(ligne)] : 'Aucun geste enregistré.'; } },
  chercher: { aide: '"mots" [--limite 10] gestes qui contiennent tous ces mots ; le contenu ne se lit que dans le site', faire: (a, o, mots) => { const r = lister([a], { texte: mots.join(' '), limite: +o.limite || 10 }); return r.lignes.length ? [...r.lignes.map(ligne), r.suite && 'Il y en a d’autres : --limite'] : 'Aucun geste.'; } },
  reprendre: { aide: '[--confirmer] reconstitue le passé depuis les tables datées ; sans --confirmer, compte seulement ; rejouable', long: true, faire: async (a, o) => { const r = await reprendre(a, { confirmer: o.confirmer === true }); return [`Arbre ${a.nom} : ${r.lignes} ligne(s) ${o.confirmer ? 'reconstituée(s)' : 'à reconstituer'}, ${r.deja} déjà au journal`, ...Object.entries(r.par).map(([t, n]) => `  ${t} : ${n}`), r.sansAuteur && `${r.sansAuteur} sans auteur connu, ${r.sansDate} sans date connue`]; } },
};
