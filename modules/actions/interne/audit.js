// Ce qui se trace des actions de l’utilisateur (module audit).
import { suivre } from '../../audit/contrat.js';

const GENRE = { deposer: 'déposer un document', demander: 'demander un acte', repondre: 'répondre à une question', entretenir: 'entretenir le projet' }, liste = (v) => JSON.parse(v).map((n) => `A${n}`).join(', '), FAIT = { fait: 'fait', impossible: 'impossible' }, oui = () => 'oui';
suivre('actions', {
  rang: 5, cibles: (x) => ({ actes: x.actes ? JSON.parse(x.actes) : [] }), titre: (x) => `À faire n° ${x.id} : ${x.titre}`,
  champs: { titre: 'Titre', genre: ['Genre', (v) => GENRE[v]], detail: 'Détail', actes: ['Actes', liste], lien: 'Lien', issue: ['Réponse', (v) => FAIT[v]], reponse: 'Précision', motif: 'Motif de clôture', close_le: ['Close', oui] },
  dire: (l) => l.flatMap(({ avant: x, apres: y }) => !x ? 'action à faire ajoutée' : [!x.close_le && y.close_le && 'action à faire close', !x.issue && y.issue && `réponse à une action : ${FAIT[y.issue]}`, x.issue && !y.issue && 'réponse à une action reprise', x.issue && y.issue && (x.issue !== y.issue || x.reponse !== y.reponse) && 'réponse à une action changée', ['titre', 'genre', 'detail', 'actes', 'lien'].some((c) => x[c] !== y[c]) && 'action à faire corrigée']),
  // Une réponse ne se donne que dans le site.
  passe: (a) => a.db.prepare('SELECT * FROM actions ORDER BY id').all().flatMap((x) => {
    const debut = { ...x, issue: null, reponse: null, repondu_le: null, motif: null, close_le: null }, dite = { ...debut, issue: x.issue, reponse: x.reponse, repondu_le: x.repondu_le }, e = (suffixe, le, avant, apres, qui) => ({ le, origine: `actions/${x.id}${suffixe}`, ...qui, changements: [{ table: 'actions', avant, apres }] });
    return [e('', x.cree, null, debut), x.issue && e('/reponse', x.repondu_le, debut, dite, { auteur: 'Utilisateur', contexte: 'site' }), x.close_le && e('/close', x.close_le, dite, x)].filter(Boolean);
  }),
});
