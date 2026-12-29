// Ce qui se trace des dépôts des agents (module audit).
import { suivre, nombrer } from '../../audit/contrat.js';

const lire = (x) => ({ nouveaux: [], connus: [], alertes: [], ...JSON.parse(x.bilan ?? '{}') }), actes = (l) => l.map((n) => `A${n}`).join(', ');
suivre('collectes', {
  rang: 0, cibles: (x) => { const b = lire(x); return { actes: [...b.nouveaux, ...b.connus] }; }, titre: (x) => `Dépôt de ${x.agent ?? 'un agent'}`,
  champs: { agent: 'Agent', bilan: ['Bilan', (v) => { const b = lire({ bilan: v }); return [b.vue && `page V${b.vue}`, b.nouveaux.length && `nouveaux : ${actes(b.nouveaux)}`, b.connus.length && `déjà connus : ${actes(b.connus)}`, b.recherche && `recherche n° ${b.recherche}`, ...b.alertes].filter(Boolean).join(' ; ') || 'page sans acte'; }] },
  dire: (l) => { const n = l.reduce((s, x) => s + lire(x.apres).nouveaux.length, 0); return `dépôt d’un agent écrit${n ? ` (${nombrer(n, 'acte relevé', 'actes relevés')})` : ''}`; },
  passe: (a) => a.db.prepare('SELECT * FROM collectes ORDER BY le').all().map((x) => { const b = lire(x); return { le: x.le, auteur: 'Claude', contexte: 'agent de recherche', agent: x.agent, couvre: b.nouveaux.map((n) => `actes/${n}`), changements: [{ table: 'collectes', avant: null, apres: x }] }; }),
});
