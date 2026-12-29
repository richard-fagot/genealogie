// Ce qui manque sur une fiche alors qu'un acte le donne, et les gestes qui le règlent.
import { jouer } from '../../../commun/regles.js';
import { chercheur, lisible } from '../../../commun/passages.js';
import { lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { inserer } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { controlerLecture, donneesLues, enregistrerDonnee, retirerDonnee } from '../../lecture/contrat.js';
import { arbitrer, arbitragesDe, completer, deplacerSource, dossier, ecrireFicheIndividu, estReconstitue, informations, nomComplet, verifier } from '../../validation/contrat.js';
import { EVENEMENTS, PARENTS, contexte, jourDe } from './contexte.js';
import { REGLES } from './regles.js';

const refus = (texte) => Object.assign(new Error(texte), { code: 'invalide' });
const ORDRE = { bloquante: 0, alerte: 1, info: 2 }, ACTE_DE = { naissance: 'NAISSANCE', bapteme: 'BAPTEME', deces: 'DECES', sepulture: 'INHUMATION', mariage: 'MARIAGE', mariage_religieux: 'MARIAGE' };

const lieuDit = (x, commune) => [x.texte, x.traduction].some((t) => t && chercheur(t).lieu(commune).length);
/** Dates à proposer pour un événement resté sans réponse. L'utilisateur choisit, passage sous les yeux ; rien n'est deviné. */
function datesPour(x, mention, nature, lues, autre) {
  const principal = nature === ACTE_DE[x.type]; if (PARENTS[nature] || (nature === 'MARIAGE' && !autre)) return [];
  const jour = jourDe(x.date), tri = [...new Map(lues.toReversed().map((d) => [d.jour, d])).values()].sort((p, q) => p.debut - q.debut);
  // Un mariage est célébré le jour de l'acte : lui seul est proposé, même écrit sans son année.
  if (nature === 'MARIAGE' && jour !== null) { const la = tri.find((d) => d.jour === jour), texte = lisible(x), [p] = la ? [] : chercheur(texte).date(x.date); return la ? [{ date: la.date, passage: la.passage }] : p ? [{ date: x.date, passage: texte.slice(...p) }] : []; }
  // La naissance d'un époux ou d'un défunt : la date qui suit « né », après son nom et avant celui d'un autre.
  const noms = principal ? [] : x.mentions.filter((m) => /^(epou|defunt)/.test(plat(m.role))).flatMap((m) => chercheur(lisible(x)).personne(m).map(([debut]) => ({ debut, id: m.id }))).sort((p, q) => p.debut - q.debut);
  const sienne = (d) => { const n = noms.findLast((y) => y.debut < d.debut), entre = plat(lisible(x).slice(Math.max(n?.debut ?? 0, d.debut - 160), d.debut)); return n?.id === mention && /\b(nee?|naissance|naquit)\b/.test(entre) && !/\b(decision|loi|decede|decedee)\b/.test(entre.split(/\bnee?\b/).at(-1)); };
  return tri.filter((d) => principal || sienne(d)).map(({ date, passage }) => ({ date, passage }));
}

/**
 * Ce que la fiche retient pour cet événement, et d'où. memeJour : l'acte confirme. repete : il redonne une date que l'utilisateur a déjà écartée. desaccord : aucune de ses dates n'est possible d'après la fiche ; « vers 1813 » en admet plusieurs.
 * conseil : l'original de l'événement l'emporte sur un acte reconstitué ; sinon rien n'est conseillé.
 */
function comparer(a, c, x, nature, individu, dates) {
  const l = c.index.get(individu).faits.filter((f) => f.type === nature && f.date), f = l.find((y) => y.retenu) ?? l[0], retabli = estReconstitue(x); if (!f || !dates.length) return { retabli };
  const jours = dates.map((d) => jourDe(d.date)), borne = lireDate(f.date), memeJour = jours.includes(jourDe(f.date)), repete = !memeJour && f.par === 'Utilisateur' && l.some((y) => y !== f && jours.includes(jourDe(y.date)));
  const actes = [...new Set(f.sources.filter((s) => s.acte).map((s) => s.acte))].map((n) => { const y = lireActe(a, n); return { id: n, type: y.type, retabli: estReconstitue(y) }; }), propre = (y) => ACTE_DE[y.type] === nature || (nature === 'NAISSANCE' && y.type === 'bapteme') || (nature === 'DECES' && y.type === 'sepulture');
  const conseil = retabli && actes.some((y) => !y.retabli && propre(y)) ? 'fiche' : !retabli && propre(x) && actes.length && actes.every((y) => y.retabli) ? 'acte' : null;
  return { retabli, fiche: { date: f.date, actes }, memeJour, repete, desaccord: !memeJour && !repete && !jours.some((j) => j >= borne.min && j <= borne.max), ...(conseil && { conseil }) };
}

/** Anomalies seulement, les plus graves d'abord. Une naissance trouvée par L5 n'est pas redite par L1. @returns {object[]} */
export function anomalies(a, portee = {}, c = contexte(a, portee)) {
  const l = jouer(REGLES, c), dit = new Set(l.filter((x) => x.regle === 'L5').map((x) => `${x.acte}|${x.individu}|${x.nature}`));
  for (const x of c.actes.values()) for (const y of controlerLecture(a, x, c.connues.get(x.id))) {
    const p = c.porteurs.get(y.mention), nature = y.regle === 'L1' ? y.natures.find((n) => n === ACTE_DE[x.type]) ?? y.natures[0] : y.natures[0];
    // Une personne qui n'est pas dans l'arbre garde ses données dans l'acte, sans alerte. Une donnée écartée ne se redemande pas.
    if (y.regle === 'L1' && (!p || y.natures.some((n) => dit.has(`${x.id}|${p.individu}|${n}`) || c.ecarts.some((e) => e.acte_id === x.id && e.individu_id === p.individu && e.nature === n)))) continue;
    // Un parent nommé dans l'acte mais sans fiche a sa propre liste : ./gen validation parente-citee.
    const autre = nature === 'MARIAGE' && x.mentions.map((m) => c.porteurs.get(m.id) && /^epou/.test(plat(m.role)) ? c.porteurs.get(m.id).individu : null).find((id) => id && id !== p.individu);
    const dates = y.regle === 'L1' ? datesPour(x, y.mention, nature, c.textes.get(x.id), autre) : [];
    l.push({ regle: y.regle, gravite: y.gravite, acte: x.id, mention: y.mention, nature, ...(p && { individu: p.individu, confiance: p.confiance }), ...(y.passage && { passage: y.passage }), ...(autre && { avec: autre }), ...(y.regle === 'L1' && { dates, ...comparer(a, c, x, nature, p.individu, dates), ...(nature === ACTE_DE[x.type] && { lieu: x.lieu }) }) });
  }
  // Le lieu de la fiche que l'acte ne porte pas se dit : l'utilisateur accepte les deux ensemble.
  // Une date relevée à l'entrée de l'acte se compare à la fiche comme une date retrouvée après coup : l'utilisateur arbitre.
  for (const y of l) if (y.regle === 'L4' && y.date && EVENEMENTS.includes(y.nature)) { const dates = [{ date: y.date, passage: y.passage }]; Object.assign(y, { dates }, comparer(a, c, c.actes.get(y.acte), y.nature, y.individu, dates)); }
  for (const y of l) if (y.regle === 'L9' && y.lieu && !lieuDit(c.actes.get(y.acte), y.lieu.split(/[,(]/)[0].trim())) delete y.lieu;
  for (const y of l) if (y.regle === 'L5' && y.lieu) { const x = c.actes.get(y.acte), commune = y.lieu.split(/[,(]/)[0].trim(); if (!lieuDit(x, commune) && !plat(x.lieu).includes(plat(commune))) y.lieuAbsent = true; }
  return l.filter((x) => !portee.individu || x.individu === portee.individu || !x.individu).sort((x, y) => ORDRE[x.gravite] - ORDRE[y.gravite] || x.acte - y.acte || (x.mention ?? 0) - (y.mention ?? 0));
}

/** Ce que montre une fiche, ou la page d'un acte : ce qui est à résoudre, et ce qui a été écarté, pour revenir dessus. @param {string|{acte:number}} quoi une personne, ou un acte */
export function aResoudre(a, quoi) {
  const portee = typeof quoi === 'string' ? { individu: quoi } : quoi, { individu, acte } = portee, c = contexte(a, portee), nom = (id) => c.index.has(id) ? nomComplet(c.index.get(id)) : null, noms = (x) => ({ ...x, ...(x.individu && { nom: nom(x.individu) }), ...(x.vers && { nomVers: nom(x.vers) }), ...(x.avec && { nomAvec: nom(x.avec) }) });
  // Une donnée à revérifier (L7) se voit sur sa propre ligne, dans la page de l'acte.
  return { alertes: anomalies(a, portee, c).filter((x) => x.regle !== 'L7').map(noms), ecartees: c.ecarts.filter((e) => acte ? e.acte_id === acte : e.individu_id === individu).map((e) => ({ ecart: e.id, individu: e.individu_id, nom: nom(e.individu_id), acte: e.acte_id, nature: e.nature, valeur: c.index.has(e.valeur) ? nom(e.valeur) : e.valeur, motif: e.motif })),
    absentes: [...c.actes.values()].flatMap((x) => donneesLues(a, x).filter((d) => d.id && d.statut !== 'lue' && d.statut !== 'incertaine' && (acte ? c.porteurs.has(d.mention) : c.porteurs.get(d.mention)?.individu === individu)).map((d) => ({ reponse: d.id, individu: c.porteurs.get(d.mention).individu, nom: nom(c.porteurs.get(d.mention).individu), acte: x.id, nature: d.nature, motif: d.motif }))) };
}

/** L'anomalie encore ouverte que vise un geste : la page affichée peut être vieille. */
function viser(a, { individu, acte, mention, nature }, date) {
  const x = anomalies(a, { individu }).find((y) => y.individu === individu && y.acte === acte && y.mention === mention && y.nature === nature && (date === undefined || y.regle === 'L1' || y.date === date));
  if (!x) throw Object.assign(new Error('Cette donnée a déjà été traitée. Recharge la fiche.'), { code: 'perimee' }); return x;
}

/**
 * Porte sur la fiche ce que l'acte dit. Le passage est revérifié ; rien ne se double, la source s'ajoute à la donnée connue.
 * Repris par l'utilisateur dans un acte déjà validé pour cette personne : jugé juste du même geste. Repris par Claude : à juger.
 */
export function reprendre(a, { individu, acte, mention, nature, date }, auteur = 'Claude') {
  const x = viser(a, { individu, acte, mention, nature }, date), sur = { confiance: x.confiance, sources: [acte] }; let fait = null;
  if (x.regle === 'L9') { geste(a, () => { deplacerSource(a, { individu, acte, type: nature, de: x.date, date: x.dates[0].date, lieu: x.lieu }); enregistrerDonnee(a, { acte, mention, nature, date: x.dates[0].date, lieu: x.lieu, passage: x.dates[0].passage }, auteur); }); return ecrireFicheIndividu(a, individu); }
  if (x.regle === 'L1') { const d = x.dates.find((y) => y.date === date); if (!d) throw refus('Choisis une des dates lues dans l’acte.'); fait = { date: d.date, lieu: x.lieu, passage: d.passage, ...connu(a, x, d.date) }; }
  else if (['L4', 'L5'].includes(x.regle)) fait = x.dates ? { ...x, ...connu(a, x, x.date) } : x; else throw refus('Cette anomalie se corrige dans l’acte.');
  const cles = () => { const i = informations(a, acte); return { valide: i.valide || i.pour.includes(individu), donnees: new Map(i.groupes.flatMap((g) => g.donnees).map((d) => [`${d.cle}|${d.valeur}`, d])) }; };
  const plus = nature === 'METIER' ? { faits: [{ type: 'METIER', valeur: fait.valeur, date: annee(a, acte), ...sur }] } : PARENTS[nature] ? { parents: [{ id: x.vers, role: PARENTS[nature], ...sur }] }
    : nature === 'MARIAGE' ? { unions: [{ conjoint: x.avec, ...sur, faits: [{ type: 'MARIAGE', date: fait.date, lieu: fait.lieu, valeur: fait.valeur, ...sur }] }] } : { faits: [{ type: nature, date: fait.date, lieu: fait.lieu, valeur: fait.valeur, ...sur }] };
  geste(a, () => {
    const avant = cles();
    if (x.regle !== 'L4') enregistrerDonnee(a, { acte, mention, nature, date: fait.date, lieu: x.regle === 'L1' ? x.lieu : x.lieuAbsent ? undefined : fait.lieu, passage: fait.passage }, auteur);
    try { completer(a, { id: individu, ...plus }); } catch (e) { throw refus(e.message); }
    if (auteur === 'Utilisateur' && avant.valide) { const neuves = [...cles().donnees].filter(([k, d]) => !avant.donnees.has(k) && !d.etat && d.qui.includes(individu)).map(([, d]) => ({ cle: d.cle, valeur: d.valeur, decision: 'valide' })); if (neuves.length) verifier(a, acte, neuves); }
  });
  for (const id of [individu, x.vers, x.avec].filter(Boolean)) ecrireFicheIndividu(a, id);
}
/**
 * L'acte et la fiche ne disent pas la même date : l'utilisateur en retient une et dit pourquoi. L'autre reste connue, avec son acte : elle peut se répéter ailleurs.
 * @param {{individu:string, acte:number, mention:number, nature:string, date:string, garder:boolean, texte:string, doute?:boolean}} o garder : la date de la fiche ; doute : le choix n'est pas sûr
 */
export function trancher(a, { garder, texte, doute = false, ...vise }, auteur = 'Utilisateur') {
  if (auteur !== 'Utilisateur') throw refus('L’utilisateur seul tranche entre deux dates.');
  const x = viser(a, vise); if (!x.fiche || x.memeJour) throw refus('La fiche n’a pas d’autre date : reprends celle de l’acte.'); if (!texte?.trim()) throw refus('Dis pourquoi tu retiens cette date.');
  const sujet = `${vise.individu}/${vise.nature.toLowerCase()}`, valeurs = () => arbitragesDe(a, vise.individu)[sujet].valeurs, tenue = valeurs().find((v) => v.retenu).valeur;
  geste(a, () => {
    reprendre(a, vise, auteur); const neuve = valeurs().find((v) => jourDe(v.valeur.split('|')[0]) === jourDe(vise.date)).valeur;
    arbitrer(a, vise.individu, { sujet, geste: 'choisir', valeur: garder ? tenue : neuve, texte, doute: !!doute }, auteur);
  });
  ecrireFicheIndividu(a, vise.individu);
}
/** Le même jour déjà sur la fiche, d'après une autre source : l'acte s'y ajoute, la donnée ne se double pas. */
function connu(a, { individu, nature, avec }, date) {
  const d = dossier(a, individu), l = nature === 'MARIAGE' ? d.unions.filter((u) => [u.a, u.b].includes(avec)).flatMap((u) => u.faits) : d.faits, f = l.find((y) => y.type === nature && jourDe(y.date) !== null && jourDe(y.date) === jourDe(date));
  return f && { date: f.date, lieu: f.lieu ?? undefined, valeur: f.valeur ?? undefined };
}
const annee = (a, n) => /\b\d{4}\b/.exec(informations(a, n).acte.date ?? '')?.[0];

/** Ne pas reprendre, en disant pourquoi. L1 : l'acte ne le dit pas. L4 et L5 : la fiche n'en veut pas. */
export function ecarter(a, { individu, acte, mention, nature, date, motif }, auteur = 'Utilisateur') {
  if (typeof motif !== 'string' || !motif.trim()) throw refus('Dis pourquoi en une phrase.');
  const x = viser(a, { individu, acte, mention, nature }, date);
  if (x.regle === 'L1') return enregistrerDonnee(a, { acte, mention, nature, statut: 'absente', motif }, auteur);
  if (!['L4', 'L5', 'L9'].includes(x.regle)) throw refus('Cette anomalie se corrige dans l’acte.');
  return geste(a, () => inserer(a.db, 'donnees_ecartees', { acte_id: acte, individu_id: individu, nature, valeur: x.date ?? x.valeur ?? x.vers, motif: motif.trim(), auteur }));
}
/** Revenir sur un « écarté » ou un « absent de l'acte » : l'alerte reparaît. */
export function retablir(a, { individu, ecart, reponse }) {
  if (reponse) { if (!aResoudre(a, individu).absentes.some((x) => x.reponse === reponse)) throw refus('Cette réponse n’existe plus : recharge la page.'); return retirerDonnee(a, reponse); }
  if (!geste(a, () => a.db.prepare('DELETE FROM donnees_ecartees WHERE id=? AND individu_id=?').run(ecart ?? 0, individu).changes)) throw refus('Cette ligne n’existe plus : recharge la page.');
}
