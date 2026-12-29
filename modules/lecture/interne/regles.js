// Contrôles d'un acte seul. Contexte : { acte, attendues, donnees }. Ajouter une règle ne demande pas de relire les autres.
import { plat } from '../../../commun/noms.js';
import { lisible } from '../../../commun/passages.js';
import { GRILLE, citee } from './donnees.js';

/** Le mot du texte qui contredit une absence. Un acte étranger se contrôle sur sa traduction ; sans elle, rien ne l'est. */
const indice = (x, nature) => { const m = Object.hasOwn(GRILLE.porte.indices, nature) ? GRILLE.porte.indices[nature] : null; return m && (x.traduction || !x.langue || plat(x.langue) === 'francais') ? new RegExp(`\\b(?:${m})\\b`).exec(plat(lisible(x)))?.[0] : undefined; };

/** @type {import('../../../commun/regles.js').Regle[]} */
export const REGLES = [
  { id: 'L1', libelle: 'Une donnée exigée n’a pas de réponse, et le texte peut en parler', gravite: 'alerte',
    controler: ({ acte, attendues, donnees }) => attendues.filter((x) => x.niveau === 'E' && x.indice && !donnees.some((d) => d.mention === x.mention && x.natures.includes(d.nature))).map(({ mention, natures }) => ({ acte: acte.id, mention, natures })) },
  { id: 'L2', libelle: 'Une donnée lue cite un passage absent de la transcription et de la traduction', gravite: 'bloquante',
    controler: ({ acte, donnees }) => donnees.filter((d) => d.id && ['lue', 'incertaine'].includes(d.statut) && !citee(acte, d.passage)).map((d) => ({ acte: acte.id, mention: d.mention, natures: [d.nature], passage: d.passage })) },
  { id: 'L3', libelle: 'Une donnée est dite absente sans motif, alors que le texte peut en parler', gravite: 'alerte',
    controler: ({ acte, donnees }) => donnees.filter((d) => d.statut === 'absente' && !d.motif && indice(acte, d.nature)).map((d) => ({ acte: acte.id, mention: d.mention, natures: [d.nature], indice: indice(acte, d.nature) })) },
];
