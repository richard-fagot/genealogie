// Introuvable, sans objet, en attente, attendu : ce que l’utilisateur ou Claude dit d'un acte cherché. Claude propose, l’utilisateur seul confirme.
import './schema.js';
import { inserer } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { ELEMENTS, trouverId } from '../../validation/contrat.js';

const ETATS = ['introuvable', 'sans_objet', 'attente', 'attendu'], GRIS = ['introuvable', 'sans_objet'];
const invalide = (t) => Object.assign(new Error(t), { code: 'invalide' });
const propre = (t, max, quoi) => { const x = String(t ?? '').trim(); if (x.length > max) throw invalide(`${quoi} : ${max} caractères au plus`); return x || null; };
const lire = (x) => ({ id: x.id, individu: x.individu_id, element: x.element, avec: x.avec, libelle: x.libelle, lieu: x.lieu, etat: x.etat, motif: x.motif, echeance: x.echeance, auteur: x.auteur, confirmee: GRIS.includes(x.etat) ? !!x.confirmee_le : true, cree: x.cree });

/** Les affirmations en cours, dans l'ordre où elles ont été faites. */
export const lister = (a) => a.db.prepare('SELECT * FROM elements_declares WHERE retiree_le IS NULL AND refusee_le IS NULL ORDER BY id').all().map(lire);
/** Les actes que l’utilisateur a remis à chercher. */
export const listerRemis = (a) => a.db.prepare('SELECT individu_id individu, element, avec, libelle FROM elements_remis WHERE annule_le IS NULL ORDER BY id').all();
/** @param {string} [individu] si donné, l'affirmation doit être à cette personne */
const exiger = (a, id, individu) => { const x = a.db.prepare('SELECT * FROM elements_declares WHERE id=? AND retiree_le IS NULL AND refusee_le IS NULL').get(id ?? null); if (!x || (individu && x.individu_id !== individu)) throw invalide('Cette ligne n’est plus à jour : recharge la page.'); return x; };

/**
 * Remplace ce qui était dit du même acte. Dit par l’utilisateur : confirmé aussitôt. Dit par Claude : « introuvable » et « sans objet » attendent l’utilisateur.
 * « a_chercher », par l’utilisateur seul et sans motif : annule ce qui barrait l'acte, calcul compris. Son « sans objet » y met fin ; « introuvable » non : l'acte a bien existé.
 * @returns {number|null} l'affirmation enregistrée ; null pour « a_chercher »
 * @param {{individu:string, element:string, etat:string, motif?:string, avec?:string, libelle?:string, lieu?:string, echeance?:string}} o
 */
export function declarer(a, o, auteur) {
  const l = { individu_id: trouverId(a, o.individu), element: o.element, avec: o.avec ? trouverId(a, o.avec) : null, libelle: propre(o.libelle, 120, 'Libellé'), lieu: propre(o.lieu, 120, 'Lieu'), etat: o.etat, motif: propre(o.motif, 1000, 'Motif'), echeance: propre(o.echeance, 40, 'Échéance'), auteur };
  if (!ELEMENTS.includes(l.element)) throw invalide(`Élément inconnu : « ${l.element} ». Attendu : ${ELEMENTS.join(', ')}`);
  const remise = l.etat === 'a_chercher'; if (remise && auteur !== 'Utilisateur') throw invalide('Seul l’utilisateur remet un acte à chercher.');
  if (!remise && !ETATS.includes(l.etat)) throw invalide(`État inconnu : « ${l.etat} ». Attendu : ${ETATS.join(', ')}`);
  if (!remise && !l.motif) throw invalide('Écris le motif'); if (l.etat === 'attendu' && !(l.libelle && l.lieu)) throw invalide('Un carré ajouté demande un libellé et un lieu');
  return geste(a, () => {
    const meme = a.db.prepare('SELECT * FROM elements_declares WHERE individu_id=? AND element=? AND avec IS ? AND libelle IS ? AND (etat=\'attendu\')=? ORDER BY id').all(l.individu_id, l.element, l.avec, l.libelle, l.etat === 'attendu' ? 1 : 0), actives = meme.filter((x) => !x.retiree_le && !x.refusee_le);
    const remis = a.db.prepare('SELECT id FROM elements_remis WHERE individu_id=? AND element=? AND avec IS ? AND libelle IS ? AND annule_le IS NULL').get(l.individu_id, l.element, l.avec, l.libelle);
    if (auteur === 'Claude') {
      if (remis && l.etat === 'sans_objet') throw invalide('L’utilisateur a remis cet acte à chercher : il a donc un objet.');
      if (actives.some((x) => x.confirmee_le || x.auteur === 'Utilisateur')) throw invalide('L’utilisateur a déjà tranché : lui seul peut changer cette ligne.');
      if (meme.some((x) => (x.refusee_le || (x.retiree_le && x.confirmee_le)) && x.etat === l.etat && x.motif === l.motif)) throw invalide('L’utilisateur a refusé cette proposition : il faut un motif nouveau.');
    }
    for (const x of actives) a.db.prepare("UPDATE elements_declares SET retiree_le=datetime('now') WHERE id=?").run(x.id);
    if (remise) { if (!remis) inserer(a.db, 'elements_remis', { individu_id: l.individu_id, element: l.element, avec: l.avec, libelle: l.libelle }); return null; }
    if (remis && auteur === 'Utilisateur' && l.etat === 'sans_objet') a.db.prepare("UPDATE elements_remis SET annule_le=datetime('now') WHERE id=?").run(remis.id);
    const id = inserer(a.db, 'elements_declares', l); if (auteur === 'Utilisateur') confirmer(a, id);
    return id;
  });
}
/** Geste de l’utilisateur dans le site. Aucune commande n'y mène. */
export function confirmer(a, id, individu) { exiger(a, id, individu); geste(a, () => a.db.prepare("UPDATE elements_declares SET confirmee_le=datetime('now') WHERE id=?").run(id)); }
/** Geste de l’utilisateur dans le site : refuser une proposition, ou annuler ce qui était dit. */
export function retirer(a, id, individu) { const x = exiger(a, id, individu); geste(a, () => a.db.prepare(`UPDATE elements_declares SET ${x.auteur === 'Claude' && !x.confirmee_le ? 'refusee_le' : 'retiree_le'}=datetime('now') WHERE id=?`).run(id)); }
