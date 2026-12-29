// Quel geste appelle quel avis (décision 035). Le geste passe toujours : une panne d'ici ne le retient pas.
import { inserer, modifier } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { aResoudre, verifier } from '../../report/contrat.js';
import { arbitragesDe, arbitrer, dossier, informations, nomComplet } from '../../validation/contrat.js';
import { changees, distinguer, idsDe, lire } from './dossier.js';

const refus = (texte, code = 'invalide') => Object.assign(new Error(texte), { code });
const EVENEMENT = 'NAISSANCE|BAPTEME|DECES|INHUMATION|MARIAGE|MARIAGE_RELIGIEUX|DIVORCE', VITAUX = { NAISSANCE: 'naissance', BAPTEME: 'bapteme', DECES: 'deces', INHUMATION: 'inhumation' };
/** Une personne, un lien, une date d'événement : ce qui change l'arbre. Le reste entre dans l'avis d'ensemble. */
const CHANGE_L_ARBRE = new RegExp(`^(mention/\\d+/personne|lien/.+|union/[^/]+|fait/.+/(${EVENEMENT}))$`), DATE_DE_FICHE = /^[^/]+\/(naissance|bapteme|deces|inhumation)$/;
const un = (a, sql, ...p) => a.db.prepare(sql).get(...p), tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);
const objetDe = (v) => v.acte_id ? `A${v.acte_id}/${v.cle}` : v.cle, EN_VUE = "etat IN ('attente','pret')";
const donneesDe = (i) => i.groupes.flatMap((g) => g.donnees.map((d) => ({ ...d, nom: g.nom, role: g.role }))), titreDe = (d) => `${d.nom}, ${d.libelle.toLowerCase()} : ${d.texte}`, titreAvis = (a, d) => d.cle.endsWith('/personne') ? `${(d.role ?? 'personne citée').replace(/^./, (c) => c.toUpperCase())} : ${distinguer(a, d.valeur)}` : titreDe(d), fini = (i) => !!(i.valide || i.rejete || i.aCompleter);
/** Un acte ne se relit pas deux fois pour rien : la même décision, sur les mêmes pièces, a déjà son avis. */
const dejaDit = (a, objet, decision) => { const x = un(a, "SELECT * FROM avis WHERE objet=? AND sorte='contradictoire' AND etat IN ('fait','en_cours') ORDER BY id DESC LIMIT 1", objet); return !!x && lire(x.decision)?.geste === decision?.geste && lire(x.decision)?.dit === decision?.dit && !changees(a, lire(x.pieces, [])); };
const annuler = (a, x) => a.db.prepare(`UPDATE avis SET etat='annule' WHERE id=? AND ${EN_VUE}`).run(x.id);

/** Une décision à la fois par donnée : la dernière remplace celle qui attendait encore. */
export function demander(a, v, decision, { pret = false, expres = false, sorte = 'contradictoire' } = {}) {
  const objet = objetDe(v); if (!expres && dejaDit(a, objet, decision)) return null;
  return geste(a, () => {
    for (const x of tous(a, `SELECT id FROM avis WHERE objet=? AND sorte=? AND ${EN_VUE}`, objet, sorte)) annuler(a, x);
    return inserer(a.db, 'avis', { sorte, objet, acte_id: v.acte_id ?? null, individu_id: v.individu_id ?? null, cle: v.cle, valeur: v.valeur ?? null, titre: v.titre, individus: JSON.stringify([...new Set([...idsDe(v.cle), ...idsDe(v.valeur), ...(v.qui ?? []), ...(v.individu_id ? [v.individu_id] : [])])]), decision: decision && JSON.stringify(decision), etat: pret ? 'pret' : 'attente' });
  });
}
/** Les gestes ordinaires d'un acte s'ajoutent à un seul avis d'ensemble. dit null : le geste est défait. */
function verserEnsemble(a, acte, titre, l) {
  if (!l.length) return; const x = un(a, `SELECT * FROM avis WHERE acte_id=? AND sorte='ensemble' AND ${EN_VUE}`, acte), m = new Map((lire(x?.decision)?.gestes ?? []).map((g) => [g.sur, g]));
  for (const g of l) { m.delete(g.sur); if (g.dit) m.set(g.sur, g); } const decision = JSON.stringify({ gestes: [...m.values()] });
  if (x) return m.size ? modifier(a.db, 'avis', x.id, { decision }) : annuler(a, x); if (m.size) inserer(a.db, 'avis', { sorte: 'ensemble', objet: `A${acte}`, acte_id: acte, titre, decision, etat: 'attente' });
}
/** L'acte est fini : ses avis partent. L'avis d'ensemble, lui, attend d'abord la fin de la relecture, puis la prochaine ouverture du site. */
const liberer = (a, acte, tout) => a.db.prepare(`UPDATE avis SET etat='pret' WHERE acte_id=? AND etat='attente'${tout ? '' : " AND sorte='contradictoire'"}`).run(acte);
export const lancerAttente = (a, acte) => geste(a, () => Number(liberer(a, acte, true).changes));
/** À l'ouverture du site : ce qu'un arrêt a coupé reprend, et les gestes faits après coup sur un acte fini sont regardés. */
export function rattraper(a) {
  geste(a, () => { a.db.prepare("UPDATE avis SET etat='pret' WHERE etat='en_cours'").run(); for (const { acte_id: n } of tous(a, "SELECT DISTINCT acte_id FROM avis WHERE etat='attente' AND acte_id IS NOT NULL")) if (fini(informations(a, n))) liberer(a, n, true); });
}

