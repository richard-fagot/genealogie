// Ce qui se trace des relectures (module audit).
import { suivre } from '../../audit/contrat.js';

suivre('relectures', {
  rang: 0, surActe: true, cibles: (x) => ({ actes: [x.acte_id] }), titre: (x, o) => `Relecture n° ${x.id}, ${o.nom('acte', x.acte_id)}`,
  champs: { erreur: 'Échec', suite: ['À faire ensuite', (v) => JSON.parse(v).join('\n')], suite_faite: ['Suite faite', (v) => v ? 'oui' : null] },
  dire: (l) => l.map(({ avant, apres: x }) => !avant ? (x.etat === 'echec' ? 'relecture en échec' : 'acte relu') : !avant.suite_faite && x.suite_faite && 'suite de la relecture faite'),
  passe: (a) => a.db.prepare('SELECT * FROM relectures ORDER BY id').all().map((x) => {
    const avant = JSON.parse(x.avant ?? '{}'), apres = JSON.parse(x.apres ?? '{}'), { mentions: anciennes = [], ...o } = avant, { mentions = [], id: _, ...n } = apres;
    return { le: x.le, auteur: 'Claude', contexte: 'relecture', changements: [{ table: 'relectures', avant: null, apres: { ...x, suite_faite: 0 } }, ...(Object.keys(n).length ? [{ table: 'actes', avant: { id: x.acte_id, ...o }, apres: { id: x.acte_id, ...n } }] : []),
      ...mentions.map((m) => { const y = anciennes.find((z) => z.id === m.id) ?? { id: m.id }; return { table: 'mentions', avant: { ...y, acte_id: x.acte_id }, apres: { ...y, ...m, acte_id: x.acte_id } }; })] };
  }),
});
