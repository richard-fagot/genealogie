// Ce qui se trace des éléments déclarés introuvables, sans objet ou à chercher (module audit).
import { suivre, enMots } from '../../audit/contrat.js';

const ETAT = { introuvable: 'introuvable', sans_objet: 'sans objet', attente: 'en attente', attendu: 'attendu' }, oui = () => 'oui';
const titre = (x, o) => `${x.libelle ?? enMots(x.element)}, ${o.nom('individu', x.individu_id)}${x.avec ? ` avec ${o.nom('individu', x.avec)}` : ''}`, cibles = (x) => ({ individus: [x.individu_id] });
suivre('elements_declares', {
  rang: 7, cibles, titre, champs: { etat: ['Déclaré', (v) => ETAT[v]], motif: 'Motif', lieu: 'Lieu', echeance: 'Échéance', confirmee_le: ['Confirmé', oui], refusee_le: ['Refusé', oui], retiree_le: ['Retiré', oui] },
  dire: (l) => { const remplace = l.some((x) => !x.avant); return l.flatMap(({ avant: x, apres: y }) => { const quoi = `${enMots(y.element)} ${ETAT[y.etat]}`; return !x ? `${enMots(y.element)} : déclaré ${ETAT[y.etat]}` : [!x.confirmee_le && y.confirmee_le && `confirmé : ${quoi}`, !x.refusee_le && y.refusee_le && `refusé : ${quoi}`, !x.retiree_le && y.retiree_le && !remplace && `retiré : ${quoi}`]; }); },
  // Confirmer et refuser ne se font que dans le site ; qui a retiré n'est pas gardé. Dit par l’utilisateur : confirmé du même geste.
  passe: (a) => a.db.prepare('SELECT * FROM elements_declares ORDER BY id').all().flatMap((x) => {
    const sien = x.auteur === 'Utilisateur', utilisateur = { auteur: 'Utilisateur', contexte: 'site' }, debut = { ...x, refusee_le: null, retiree_le: null, ...(!sien && { confirmee_le: null }) }, dit = { ...debut, confirmee_le: x.confirmee_le }, e = (suffixe, le, avant, apres, qui) => ({ le, origine: `elements_declares/${x.id}${suffixe}`, ...qui, changements: [{ table: 'elements_declares', avant, apres }] });
    return [e('', x.cree, null, debut, sien ? utilisateur : { auteur: 'Claude' }), !sien && x.confirmee_le && e('/confirme', x.confirmee_le, debut, dit, utilisateur), x.refusee_le && e('/refuse', x.refusee_le, dit, { ...dit, refusee_le: x.refusee_le }, utilisateur), x.retiree_le && e('/retire', x.retiree_le, dit, { ...dit, retiree_le: x.retiree_le })].filter(Boolean);
  }),
});
suivre('elements_remis', { rang: 8, cibles, titre, champs: { element: ['Remis à chercher', enMots], annule_le: ['Annulé', oui] }, dire: (l) => l.map(({ avant, apres }) => !avant ? `${enMots(apres.element)} : remis à chercher` : null) });