const NATURE = { PERE: 'lien', MERE: 'lien' };
/** Une alerte ouverte sur cette donnée, ou une personne que Claude n'a pas su reconnaître avec certitude. */
function discordant(d, alertes) {
  if (d.affectation) return !['prouve', 'probable'].includes(d.affectation.confiance); const [genre, , type] = d.cle.split('/');
  return alertes.some((y) => y.individu && d.cle.includes(y.individu) && (genre === 'fait' ? y.nature === type : NATURE[y.nature] === genre));
}
const DIT = { texte: 'Texte corrigé', donnee: 'Donnée corrigée', ajout: 'Donnée ajoutée', retrait: 'Donnée retirée', revu: 'Donnée revérifiée', ecarter: 'Donnée écartée de la fiche', reprendre: 'Donnée reprise sur la fiche', garder: 'Date de la fiche gardée', retenir: 'Date de l’acte retenue' };
const JUGE = { valide: 'juste', conteste: 'faux' };
function surActe(a, acte, avant, alertes, { decisions, geste: quoi, donnee, motif }) {
  const i = informations(a, acte), titre = `Relecture de l’acte A${acte}`, etat = new Map(donneesDe(avant).map((d) => [`${d.cle}|${d.valeur}`, d])), ensemble = [], vus = new Set(); let ecartee = false;
  const contredire = (d, decision) => { if (!vus.has(d.cle)) { vus.add(d.cle); demander(a, { acte_id: acte, cle: d.cle, valeur: d.valeur, titre: titreAvis(a, d), qui: d.qui }, decision); } };
  for (const { cle, valeur, decision } of decisions ?? []) {
    const d = etat.get(`${cle}|${valeur}`); if (!d || (d.etat ?? null) === decision) continue; const sur = `${cle}|${valeur}`;
    if (!decision) { ensemble.push({ sur }); for (const x of tous(a, `SELECT id FROM avis WHERE objet=? AND ${EN_VUE}`, `A${acte}/${cle}`)) annuler(a, x); continue; }
    // « Cet acte ne concerne pas la famille » : une seule question suffit, sur la première personne.
    if (cle.endsWith('/personne') && decision === 'conteste') { if (ecartee) { ensemble.push({ sur, dit: `Jugé faux : ${titreDe(d)}` }); continue; } ecartee = true; }
    if (CHANGE_L_ARBRE.test(cle) && (decision === 'conteste' || discordant(d, alertes))) { ensemble.push({ sur }); contredire(d, { geste: decision, dit: `Jugé ${JUGE[decision]} : ${titreAvis(a, d)}` }); } else ensemble.push({ sur, dit: `Jugé ${JUGE[decision]} : ${titreAvis(a, d)}` });
  }
  if (quoi) {
    // Ce que la correction a posé : les données qui n'étaient pas là, ou qui disaient autre chose.
    const neuves = donneesDe(i).filter((d) => !d.miroir && !etat.has(`${d.cle}|${d.valeur}`)), graves = ['donnee', 'ajout', 'affectation', 'reprendre'].includes(quoi) ? neuves.filter((d) => CHANGE_L_ARBRE.test(d.cle)) : [], cible = quoi === 'affectation' ? graves.filter((d) => d.cle.endsWith('/personne')) : graves;
    const ancien = quoi === 'affectation' && donneesDe(avant).find((d) => d.cle === donnee);
    if (quoi === 'affectation' && !cible.length && ancien) contredire(ancien, { geste: 'aucune', dit: `Ce n’est pas ${distinguer(a, ancien.valeur)}, et personne d’autre de l’arbre` });
    for (const d of cible) contredire(d, { geste: quoi, dit: `${quoi === 'affectation' ? `Attribué à ${distinguer(a, d.valeur)}` : `Retenu : ${titreDe(d)}`}${ancien ? `, et non à ${distinguer(a, ancien.valeur)}` : ''}`, ...(ancien && { avant: ancien.valeur }) });
    if (!cible.length && !ancien && DIT[quoi]) ensemble.push({ sur: `${quoi}|${donnee ?? ''}`, dit: `${DIT[quoi]}${neuves.length ? ` : ${neuves.slice(0, 4).map(titreDe).join(' ; ')}` : ''}${motif ? `. Motif : ${motif}` : ''}` });
  }
  verserEnsemble(a, acte, titre, ensemble); if (fini(i)) liberer(a, acte, !fini(avant));
}
/** Un choix de valeur, un doute ou une phrase, sur la fiche d'une personne. */
function surFiche(a, individu, { sujet, geste: quoi, texte, nature, motif }) {
  const s = arbitragesDe(a, individu)[sujet], retenu = s?.valeurs?.find((y) => y.retenu)?.texte, v = { individu_id: individu, cle: sujet, titre: titreFiche(a, individu, sujet), valeur: null };
  if (quoi === 'annuler') { for (const x of tous(a, `SELECT id FROM avis WHERE objet=? AND ${EN_VUE}`, sujet)) annuler(a, x); return; }
  const choix = ['choisir', 'saisir', 'garder', 'retenir', 'ecarter'].includes(quoi), dit = choix ? `${quoi === 'ecarter' ? 'Date de l’acte écartée, retenu' : 'Retenu'} : ${retenu ?? 'valeur actuelle'}` : quoi === 'douter' ? 'Mis en doute' : 'Justification ajoutée', phrase = texte ?? motif;
  if (choix && DATE_DE_FICHE.test(sujet)) demander(a, v, { geste: quoi, dit, ...(phrase && { texte: phrase }) }, { pret: true }); else demander(a, v, { geste: quoi, dit, ...(phrase && { texte: phrase }) }, { pret: true, expres: true, sorte: 'reponse' });
}
const MOT = { naissance: 'naissance', bapteme: 'baptême', deces: 'décès', inhumation: 'inhumation', nom: 'nom', prenoms: 'prénoms', lieu: 'lieu', lien: 'lien de parenté', union: 'couple' };
function titreFiche(a, individu, sujet) {
  const [genre, b, c] = sujet.split('/'), nom = nomComplet(dossier(a, individu).individu), quoi = MOT[genre] && !(genre === 'union' && c) ? MOT[genre] : MOT[b] ?? String((genre === 'union' ? c : b) ?? '').toLowerCase().replace(/_/g, ' ');
  const retenu = arbitragesDe(a, individu)[sujet]?.valeurs?.find((y) => y.retenu)?.texte; return `${nom}, ${c === 'lieu' ? `lieu de ${quoi}` : quoi}${retenu ? ` : ${retenu}` : ''}`;
}

