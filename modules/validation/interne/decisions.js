// Propositions de Claude et décisions de l’utilisateur, un individu à la fois. Toute décision peut être annulée.
import { inserer } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import * as D from './donnees.js';
import * as F from './fiches.js';
import { ressemblants } from './ressemblants.js';
import { resoutenir } from './traces.js';

const LIENS = ['faits', 'filiations', 'unions', 'rattachements'], CHOIX = ['valide', 'a_revoir', 'rejete'];
const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p), un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
const maj = (a, id, o) => { for (const [c, v] of Object.entries(o)) a.db.prepare(`UPDATE individus SET ${c}=? WHERE id=?`).run(v, id); };
const chemin = (a, id) => `${a.dossier}/fiches/individus/${F.nomFiche(a, id)}`;

/**
 * Sans « id » : crée une fiche, sauf si quelqu'un de l'arbre lui ressemble. Claude complète alors la bonne, ou écrit pourquoi c'est une autre personne.
 * @returns {{id:string, pret:boolean, version?:string, chemin:string}}
 */
export function proposer(a, { distincte_de, ...dossier }) {
  if (!dossier.id) {
    if (distincte_de?.length && !dossier.preuves?.trim()) throw new Error('« distincte_de » demande la différence, dans « preuves »');
    const l = ressemblants(a, { ...dossier, distincte_de });
    if (l.length) throw Object.assign(new Error(`Déjà dans l’arbre ? ${l.map((x) => x.texte).join(' ; ')}. Aucune fiche créée. Si c’est elle, donne son « id » ; sinon « distincte_de »: ["id"], et la différence dans « preuves »`), { code: 'ressemble' });
  }
  const r = D.enregistrerDossier(a, dossier);
  if (r.pret) return { ...r, version: F.ouvrirDossier(a, r.id), chemin: chemin(a, r.id) };
  F.fermerDossier(a, r.id); F.ecrireFicheIndividu(a, r.id);
  return { ...r, chemin: chemin(a, r.id) };
}

/** Contradiction après validation : l'individu reste dans l'arbre, signalé. */
export function rouvrir(a, id, motif) { return signaler(a, id, motif) ? { chemin: chemin(a, id) } : { signale: true }; }
/** @returns {boolean} vrai si la personne revient devant l’utilisateur */
function signaler(a, id, motif) {
  if (!motif) throw new Error('Un motif est nécessaire');
  const i = D.individu(a, id);
  geste(a, () => {
    maj(a, id, { signale: motif });
    if (i.statut === 'valide') a.db.prepare(`INSERT INTO dossiers(individu_id,nature,avis,contradictions) VALUES(?,'contradiction',?,?)
        ON CONFLICT DO UPDATE SET nature='contradiction',avis=excluded.avis,contradictions=excluded.contradictions`).run(id, 'À réexaminer : une contradiction est apparue.', motif);
  });
  if (i.statut === 'valide' || i.statut === 'a_valider') { F.ouvrirDossier(a, id); return true; }
  F.ecrireFicheIndividu(a, id);
  return false;
}

/** Détache une mention mal rattachée. L'acte et la mention sont conservés. */
export function detacher(a, mentionId, motif) {
  if (!motif) throw new Error('Un motif est nécessaire');
  const r = un(a, "SELECT * FROM rattachements WHERE mention_id=? AND statut<>'ecarte'", mentionId);
  if (!r) throw new Error(`M${mentionId} n'est rattachée à personne`);
  return geste(a, () => {
    a.db.prepare("UPDATE rattachements SET statut='ecarte',motif=? WHERE id=?").run(motif, r.id);
    return { individu: r.individu_id, ...rouvrir(a, r.individu_id, `Mention M${mentionId} détachée : ${motif}`) };
  });
}

/** @returns {string[]} ascendants que la décision peut remettre en cause */
function appliquer(a, id, { decision, commentaire }) {
  const i = D.individu(a, id), { nature } = un(a, 'SELECT nature FROM dossiers WHERE individu_id=?', id);
  if (decision === 'valide') {
    D.appliquerIdentite(a, id);
    D.changerStatut(a, id, 'propose', 'valide');
    maj(a, id, { statut: 'valide', signale: null });
    return [];
  }
  if (decision === 'a_revoir') { if (i.statut !== 'valide') maj(a, id, { statut: 'en_cours' }); return []; }
  const motif = commentaire || 'Rejeté par l’utilisateur';
  if (nature === 'complement') { D.changerStatut(a, id, 'propose', 'ecarte', motif); return []; }
  const dessus = D.ascendants(a, id);
  D.changerStatut(a, id, 'propose', 'ecarte', motif);
  if (i.statut === 'valide') D.changerStatut(a, id, 'valide', 'ecarte', motif);
  maj(a, id, { statut: 'rejete', signale: motif });
  return dessus;
}

