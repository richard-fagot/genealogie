// Ce que chaque acte validé a changé dans l'arbre, et l'état d'avant : revenir en arrière rend l'état exact.
// Les actes et les témoignages se superposent ; retirer l'un ne touche pas à ce que l'autre soutient.
import './schema.js';
import { inserer } from '../../../commun/base.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p), un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
const lignes = (a, cible, id) => tous(a, 'SELECT * FROM validations_actes WHERE cible=? AND cible_id=? ORDER BY le,acte_id', cible, id);

/** Personne : son statut et son dossier. Élément : son statut, son motif, et le nom qu'il remplace s'il complète une identité. */
function etatDe(a, cible, id) {
  if (cible === 'individus') return { statut: un(a, 'SELECT statut FROM individus WHERE id=?', id)?.statut, ouvert: un(a, 'SELECT ouvert FROM dossiers WHERE individu_id=?', id)?.ouvert ?? null };
  const x = un(a, `SELECT * FROM ${cible} WHERE id=?`, id); if (!x) return {};
  const champ = x.type === 'IDENTITE' ? x.valeur.split('=')[0] : null;
  return { statut: x.statut, motif: x.motif, ...(champ && { champ, qui: x.individu_id, nom: un(a, `SELECT ${champ} v FROM individus WHERE id=?`, x.individu_id).v }) };
}
function ecrire(a, cible, id, e) {
  if (cible === 'individus') { a.db.prepare('UPDATE individus SET statut=? WHERE id=?').run(e.statut, id); if (e.ouvert != null) a.db.prepare('UPDATE dossiers SET ouvert=? WHERE individu_id=?').run(e.ouvert, id);
    // Une personne qui n'est plus validée se juge de nouveau en entier.
    if (e.statut !== 'valide') a.db.prepare("UPDATE dossiers SET nature='nouveau' WHERE individu_id=?").run(id); return; }
  a.db.prepare(`UPDATE ${cible} SET statut=?,motif=? WHERE id=?`).run(e.statut, e.motif ?? null, id);
  if (e.champ) a.db.prepare(`UPDATE individus SET ${e.champ}=? WHERE id=?`).run(e.nom, e.qui);
}
/** L'état voulu par un acte, à partir de l'état présent. */
function vise(a, cible, id, apres, motif) {
  if (cible === 'individus') { const i = un(a, 'SELECT i.signale,d.nature FROM individus i LEFT JOIN dossiers d ON d.individu_id=i.id WHERE i.id=?', id); return { statut: apres, ouvert: i.signale || i.nature === 'contradiction' ? null : 0 }; }
  const x = un(a, `SELECT * FROM ${cible} WHERE id=?`, id);
  return { statut: apres, motif: motif ?? x.motif, ...(x.type === 'IDENTITE' && { champ: x.valeur.split('=')[0], qui: x.individu_id, nom: x.valeur.split(/=(.*)/s)[1] }) };
}

/** L'acte soutient cet élément. @returns {boolean} vrai si son statut a changé */
export function poser(a, acte, { cible, id, vers, cles, motif }) {
  const deja = lignes(a, cible, id), actuel = etatDe(a, cible, id), change = actuel.statut !== vers;
  // Tous les actes d'un même élément partagent l'état d'avant. Changé depuis par une autre voie : on repart du présent.
  const avant = deja.length && !change ? deja[0].avant : JSON.stringify(actuel);
  if (change) a.db.prepare('UPDATE validations_actes SET avant=? WHERE cible=? AND cible_id=?').run(avant, cible, id);
  a.db.prepare('DELETE FROM validations_actes WHERE acte_id=? AND cible=? AND cible_id=?').run(acte, cible, id);
  inserer(a.db, 'validations_actes', { acte_id: acte, cible, cible_id: id, avant, apres: vers, cles: JSON.stringify(cles) });
  if (change || cible === 'individus') ecrire(a, cible, id, vise(a, cible, id, vers, motif));
  return change;
}

/** Dans l'état gardé par une décision, remplace ce que l'acte avait posé. @returns {boolean} vrai s'il y était */
function rectifier(etat, { cible, cible_id: id, apres }, avant) {
  const x = cible === 'individus' ? etat.individus.find((i) => i.id === id) : etat.liens[cible]?.find((l) => l.id === id);
  if (x?.statut !== apres) return false;
  x.statut = avant.statut; if (cible !== 'individus') x.motif = avant.motif ?? null;
  const d = cible === 'individus' && avant.ouvert != null && etat.dossiers.find((y) => y.individu_id === id); if (d) d.ouvert = avant.ouvert;
  return true;
}
/** L'acte ne soutient plus cet élément. @returns {boolean} vrai si son statut a changé */
export function retirer(a, t) {
  a.db.prepare('DELETE FROM validations_actes WHERE acte_id=? AND cible=? AND cible_id=?').run(t.acte_id, t.cible, t.cible_id);
  const avant = JSON.parse(t.avant); if (avant.statut === t.apres || lignes(a, t.cible, t.cible_id).length) return false;
  // Une décision prise après l'acte a photographié ce qu'il avait posé : sa photo est corrigée. Un témoignage prend le relais.
  for (const d of tous(a, 'SELECT d.id,d.decision,v.etat FROM decisions d JOIN decisions_avant v ON v.decision_id=d.id WHERE d.appliquee=1 AND v.annulee IS NULL ORDER BY d.id')) {
    const etat = JSON.parse(d.etat); if (!rectifier(etat, t, avant)) continue;
    a.db.prepare('UPDATE decisions_avant SET etat=? WHERE decision_id=?').run(JSON.stringify(etat), d.id);
    if (d.decision === 'valide') return false;
  }
  if (etatDe(a, t.cible, t.cible_id).statut !== t.apres) return false;
  ecrire(a, t.cible, t.cible_id, avant); return true;
}
/** Après l'annulation d'une décision : ce qu'un acte validé soutient reste en place. */
export function resoutenir(a, cible, id) {
  const l = lignes(a, cible, id); if (!l.length) return;
  const { statut } = etatDe(a, cible, id); if (statut && statut !== l[0].apres) poser(a, l[0].acte_id, { cible, id, vers: l[0].apres, cles: JSON.parse(l[0].cles) });
}
export const tracesDe = (a, acte) => tous(a, 'SELECT * FROM validations_actes WHERE acte_id=?', acte).map((t) => ({ ...t, cles: JSON.parse(t.cles) }));
/** Actes qui valident une personne. */
export const actesValidant = (a, id) => tous(a, "SELECT acte_id n FROM validations_actes WHERE cible='individus' AND cible_id=? ORDER BY acte_id", id).map((x) => x.n);
