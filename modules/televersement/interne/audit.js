// Ce qui se trace des documents déposés (module audit).
import { suivre, enMots } from '../../audit/contrat.js';

const noms = (v) => [...new Set(JSON.parse(v).map((p) => p.nom))].join(', '), nommer = (x) => { const p = x.pages && x.pages !== '[]' ? noms(x.pages) : ''; return `Document n° ${x.id}${p ? ` : ${p}` : ''}`; };
suivre('televersements', {
  rang: 0, cibles: (x) => ({ individus: [x.individu], actes: [x.acte_id, x.acte_vise].filter(Boolean) }), titre: nommer,
  champs: { pages: ['Fichiers', noms], element: ['Acte attendu', enMots], libelle: 'Précision', acte_vise: ['Pour l’acte', (v, o) => o.nom('acte', v)], provenance: 'Provenance', etat: ['État', (v) => ({ attente: 'attend sa lecture', lu: 'lu', retire: 'retiré' })[v]], acte_id: ['Acte lu', (v, o) => o.nom('acte', v)], erreur: 'Échec', suite: ['À compléter', (v) => JSON.parse(v).join('\n')], suite_faite: ['Suite faite', (v) => v ? 'oui' : null] },
  dire: (l) => l.flatMap(({ avant: x, apres: y }) => !x ? 'document déposé' : [x.etat !== y.etat && { lu: 'document lu', retire: 'document retiré' }[y.etat], y.erreur && x.erreur !== y.erreur && 'lecture du document en échec', x.erreur && !y.erreur && x.etat === y.etat && x.reste === y.reste && 'lecture du document relancée', x.reste && !y.reste && 'autres actes de la page lus', !x.suite_faite && y.suite_faite && 'suite du document faite']),
  // La seule date gardée est celle du dépôt : la lecture a eu lieu, on ne sait plus quand.
  passe: (a) => a.db.prepare('SELECT * FROM televersements ORDER BY id').all().flatMap((x) => {
    const debut = { ...x, etat: 'attente', acte_id: null, erreur: null, suite: null, suite_faite: 0, reste: 0 }, ref = `televersements/${x.id}`, fin = { ...debut, etat: x.etat, acte_id: x.acte_id };
    return [{ le: x.le, auteur: 'Utilisateur', contexte: 'site', changements: [{ table: 'televersements', avant: null, apres: debut }] }, x.etat !== 'attente' && { origine: `${ref}/${x.etat}`, ...(x.etat === 'lu' ? { auteur: 'Claude', contexte: 'lecture d’un dépôt' } : { auteur: 'Utilisateur', contexte: 'site' }), changements: [{ table: 'televersements', avant: debut, apres: fin }] }].filter(Boolean);
  }),
});