const refus = (code, texte) => Object.assign(new Error(texte), { code });
/** État avant décision, pour pouvoir l'annuler. */
const photographier = (a, id, dessus) => ({
  individus: [id, ...dessus].map((x) => un(a, 'SELECT id,nom,prenoms,sexe,statut,signale FROM individus WHERE id=?', x)),
  dossiers: [id, ...dessus].map((x) => un(a, 'SELECT * FROM dossiers WHERE individu_id=?', x)).filter(Boolean),
  liens: Object.fromEntries(LIENS.map((t) => [t, tous(a, `SELECT id,statut,motif FROM ${t} WHERE porteur=? ORDER BY id`, id)])),
});

/** Il reste de quoi témoigner : une personne pas encore validée, ou un élément qu'aucun acte ne porte. */
export function temoignable(a, id) {
  const i = D.individu(a, id); if (i.statut !== 'valide') return i.statut !== 'rejete' && !!un(a, 'SELECT 1 FROM dossiers WHERE individu_id=?', id);
  return LIENS.slice(0, 3).some((t) => tous(a, `SELECT 1 FROM ${t} WHERE porteur=? AND statut='propose' AND id NOT IN (SELECT cible_id FROM sources WHERE cible=? AND acte_id IS NOT NULL) LIMIT 1`, id, t).length);
}
/**
 * Décision de l’utilisateur sur un seul individu. « valide » est un témoignage : la personne est connue autrement que par un acte. Refusée si les preuves ont changé depuis la version qu'il a vue.
 * @param {{decision:'valide'|'a_revoir'|'rejete', commentaire?:string, version:string}} o
 * @returns {{nom:string, enCause:string[]}} enCause : ascendants signalés par un rejet
 */
export function decider(a, id, { decision, commentaire = '', version }) {
  const i = D.individu(a, id), nom = F.nomComplet(i), texte = commentaire.trim();
  if (!CHOIX.includes(decision)) throw refus('invalide', `Décision inconnue : ${decision}`);
  if (decision === 'a_revoir' && !texte) throw refus('invalide', 'Dis ce qu\'il faut chercher ou corriger.');
  if (!un(a, 'SELECT ouvert FROM dossiers WHERE individu_id=?', id)?.ouvert && !(decision === 'valide' && temoignable(a, id))) throw refus('perimee', `${nom} n'attend plus de décision.`);
  if (version !== F.versionDe(a, id)) {
    geste(a, () => inserer(a.db, 'decisions', { individu_id: id, version, decision, commentaire: texte, appliquee: false }));
    throw refus('perimee', `Les preuves de ${nom} ont changé depuis l'affichage. Rien n'a été appliqué : relis la fiche.`);
  }
  if (decision === 'valide' && i.statut !== 'valide' && !texte) throw refus('invalide', 'Dis comment tu connais cette personne : souvenir, témoignage, document de famille…');
  const enCause = geste(a, () => {
    const avant = photographier(a, id, decision === 'rejete' ? D.ascendants(a, id) : []);
    const n = inserer(a.db, 'decisions', { individu_id: id, version, decision, commentaire: texte, appliquee: true });
    inserer(a.db, 'decisions_avant', { decision_id: n, etat: JSON.stringify(avant) });
    const dessus = appliquer(a, id, { decision, commentaire: texte }).filter((p) => D.individu(a, p).statut !== 'rejete');
    F.fermerDossier(a, id);
    for (const p of dessus) signaler(a, p, `Dépend de ${nom}, rejeté : ${texte || 'sans commentaire'}`);
    return dessus.map((p) => F.nomComplet(D.individu(a, p)));
  });
  F.ecrireFicheIndividu(a, id);
  return { nom: F.nomComplet(D.individu(a, id)), enCause };
}

/** Dernière décision appliquée et non annulée, avec l'état d'avant. */
const derniere = (a, id) => un(a, 'SELECT d.*,v.etat FROM decisions d JOIN decisions_avant v ON v.decision_id=d.id WHERE d.individu_id=? AND d.appliquee=1 AND v.annulee IS NULL ORDER BY d.id DESC LIMIT 1', id);
/** Vrai si rien n'a été proposé depuis : sinon revenir en arrière effacerait du travail. */
function intacte(a, id, etat) {
  const dos = un(a, 'SELECT * FROM dossiers WHERE individu_id=?', id), avant = etat.dossiers.find((x) => x.individu_id === id), fond = (x) => JSON.stringify({ ...x, ouvert: 0, version: 0 });
  return !dos.ouvert && fond(dos) === fond(avant) && LIENS.every((t) => JSON.stringify(tous(a, `SELECT id FROM ${t} WHERE porteur=? ORDER BY id`, id).map((x) => x.id)) === JSON.stringify(etat.liens[t].map((x) => x.id)));
}

