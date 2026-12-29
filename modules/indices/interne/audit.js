// Ce qui se trace des indices (module audit).
import { suivre } from '../../audit/contrat.js';

const ISSUE = { confirme: 'confirmé', dementi: 'démenti', introuvable: 'introuvable' };
suivre('indices', {
  rang: 6, cibles: (x) => ({ individus: [x.individu_id], actes: x.actes ? JSON.parse(x.actes) : [] }), titre: (x, o) => `Indice n° ${x.id}, ${o.nom('individu', x.individu_id)}`,
  champs: { texte: 'Indice', temoin: 'Témoin', issue: ['Issue', (v) => ISSUE[v]], suite: 'Suite', actes: ['Actes', (v) => JSON.parse(v).map((n) => `A${n}`).join(', ')], efface_le: ['Effacé', () => 'oui'] },
  dire: (l) => l.flatMap(({ avant: x, apres: y }) => !x ? 'indice noté' : [x.texte !== y.texte || x.temoin !== y.temoin ? 'indice modifié' : null, !x.efface_le && y.efface_le && 'indice effacé', x.efface_le && !y.efface_le && 'indice remis', y.issue && (x.issue !== y.issue || x.suite !== y.suite || x.actes !== y.actes) && `suite donnée à un indice : ${ISSUE[y.issue]}`]),
  passe: (a) => a.db.prepare('SELECT * FROM indices ORDER BY id').all().flatMap((x) => {
    const debut = { ...x, issue: null, suite: null, actes: '[]', suivi_le: null, efface_le: null }, suivi = { ...x, efface_le: null }, e = (suffixe, le, avant, apres) => ({ le, origine: `indices/${x.id}${suffixe}`, changements: [{ table: 'indices', avant, apres }] });
    return [e('', x.cree, null, debut), x.suivi_le && e('/suite', x.suivi_le, debut, suivi), x.efface_le && e('/efface', x.efface_le, suivi, x)].filter(Boolean);
  }),
});
