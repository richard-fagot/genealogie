// Ce qui se trace des avis et des initiatives (module audit).
import { compter, suivre } from '../../audit/contrat.js';

const VERDICT = { confirme: 'pas d’objection', doute: 'met en doute', indecis: 'ne peut pas conclure' }, lire = (t) => { try { return JSON.parse(t); } catch { return {}; } };
const raisons = (v) => lire(v).arguments?.map((x) => x.dit).join('\n') || null;
suivre('avis', {
  rang: 40, cibles: (x) => ({ actes: x.acte_id ? [x.acte_id] : [], individus: x.individu_id ? [x.individu_id] : [] }), titre: (x) => `Avis n° ${x.id}, ${x.titre}`,
  champs: { aveugle: ['Première conclusion', (v) => lire(v).reponse], final: ['Avis de Claude', (v) => [VERDICT[lire(v).verdict], raisons(v)].filter(Boolean).join('\n')], erreur: 'Échec', etat: ['État', (v) => ({ attente: 'en attente', echec: 'en échec', annule: 'annulé' })[v]] },
  dire: (l) => [compter(l.filter((x) => !x.avant && x.apres.etat !== 'annule').length, 'avis demandé', 'avis demandés'), ...l.filter((x) => x.avant && x.apres).map(({ avant, apres: x }) => !avant.final && x.final ? `avis de Claude rendu : ${VERDICT[lire(x.final).verdict]}` : !avant.aveugle && x.aveugle ? 'première conclusion de Claude, à l’aveugle' : avant.etat !== 'echec' && x.etat === 'echec' ? 'avis en échec' : avant.etat === 'echec' && x.etat === 'pret' ? 'avis redemandé' : avant.etat !== 'annule' && x.etat === 'annule' ? 'avis en attente annulé' : null)],
});
const SUITE = { maintenu: 'décision maintenue malgré l’avis', suivi: 'avis de Claude suivi', repondu: 'réponse à un avis de Claude', suspens: 'avis laissé en suspens', fait: 'suite d’un avis faite' };
suivre('avis_suites', {
  rang: 39, cibles: (x, o) => { const y = o.ligne('avis', x.avis_id); return { actes: y?.acte_id ? [y.acte_id] : [], individus: y?.individu_id ? [y.individu_id] : [] }; }, titre: (x, o) => `Avis n° ${x.avis_id}, ${o.ligne('avis', x.avis_id)?.titre ?? ''}`,
  champs: { nature: ['Suite', (v) => SUITE[v]], texte: 'Texte' }, dire: (l) => l.map(({ apres: x }) => x && SUITE[x.nature]),
});
suivre('initiatives', {
  rang: 41, cibles: (x) => ({ actes: x.acte_id ? [x.acte_id] : [], individus: lire(x.individus) }), titre: (x) => `Initiative n° ${x.id}`,
  champs: { texte: 'Proposition', dit: ['Ce que disent les actes', (v) => lire(v).map((y) => `A${y.acte} : « ${y.passage} »`).join('\n')], deduit: 'Ce que Claude en déduit', nouveau: ['Élément nouveau', (v) => lire(v).dit] },
  dire: (l) => compter(l.filter((x) => !x.avant).length, 'initiative de Claude', 'initiatives de Claude'),
});
const SORT = { acceptee: 'initiative de Claude acceptée', refusee: 'initiative de Claude écartée', repondu: 'réponse à une initiative de Claude', fait: 'suite d’une initiative faite' };
suivre('initiatives_suites', {
  rang: 39, cibles: (x, o) => { const y = o.ligne('initiatives', x.initiative_id); return { actes: y?.acte_id ? [y.acte_id] : [], individus: y ? lire(y.individus) : [] }; }, titre: (x) => `Initiative n° ${x.initiative_id}`,
  champs: { nature: ['Suite', (v) => SORT[v]], texte: 'Texte' }, dire: (l) => l.map(({ apres: x }) => x && SORT[x.nature]),
});