/**
 * Entoure un geste de l'utilisateur : le fait, puis note l'avis qu'il appelle, dans la même ligne du journal.
 * @param {{acte?:number, individu?:string, decisions?:object[], geste?:string}} vise
 */
export function autour(a, vise, faire) {
  const { acte, individu, nature } = vise, sur = individu && nature && VITAUX[nature] && ['garder', 'retenir', 'ecarter'].includes(vise.geste) ? { ...vise, sujet: `${individu}/${VITAUX[nature]}` } : vise;
  const essayer = (f) => { try { return f(); } catch (e) { console.error(`Avis non demandé : ${e.stack}`); return null; } };
  return geste(a, () => {
    const avant = acte && !sur.sujet && essayer(() => ({ i: informations(a, acte), alertes: aResoudre(a, { acte }).alertes })), r = faire();
    essayer(() => { if (sur.sujet) surFiche(a, individu, sur); else if (avant) surActe(a, acte, avant.i, avant.alertes, sur); }); return r;
  });
}
/** Le bouton « Demander un avis » : tout de suite, même sans décision. */
export function demanderSur(a, { acte, cle, valeur, individu, sujet }) {
  if (acte) {
    const d = donneesDe(informations(a, acte)).find((y) => y.cle === cle && y.valeur === valeur); if (!d) throw refus('Cette donnée a changé depuis l’affichage. Recharge la page.', 'perimee');
    return demander(a, { acte_id: acte, cle, valeur, titre: titreAvis(a, d), qui: d.qui }, d.etat ? { geste: d.etat, dit: `Jugé ${JUGE[d.etat]} : ${titreAvis(a, d)}` } : { geste: 'aucun', dit: `Pas encore jugé. La page affiche : ${titreAvis(a, d)}` }, { pret: true, expres: true });
  }
  const s = arbitragesDe(a, individu)[sujet], retenu = s?.valeurs?.find((y) => y.retenu)?.texte; return demander(a, { individu_id: individu, cle: sujet, titre: titreFiche(a, individu, sujet) }, { geste: s?.par === 'Utilisateur' ? 'choisir' : 'aucun', dit: retenu ? `${s.par === 'Utilisateur' ? 'Retenu' : 'La fiche affiche'} : ${retenu}` : `Sur la fiche : ${sujet.split('/').at(-1)}` }, { pret: true, expres: true });
}

