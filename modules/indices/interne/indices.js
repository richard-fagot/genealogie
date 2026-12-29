import { inserer, modifier } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { trouverId } from '../../validation/contrat.js';

const ISSUES = ['confirme', 'dementi', 'introuvable'];
const invalide = (t) => Object.assign(new Error(t), { code: 'invalide' });
const propre = (t, max, quoi) => { const x = String(t ?? '').trim(); if (x.length > max) throw invalide(`${quoi} : ${max} caractères au plus`); return x || null; };
/** @param {string} [individu] si donné, l'indice doit être à cette personne */
const exiger = (a, id, individu) => { const x = a.db.prepare('SELECT * FROM indices WHERE id=?').get(id ?? null); if (!x || (individu && x.individu_id !== individu)) throw invalide(`Indice ${id} inconnu`); return x; };

/**
 * Les indices d'une personne, ou de tout l'arbre, dans l'ordre où ils ont été notés. Ceux qui sont effacés n'y sont pas.
 * @returns {{id:number, individu:string, texte:string, temoin:string|null, cree:string, issue:'confirme'|'dementi'|'introuvable'|null, suite:string|null, actes:number[]}[]}
 */
export const lister = (a, individu = null) => a.db.prepare('SELECT * FROM indices WHERE efface_le IS NULL AND (?1 IS NULL OR individu_id=?1) ORDER BY id').all(individu)
  .map((x) => ({ id: x.id, individu: x.individu_id, texte: x.texte, temoin: x.temoin, cree: x.cree, issue: x.issue, suite: x.suite, actes: JSON.parse(x.actes) }));

/** Note un indice sur une personne, ou corrige le n° id. Un texte changé est à vérifier de nouveau. */
export function inscrire(a, { id, individu, texte, temoin }) {
  const personne = trouverId(a, individu), ligne = { texte: propre(texte, 4000, 'Indice'), temoin: propre(temoin, 200, 'Témoin') };
  if (!ligne.texte) throw invalide('Écris l’indice');
  if (!id) return geste(a, () => Number(inserer(a.db, 'indices', { individu_id: personne, ...ligne })));
  const avant = exiger(a, id, personne);
  return geste(a, () => {
    modifier(a.db, 'indices', id, ligne);
    if (avant.texte !== ligne.texte) a.db.prepare("UPDATE indices SET issue=NULL,suite=NULL,actes='[]',suivi_le=NULL WHERE id=?").run(id);
    return id;
  });
}
/** Retire l'indice de la fiche, ou l'y remet. */
export function effacer(a, id, { individu, efface = true } = {}) {
  exiger(a, id, individu); geste(a, () => a.db.prepare("UPDATE indices SET efface_le=CASE WHEN ? THEN datetime('now') END WHERE id=?").run(efface ? 1 : 0, id));
}
/** Ce que Claude a trouvé. Confirmer ou démentir demande un acte : un indice n'en devient pas un sans lui. */
export function suivre(a, id, { issue, suite, actes = [] }) {
  exiger(a, id); if (!ISSUES.includes(issue)) throw invalide(`Issue attendue : ${ISSUES.join(', ')}`);
  for (const n of actes) if (!lireActe(a, n)) throw invalide(`Acte A${n} inconnu`);
  if (issue !== 'introuvable' && !actes.length) throw invalide('Cite l’acte qui confirme ou dément'); if (!propre(suite, 4000, 'Suite')) throw invalide('Explique en une phrase (suite)');
  geste(a, () => a.db.prepare("UPDATE indices SET issue=?,suite=?,actes=?,suivi_le=datetime('now') WHERE id=?").run(issue, suite.trim(), JSON.stringify(actes), id));
}
