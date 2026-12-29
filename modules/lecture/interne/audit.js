import { suivre, enDate, enMots, compter } from '../../audit/contrat.js';
import { lireMention } from '../../memoire/contrat.js';

const STATUT = { lue: 'lue', incertaine: 'lue, incertaine', illisible: 'illisible', lacune: 'lacune', absente: 'absente de l’acte', sans_objet: 'sans objet' };
suivre('donnees_lues', {
  rang: 6, surActe: true, cibles: (x) => ({ actes: [x.acte_id] }), cle: (x) => [x.acte_id, x.mention_id, x.nature, x.date, x.valeur],
  champs: { statut: ['Lecture', (v) => STATUT[v] ?? v], date: ['Date', enDate], lieu: 'Lieu', valeur: 'Valeur', passage: 'Passage', motif: 'Motif' },
  titre: (x, o) => { const m = lireMention(o.a, x.mention_id); return `${[m?.prenoms, m?.nom].filter(Boolean).join(' ') || 'Personne sans nom'}, ${enMots(x.nature)}`; },
  dire: (l) => [compter(l.filter((x) => !x.avant && x.apres.statut === 'lue').length, 'donnée lue dans l’acte', 'données lues dans l’acte'), compter(l.filter((x) => !x.avant && x.apres.statut !== 'lue').length, 'donnée dite absente de l’acte', 'données dites absentes de l’acte'), compter(l.filter((x) => x.avant && x.apres).length, 'lecture d’un acte corrigée', 'lectures d’un acte corrigées'), compter(l.filter((x) => !x.apres).length, 'lecture retirée', 'lectures retirées')],
});
const nommer = (a, id) => { const m = lireMention(a, id); return [m?.prenoms, m?.nom].filter(Boolean).join(' ') || 'personne sans nom'; };
suivre('liens_lus', {
  rang: 7, surActe: true, cibles: (x) => ({ actes: [x.acte_id] }), cle: (x) => [x.acte_id, x.mention_id, x.nature, x.vers_id], champs: { nature: ['Lien', enMots] },
  titre: (x, o) => `${nommer(o.a, x.mention_id)}, ${enMots(x.nature)} : ${nommer(o.a, x.vers_id)}`,
  dire: (l) => [compter(l.filter((x) => x.apres).length, 'lien lu dans l’acte', 'liens lus dans l’acte'), compter(l.filter((x) => !x.apres).length, 'lien lu retiré', 'liens lus retirés')],
});