const enCours = (a, id) => { const x = un(a, 'SELECT * FROM avis WHERE id=?', id); if (!x) throw refus('Avis inconnu'); return x; };
/** Défait la décision, si elle est toujours celle que l'avis conteste : la donnée redevient à juger, ou la règle reprend. @returns {boolean} */
function defaire(a, x) {
  if (x.acte_id) { const d = donneesDe(informations(a, x.acte_id)).find((y) => y.cle === x.cle && y.valeur === x.valeur && y.etat); if (!d) return false; verifier(a, x.acte_id, [{ cle: x.cle, valeur: x.valeur, decision: null }]); return true; }
  if (arbitragesDe(a, x.individu_id)[x.cle]?.par !== 'Utilisateur') return false; arbitrer(a, x.individu_id, { sujet: x.cle, geste: 'annuler', nature: 'choix' }, 'Utilisateur'); return true;
}
/** Maintenir, suivre, répondre, laisser en suspens. Une réponse réveille Claude, dans le même fil. */
export function suite(a, id, nature, texte, auteur = 'Utilisateur') {
  const x = enCours(a, id), t = String(texte ?? '').trim(); if (x.etat !== 'fait' || x.sur_avis) throw refus('Cet avis n’est pas encore rendu.');
  if (nature === 'maintenu' && !t) throw refus('Dis pourquoi tu maintiens ta décision.'); if (nature === 'repondu' && !t) throw refus('Écris ta réponse.');
  return geste(a, () => { const defait = nature === 'suivi' && defaire(a, x); inserer(a.db, 'avis_suites', { avis_id: id, nature, auteur, texte: t || null });
    if (nature === 'repondu') inserer(a.db, 'avis', { sorte: 'reponse', objet: x.objet, acte_id: x.acte_id, individu_id: x.individu_id, cle: x.cle, valeur: x.valeur, titre: x.titre, individus: x.individus, decision: JSON.stringify({ geste: 'repondu', dit: 'Réponse à ton avis', texte: t }), etat: 'pret', sur_avis: id }); return { defait }; });
}
export const relancer = (a, id) => { if (!geste(a, () => a.db.prepare("UPDATE avis SET etat='pret', erreur=NULL WHERE id=? AND etat='echec'").run(id).changes)) throw refus('Cet avis n’est pas en échec.'); };
/** Discuter une initiative : Claude répond dans son fil. */
export const surInitiative = (a, i, texte) => inserer(a.db, 'avis', { sorte: 'reponse', objet: `initiative/${i.id}`, acte_id: i.acte_id, individu_id: i.individus[0] ?? null, titre: `Initiative n° ${i.id}`, individus: JSON.stringify(i.individus), decision: JSON.stringify({ geste: 'repondu', dit: `Réponse à ta proposition : ${i.texte}`, texte }), etat: 'pret', sur_initiative: i.id });
