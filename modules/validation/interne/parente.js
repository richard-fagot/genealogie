// Personnes nommées dans un acte de la lignée, mais que personne n'a encore rattachées à l'arbre.
import { lecture } from '../../../commun/base.js';
import { plat } from '../../../commun/noms.js';
import { lireActe, lireMention } from '../../memoire/contrat.js';
import { individu } from './donnees.js';
import { nomComplet } from './fiches.js';
import { lignee } from './lignee.js';

const tous = (a, sql) => a.db.prepare(sql).all();
/** Pour chaque rôle de parent, les rôles de son enfant dans le même acte. */
function enfantsDe(role) {
  const m = /^(pere|mere)(?: (?:de l )?(epoux|epouse))?(?: (?:du |de la )?(defunte?|conjoint))?$/.exec(role);
  if (m) return m[2] ? [m[2]] : m[3] ? (m[3] === 'conjoint' ? ['conjoint'] : ['defunt', 'defunte']) : ['enfant', 'enfant legitime', 'defunt', 'defunte'];
  return /^(chef|chef de menage|femme)$/.test(role) ? ['fils', 'fille'] : [];
}
/** @returns {{acte, mention, role, nom, lien:'parent'|'fratrie', de:{id,nom}}[]} parents d'un ascendant direct d'abord, puis ses autres enfants */
export const parenteCitee = (a) => lecture(a, () => {
  const { racine, directs } = lignee(a), porteurs = new Map(tous(a, "SELECT mention_id m,individu_id i FROM rattachements WHERE statut<>'ecarte'").map((r) => [r.m, r.i])), vus = new Set(), l = [];
  const actes = [...new Set([...porteurs].filter(([, i]) => directs.has(i)).map(([m]) => lireMention(a, m)?.acte_id).filter(Boolean))].sort((x, y) => x - y).map((n) => [n, lireActe(a, n).mentions.map((m) => ({ ...m, r: plat(m.role) }))]);
  for (const [acte, mentions] of actes) for (const parent of mentions) {
    const roles = enfantsDe(parent.r); if (!roles.length) continue;
    const noter = (m, lien, id) => { if (!vus.has(m.id) && (m.nom || m.prenoms)) { vus.add(m.id); l.push({ acte, mention: m.id, role: m.role, nom: [m.prenoms, m.nom].filter(Boolean).join(' '), lien, de: { id, nom: nomComplet(individu(a, id)) } }); } };
    for (const enfant of mentions) if (enfant !== parent && roles.includes(enfant.r)) {
      const p = porteurs.get(parent.id), e = porteurs.get(enfant.id);
      if (!p && directs.has(e)) noter(parent, 'parent', e); else if (!e && p !== racine && directs.has(p)) noter(enfant, 'fratrie', p);
    }
  }
  return l.sort((x, y) => (x.lien === 'fratrie') - (y.lien === 'fratrie'));
});