/** Annule la dernière décision : la personne revient à valider, comme avant. */
export function annulerDecision(a, id) {
  const d = derniere(a, id); if (!d) throw refus('invalide', 'Aucune décision à annuler.');
  const etat = JSON.parse(d.etat); if (!intacte(a, id, etat)) throw refus('perimee', 'De nouvelles preuves ont été ajoutées depuis : cette décision ne peut plus être annulée.');
  // Un ascendant sur lequel l’utilisateur s'est prononcé depuis, ou dont le dossier a changé, garde son état.
  const inchange = (i) => {
    const s = un(a, 'SELECT avis FROM dossiers WHERE individu_id=?', i.id), avant = etat.dossiers.find((y) => y.individu_id === i.id);
    return !un(a, 'SELECT 1 FROM decisions WHERE individu_id=? AND appliquee=1 AND id>?', i.id, d.id) && D.individu(a, i.id).signale?.startsWith('Dépend de') && (i.statut === 'valide' ? s?.avis.startsWith('À réexaminer') : s?.avis === avant?.avis);
  };
  const garder = new Set(etat.individus.filter((i) => i.id === id || inchange(i)).map((i) => i.id));
  geste(a, () => {
    for (const { id: x, ...i } of etat.individus) if (garder.has(x)) maj(a, x, i);
    for (const x of garder) {
      const s = etat.dossiers.find((y) => y.individu_id === x);
      if (!s) { a.db.prepare('DELETE FROM dossiers WHERE individu_id=?').run(x); continue; }
      const c = Object.keys(s).filter((k) => k !== 'individu_id'); a.db.prepare(`UPDATE dossiers SET ${c.map((k) => `${k}=?`).join(',')} WHERE individu_id=?`).run(...c.map((k) => s[k]), x);
    }
    for (const t of LIENS) for (const x of etat.liens[t]) a.db.prepare(`UPDATE ${t} SET statut=?,motif=? WHERE id=?`).run(x.statut, x.motif, x.id);
    a.db.prepare('UPDATE decisions_avant SET annulee=CURRENT_TIMESTAMP WHERE decision_id=?').run(d.id);
    // Ce qu'un acte validé soutient ne dépend pas de cette décision.
    for (const x of garder) resoutenir(a, 'individus', x); for (const t of LIENS) for (const x of etat.liens[t]) resoutenir(a, t, x.id);
  });
  for (const x of garder) F.ecrireFicheIndividu(a, x);
  return { nom: F.nomComplet(D.individu(a, id)) };
}
export const annulable = (a, id) => { const d = derniere(a, id); return !!d && intacte(a, id, JSON.parse(d.etat)); };
export const decisionsDe = (a, id) => tous(a, 'SELECT d.decision,d.commentaire,d.appliquee,d.le,v.annulee FROM decisions d LEFT JOIN decisions_avant v ON v.decision_id=d.id WHERE d.individu_id=? ORDER BY d.id', id);

/** Remarques « À revoir » en attente, avec le nom de la personne. */
export const aRevoir = (a) => D.remarques(a).map((x) => ({ ...x, nom: F.nomComplet(D.individu(a, x.id)) }));
/** Rattache une personne citée à une fiche, ou à aucune. Seul l'utilisateur l'appelle : l'identité est sûre. */
export function affecter(a, mention, id) {
  if (id && D.individu(a, id).statut === 'rejete') throw new Error('Cette personne a été rejetée de l’arbre.');
  // Pas « detacher » : il rouvrirait la fiche de l'ancienne personne comme une contradiction, alors que l'utilisateur vient de trancher.
  return geste(a, () => { const deja = un(a, "SELECT id,individu_id i FROM rattachements WHERE mention_id=? AND statut<>'ecarte'", mention); if (deja && deja.i !== id) a.db.prepare("UPDATE rattachements SET statut='ecarte',motif=? WHERE id=?").run(id ? 'L’utilisateur a choisi une autre personne' : 'L’utilisateur ne l’attribue à personne', deja.id); if (id && deja?.i !== id) D.completer(a, { id, mentions: [{ id: mention, confiance: 'prouve' }] }); });
}
