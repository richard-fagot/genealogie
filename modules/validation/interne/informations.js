// Les données tirées d'un acte, à vérifier par l’utilisateur une à une ou d'un bloc, et ses commentaires.
import { appliquerNoms, lireArbitrages } from './arbitrages.js';
import { createHash } from 'node:crypto';
import { lecture, inserer } from '../../../commun/base.js';
import { afficherDate, lireDate } from '../../../commun/dates.js';
import { geste } from '../../audit/contrat.js';
import { plat } from '../../../commun/noms.js';
import { lireActe, lireMention, lireReperes, situer } from '../../memoire/contrat.js';
import { lireIndividus } from './donnees.js';
import { chercheur } from '../../../commun/passages.js';
import { nomComplet, sansImage, FAIT, ecrireFicheIndividu } from './fiches.js';
import { cleFait, cleUnion, cleLien, clePersonne, valeurFait, valeurLien, valeurIdentite, verifDe } from './verifications.js';
import { appliquer, portee, resumer } from './portee.js';
import { confianceActe } from './confiance.js';
import { motsAbsents, raisonDe, refusees } from './affectations.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p), un = (a, sql, ...p) => a.db.prepare(sql).get(...p);
const refus = (code, texte) => Object.assign(new Error(texte), { code });
const titre = (t) => FAIT[t] ?? t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' ');

const ROLE = { pere: 'père', mere: 'mère', epoux: 'époux', epouse: 'épouse', temoin: 'témoin', declarant: 'déclarant', declarante: 'déclarante', defunt: 'défunt', defunte: 'défunte', pere_epoux: 'père de l’époux', mere_epoux: 'mère de l’époux', pere_epouse: 'père de l’épouse', mere_epouse: 'mère de l’épouse' };
const dire = (role) => role ? ROLE[role] ?? role.replace(/_/g, ' ') : null;

/** L'arbre entier, rangé par acte cité. Sert à un acte comme à la liste. */
function contexte(a) {
  const { individus, unions, filiations } = lireIndividus(a, ['valide', 'a_valider', 'en_cours'], { brut: true }), index = new Map(individus.map((i) => [i.id, i])), par = new Map();
  const citer = (x, genre, qui) => { for (const s of x.sources) if (s.acte) { if (!par.has(s.acte)) par.set(s.acte, []); par.get(s.acte).push({ x, genre, qui, etat: s.verif }); } };
  for (const i of individus) for (const f of i.faits) citer(f, 'fait', i.id);
  // La clé d'un couple nomme toujours les deux, même si l'un a été rejeté.
  const bruts = new Map(tous(a, 'SELECT id,a,b FROM unions').map((u) => [u.id, u]));
  for (const v of unions) { const u = { ...v, brut: bruts.get(v.id) }; if (!u.faits.length) citer(u, 'union', u); for (const f of u.faits) citer(f, 'noces', u); }
  for (const f of filiations) citer(f, 'lien', f);
  const porteurs = new Map(tous(a, "SELECT mention_id,individu_id FROM rattachements WHERE statut<>'ecarte'").filter((r) => index.has(r.individu_id)).map((r) => [r.mention_id, r.individu_id]));
  const decisions = Map.groupBy(tous(a, 'SELECT * FROM verifications'), (v) => v.acte_id);
  // Refusée puis détachée : cette personne n'est plus dans cet acte, même si une donnée l'y cite encore.
  const refus = refusees(a), encore = new Set(refus.size ? [...porteurs].map(([m, id]) => `${lireMention(a, m)?.acte_id}|${id}`) : []), parties = new Set([...refus].filter((k) => !encore.has(k)));
  if (parties.size) for (const [n, l] of par) par.set(n, l.filter(({ x, genre, qui }) => !(genre === 'fait' ? [qui] : genre === 'lien' ? [x.enfant, x.parent] : [qui.a, qui.b]).some((id) => parties.has(`${n}|${id}`))));
  return { individus, unions, filiations, index, par, porteurs, decisions, refus };
}

const LIEN = { pere: 'Père de', mere: 'Mère de' }, ENFANT = { M: 'Fils de', F: 'Fille de' }, EPOUX = { M: 'Époux de', F: 'Épouse de' };
const jour = (date) => { try { const d = lireDate(date); return d?.type === 'simple' && d.min === d.max ? d.min : null; } catch { return null; } };
/** Les mots mêmes de l'acte, dans l'ordre du texte, chacun une fois. */
const citation = (texte, passages) => { const l = [...new Set(passages.map(([d, f]) => texte.slice(d, f).replace(/\s+/g, ' ').trim()))]; return l.length ? l.slice(0, 3).join(' … ') : null; };

/**
 * Données d'un acte, groupées par personne. situe : cherche aussi leur place dans le texte et dans l'image.
 * Un lien paraît chez les deux personnes : la seconde ligne est « miroir », jugée avec la première et comptée une fois.
 * « suspendu » : l'affectation d'une des personnes est refusée, la donnée attend la bonne.
 */
function lire(a, c, x, situe) {
  const nom = (id) => c.index.has(id) ? nomComplet(c.index.get(id)) : 'personne inconnue', elements = c.par.get(x.id) ?? [], T = situe && chercheur(x.texte), F = situe && x.traduction && chercheur(x.traduction), R = situe && lireReperes(a, x.id);
  const groupes = [{ nom: 'L’acte', role: null, donnees: [] }], deja = new Map(), blocs = new Map(), autour = (id, k) => blocs.get(id)?.[k] ?? [], parIndividu = new Map();
  const ajouter = (g, cle, valeur, libelle, texte, passer, { qui = [g.individu], ...plus } = {}) => {
    const k = `${cle}|${valeur}`; if (deja.get(k)?.has(g)) return; const miroir = deja.has(k); if (!miroir) deja.set(k, new Set()); deja.get(k).add(g);
    let passages = !situe ? undefined : (R.passages[cle] ? T.exact(R.passages[cle]) : passer?.(T, 'ancres', !!F) ?? []).sort((p, q) => p[0] - q[0]);
    // Âge ou date écrits dans une autre langue : le programme les trouve dans la traduction.
    const traduits = situe && F && !passages.length ? (passer?.(F, 'reperes', true) ?? []).sort((p, q) => p[0] - q[0]) : [];
    if (situe && F && !passages.length && !traduits.length) passages = passer?.(T, 'ancres') ?? [];
    g.donnees.push({ cle, valeur, libelle, texte, ...(miroir && { miroir }), qui: qui.filter(Boolean), ...plus, ...(situe && { passages, zones: passages.flatMap(([d, f]) => situer(x.texte, R.blocs, d, f)), mots: /^mention\/\d+\/(identite|personne)$/.test(cle) ? null : citation(x.texte ?? '', passages), ...(traduits.length && { traduits, motsTraduits: citation(x.traduction, traduits) }) }) });
  };
  const [acte] = groupes;
  if (x.texte) ajouter(acte, 'acte/texte', createHash('sha256').update(JSON.stringify([x.texte, null])).digest('hex').slice(0, 12), 'Transcription', 'Fidèle à l’acte');
  // La traduction se juge à part : la corriger ne remet pas la transcription en cause.
  if (x.traduction) ajouter(acte, 'acte/traduction', createHash('sha256').update(x.traduction).digest('hex').slice(0, 12), 'Traduction', 'Fidèle à la transcription');
  if (x.date) ajouter(acte, 'acte/date', x.date, 'Date de l’acte', afficherDate(x.date), (T) => T.date(x.date));
  if (x.lieu) ajouter(acte, 'acte/lieu', x.lieu, 'Lieu de l’acte', x.lieu, (T) => T.lieu(x.lieu));

  const faitsDe = (id) => elements.filter((e) => e.genre === 'fait' && e.qui === id).map((e) => e.x);
  for (const m of x.mentions) {
    const id = c.porteurs.get(m.id) ?? null, faits = id ? faitsDe(id) : [], ecrit = [m.prenoms, m.nom].filter(Boolean).join(' ') || 'Personne sans nom', g = { individu: id, mention: m.id, nom: id ? nom(id) : ecrit, role: dire(m.role), donnees: [], age: m.age };
    groupes.push(g); if (id && !parIndividu.has(id)) parIndividu.set(id, g);
    if (situe) { g.ancres = R.passages[`mention/${m.id}/identite`] ? T.exact(R.passages[`mention/${m.id}/identite`]) : T.personne(m); g.reperes = F ? F.personne(m) : []; if (id) blocs.set(id, g); }
    const noter = (quoi, valeur, libelle, passer) => { if (valeur) ajouter(g, `mention/${m.id}/${quoi}`, valeur, libelle, valeur, passer); };
    // L'affectation se juge en tête du bloc, à part de ce qui est écrit dans l'acte.
    if (id) ajouter(g, clePersonne(m.id), id, 'Personne', g.nom, (_, k) => g[k], situe ? { affectation: raisonDe(a, c, x, m) } : {});
    const absents = situe ? motsAbsents(m, x) : []; ajouter(g, `mention/${m.id}/identite`, valeurIdentite(m), 'Nom dans l’acte', ecrit, (_, k) => g[k], absents.length ? { absents } : {});
    noter('age', m.age, 'Âge', (T, k) => T.age(m.age, g[k]));
    // Le même métier ou domicile, déjà retenu comme fait de la personne, ne se vérifie qu'une fois.
    if (!faits.some((f) => f.type === 'METIER' && plat(f.valeur) === plat(m.metier))) noter('metier', m.metier, 'Métier', (T, k) => T.mots(m.metier, g[k]));
    if (!faits.some((f) => f.type === 'RESIDENCE' && plat(m.lieu).includes(plat(f.valeur || f.lieu)))) noter('lieu', m.lieu, 'Lieu', (T, k) => T.lieu(m.lieu, g[k]));
    noter('note', m.note, 'Parenté ou remarque', (T, k) => T.note(m.note, g[k]));
  }
  const chez = (id) => { if (!parIndividu.has(id)) { const g = { individu: id, nom: nom(id), role: 'cité par déduction', donnees: [], ancres: situe ? T.personne(c.index.get(id)) : [], reperes: F ? F.personne(c.index.get(id)) : [] }; blocs.set(id, g); parIndividu.set(id, g); groupes.push(g); } return parIndividu.get(id); };
  for (const { x: f, genre, qui } of elements) {
    const plus = { note: f.note }, ecrit = [f.valeur, afficherDate(f.date), f.lieu].filter(Boolean).join(', ') || 'Établi, sans précision';
    // net : sans se rabattre sur le lieu, qui cacherait une date écrite dans l'autre texte.
    const placer = (g) => (T, k, net) => {
      if (f.type === 'NOM') return T.mots(f.valeur, g?.[k]);
      // « née hier », dans un acte daté du lendemain : plus juste que le mois et l'année, écrits pour l'acte.
      if (['NAISSANCE', 'DECES'].includes(f.type) && jour(f.date) !== null && jour(f.date) + 1 === jour(x.date)) { const h = T.veille(); if (h.length) return h; }
      const v = f.valeur ? T.mots(f.valeur, g?.[k]) : [];
      // L'année d'un métier ou d'un domicile est celle de l'acte : la montrer n'apprend rien.
      const l = [...v, ...(!(v.length && ['METIER', 'RESIDENCE'].includes(f.type)) && f.date && !/^vers/.test(f.date) ? T.date(f.date, g?.[k]) : [])];
      return l.length ? l : f.type === 'NAISSANCE' && g?.age ? T.age(g.age, g?.[k]) : f.lieu && !(net && f.date) ? T.lieu(f.lieu, g?.[k]) : [];
    };
    if (genre === 'fait') { const g = chez(qui); ajouter(g, cleFait(qui, f), valeurFait(f), titre(f.type), ecrit, placer(g), plus); }
    else if (genre === 'lien') {
      const e = chez(f.enfant), p = chez(f.parent), nature = f.nature === 'biologique' ? '' : ` (${f.nature})`, deux = { ...plus, qui: [f.enfant, f.parent] };
      ajouter(e, cleLien(f), valeurLien(f), ENFANT[c.index.get(f.enfant)?.sexe] ?? 'Enfant de', `${nom(f.parent)}${nature}`, (_, k) => autour(f.parent, k), { ...deux, vers: f.parent });
      ajouter(p, cleLien(f), valeurLien(f), LIEN[f.role], `${nom(f.enfant)}${nature}`, (_, k) => autour(f.enfant, k), { ...deux, vers: f.enfant });
    }
    else {
      const l = [qui.a, qui.b].filter(Boolean); l.forEach(chez);
      for (const id of l) {
        const autre = l.find((y) => y !== id), avec = autre ? nom(autre) : 'conjoint inconnu', deux = { ...plus, qui: l, ...(autre && { vers: autre }) }, lui = (_, k) => autour(autre, k);
        if (genre === 'union') ajouter(chez(id), cleUnion(qui.brut), 'couple', EPOUX[c.index.get(id)?.sexe] ?? 'En couple avec', avec, lui, deux);
        else ajouter(chez(id), cleFait(qui.brut, f), valeurFait(f), titre(f.type), `${ecrit}, avec ${avec}`, (T, k, net) => { const d = placer(null)(T, k, net); return d.length || net ? d : l.flatMap((y) => autour(y, k)); }, deux);
      }
    }
  }
  const dec = c.decisions.get(x.id) ?? [], donnees = groupes.flatMap((g) => g.donnees), actuelles = new Set(donnees.map((d) => `${d.cle}|${d.valeur}`)), perdues = new Set(dec.filter((v) => !actuelles.has(`${v.cle}|${v.valeur}`)).map((v) => v.cle));
  for (const d of donnees) { d.etat = dec.find((v) => v.cle === d.cle && v.valeur === d.valeur)?.decision ?? null; d.modifiee = !d.etat && perdues.has(d.cle); }
  // Affectation refusée : son bloc et ses liens attendent la bonne personne. Toutes refusées : l'acte entier est écarté.
  const jugees = donnees.filter((d) => d.cle.endsWith('/personne')), refusees_ = jugees.filter((d) => d.etat === 'conteste'), rejete = jugees.length > 0 && refusees_.length === jugees.length, dehors = new Set(refusees_.map((d) => d.valeur).filter((id) => c.refus.has(`${x.id}|${id}`)));
  for (const g of groupes) { const refus = g.donnees.some((d) => refusees_.includes(d)); for (const d of g.donnees) if (!jugees.includes(d) && (rejete || refus || d.qui.some((id) => dehors.has(id)))) d.suspendu = true; }
  return groupes.filter((g) => g.donnees.length).map(({ ancres: _, reperes: ___, age: __, ...g }) => ({ ...g, etat: etatBloc(g) }));
}
/** « valide » : la bonne personne, et chaque donnée du bloc jugée, juste ou fausse. « refuse » : pas elle. Sinon « a_valider ». Une personne sans fiche n'a pas d'affectation. */
function etatBloc(g) {
  const p = g.donnees.find((d) => d.cle.endsWith('/personne')); if (p?.etat === 'conteste') return 'refuse';
  return g.donnees.every((d) => d.etat || d.suspendu) && g.donnees.some((d) => d.etat) ? 'valide' : 'a_valider';
}
const bilan = (groupes) => { const d = groupes.flatMap((g) => g.donnees).filter((x) => !x.miroir && !x.suspendu), n = (f) => d.filter(f).length; return { total: d.length, valides: n((x) => x.etat === 'valide'), contestees: n((x) => x.etat === 'conteste'), modifiees: n((x) => x.modifiee) }; };
/** Un acte est validé quand l’utilisateur a jugé chacune de ses données, justes ou fausses, sans personne ajoutée depuis. Seul endroit où cette règle s'écrit (décision 028). */
const estValide = (b, p) => b.total > 0 && b.valides + b.contestees === b.total && !p.ajoutees.length;
/** Toutes les affectations refusées : l'acte ne concerne pas la famille. */
const estRejete = (groupes) => { const l = groupes.filter((g) => g.individu && g.mention); return l.length > 0 && l.every((g) => g.etat === 'refuse'); };
/** Pour qui l'acte est validé, même si d'autres blocs attendent. */
const validePour = (groupes) => { const l = groupes.filter((g) => g.individu), non = new Set(l.filter((g) => g.etat === 'a_valider').map((g) => g.individu)); return [...new Set(l.filter((g) => g.etat === 'valide' && !non.has(g.individu)).map((g) => g.individu))]; };
/** Texte et personnes validés, mais des données ajoutées depuis, ou jamais jugées, attendent : ce qui est acquis le reste. */
const estACompleter = (groupes, p) => {
  const d = groupes.flatMap((g) => g.donnees), qui = d.filter((x) => x.cle.endsWith('/personne')); return !estValide(bilan(groupes), p) && !p.ajoutees.length && !d.some((x) => x.modifiee) && qui.some((x) => x.etat === 'valide') && [...qui, ...d.filter((x) => ['acte/texte', 'acte/traduction'].includes(x.cle))].every((x) => x.etat);
};
const etats = (groupes, p) => ({ valide: estValide(bilan(groupes), p), aCompleter: estACompleter(groupes, p), rejete: estRejete(groupes), pour: validePour(groupes) });
const exiger = (a, id) => { const x = lireActe(a, id); if (!x) throw refus('invalide', `Acte inconnu : A${id}`); return x; };

const confianceDe = (a, x) => confianceActe(x, x.mentions.flatMap((m) => tous(a, "SELECT confiance FROM rattachements WHERE mention_id=? AND statut<>'ecarte'", m.id)).map((r) => r.confiance));
/** Ce que l’utilisateur a jugé, acte par acte. pour : les personnes dont le bloc est validé. Un acte jamais touché n'y est pas. aCompleter : le texte et les personnes sont validés, il reste des données. @returns {Map<number,{valide:boolean, aCompleter:boolean, rejete:boolean, pour:string[]}>} */
export const etatsActes = (a) => lecture(a, () => { const c = contexte(a); return new Map([...c.decisions.keys()].flatMap((n) => { const x = lireActe(a, n); return x ? [[n, etats(lire(a, c, x, false), resumer(a, c, x))]] : []; })); });
/** Actes validés par l’utilisateur. @returns {Set<number>} */
export const actesValides = (a) => new Set([...etatsActes(a)].filter(([, e]) => e.valide).map(([n]) => n));

/** Tout ce que l’utilisateur voit pour vérifier un acte. */
export const informations = (a, id) => lecture(a, () => { const x = exiger(a, id), c = contexte(a), groupes = lire(a, c, x, true), portee = resumer(a, c, x), b = bilan(groupes); return { acte: x, ...etats(groupes, portee), confiance: confianceDe(a, x), portee, reperes: lireReperes(a, id).blocs.filter((b) => b.zone).map(({ vue, zone }) => ({ vue, zone })), groupes, ...b, commentaires: commentairesDe(a, id) }; });

/** Actes de l'arbre, dans l'ordre des personnes donné. */
export const actesAVerifier = (a, ordre) => lecture(a, () => {
  const c = contexte(a), vus = new Map(), noter = (acte, id) => { if (!vus.has(acte)) vus.set(acte, []); if (!vus.get(acte).includes(id)) vus.get(acte).push(id); }, de = new Map(ordre.map((id) => [id, new Set()]));
  const ajouter = (id, acte) => acte && de.get(id)?.add(acte);
  for (const [acte, l] of c.par) for (const e of l) for (const id of e.genre === 'fait' ? [e.qui] : e.genre === 'lien' ? [e.x.enfant, e.x.parent] : [e.qui.a, e.qui.b]) ajouter(id, acte);
  for (const [m, id] of c.porteurs) ajouter(id, lireMention(a, m)?.acte_id);
  for (const [id, l] of de) for (const acte of [...l].sort((x, y) => x - y)) noter(acte, id);
  const attente = new Set(enAttente(a).map((f) => f.acte_id)), reponses = new Set(fils(a).filter((f) => !f.regle && f.messages.at(-1).auteur === 'Claude').map((f) => f.acte_id));
  return [...vus].map(([n, toutes]) => { const x = lireActe(a, n), personnes = toutes.filter((id) => !c.refus.has(`${n}|${id}`)), g = lire(a, c, x, false), b = bilan(g), p = resumer(a, c, x); return { id: n, ...etats(g, p), type: x.type, date: afficherDate(x.date), lieu: x.lieu, personnes, sansImage: sansImage(x), confiance: confianceDe(a, x), reperes: lireReperes(a, n).blocs.length > 0, ...b, ...p, attente: attente.has(n), reponse: reponses.has(n) }; });
});

/** Ce qui reste à vérifier pour une personne : rappel, jamais un blocage. */
export function resteDe(a, id) {
  const { individus, unions, filiations } = lireIndividus(a, ['valide', 'a_valider', 'en_cours']), u = unions.filter((x) => x.a === id || x.b === id);
  const l = [...individus.find((i) => i.id === id)?.faits ?? [], ...u.flatMap((x) => x.faits.length ? x.faits : [x]), ...filiations.filter((f) => f.enfant === id || f.parent === id)], etats = l.map((x) => verifDe(x.sources));
  return { total: etats.filter(Boolean).length, aVerifier: etats.filter((e) => e === 'a_verifier').length, contestees: etats.filter((e) => e === 'conteste').length, actes: [...new Set(l.filter((x) => verifDe(x.sources) !== 'valide').flatMap((x) => x.sources.map((s) => s.acte)).filter(Boolean))].sort((x, y) => x - y) };
}

/** Rend ce que des jugements impliquent, puis récrit les fiches touchées. */
const avecFiches = (a, faire) => { const r = geste(a, faire), nom = (id) => ({ id, nom: nomComplet(lireNom(a, id)) }); for (const id of r.touches) ecrireFicheIndividu(a, id); return { validees: r.validees.map(nom), retirees: r.retirees.map(nom) }; };
const lireNom = (a, id) => { const i = un(a, 'SELECT * FROM individus WHERE id=?', id); return i && appliquerNoms(lireArbitrages(a), i); };

/**
 * Décisions de l’utilisateur sur des données d'un acte. Refusées en bloc si l'une a changé depuis l'affichage.
 * Les personnes que l'acte cite entrent dans l'arbre avec lui, ou en sortent s'il ne les soutient plus.
 * @param {{cle:string, valeur:string, decision:'valide'|'conteste'|null}[]} decisions null = remettre à vérifier
 * @returns {{validees:{id,nom}[], retirees:{id,nom}[]}}
 */
export function verifier(a, acte, decisions) {
  if (!Array.isArray(decisions) || !decisions.length) throw refus('invalide', 'Aucune donnée à vérifier');
  // Un lien paraît dans deux blocs : un seul jugement.
  decisions = [...new Map(decisions.map((d) => [`${d.cle}|${d.valeur}`, d])).values()];
  const x = exiger(a, acte), actuelles = new Set(lire(a, contexte(a), x, false).flatMap((g) => g.donnees).map((d) => `${d.cle}|${d.valeur}`));
  for (const d of decisions) {
    if (!['valide', 'conteste', null].includes(d.decision)) throw refus('invalide', `Décision inconnue : ${d.decision}`);
    if (!actuelles.has(`${d.cle}|${d.valeur}`)) throw refus('perimee', 'Cet acte a changé depuis l’affichage. Rien n’a été enregistré : relis-le.');
  }
  return avecFiches(a, () => { for (const d of decisions) {
    // Une nouvelle décision remplace aussi celles prises sur une ancienne valeur.
    // Sauf « ce n'est pas elle » : une autre personne trouvée ne rend pas la première à cet acte.
    for (const v of tous(a, 'SELECT valeur,decision FROM verifications WHERE acte_id=? AND cle=?', acte, d.cle)) if (v.valeur !== d.valeur && v.decision === 'conteste' && d.cle.endsWith('/personne')) continue; else if (v.valeur === d.valeur || !actuelles.has(`${d.cle}|${v.valeur}`)) a.db.prepare('DELETE FROM verifications WHERE acte_id=? AND cle=? AND valeur=?').run(acte, d.cle, v.valeur);
    if (d.decision) inserer(a.db, 'verifications', { acte_id: acte, cle: d.cle, valeur: d.valeur, decision: d.decision });
  } return appliquer(a, contexte(a), x, decisions); });
}

/** Applique la règle aux actes que l’utilisateur a déjà validés. Sans « confirmer » : dit seulement qui entrerait. */
export function appliquerActes(a, { confirmer = false } = {}) {
  const actes = tous(a, "SELECT DISTINCT acte_id n FROM verifications WHERE decision='valide' ORDER BY acte_id").map((v) => lireActe(a, v.n)).filter(Boolean);
  if (!confirmer) return lecture(a, () => { const c = contexte(a); return actes.map((x) => ({ acte: x, validees: [...portee(a, c, x).personnes].filter(([id, p]) => p.ok && c.index.get(id).statut !== 'valide').map(([id]) => ({ id, nom: nomComplet(c.index.get(id)) })) })); });
  return geste(a, () => actes.map((x) => ({ acte: x, ...avecFiches(a, () => { const c = contexte(a); return appliquer(a, c, x, c.decisions.get(x.id).filter((d) => d.decision === 'valide')); }) })));
}

// --- Commentaires : un fil par passage ou par donnée. Un brouillon n'est vu de Claude qu'une fois transmis.
const fils = (a) => { const l = tous(a, 'SELECT * FROM commentaires ORDER BY id'), par = Map.groupBy(l.filter((x) => x.fil), (x) => x.fil); return l.filter((x) => !x.fil).map((x) => ({ ...x, messages: [x, ...(par.get(x.id) ?? [])].map(({ id, auteur, texte, transmis, le }) => ({ id, auteur, texte, transmis, le })) })); };
/** Texte d'où vient un passage commenté : la transcription, sauf mention contraire. */
const texteDe = (x, cle) => ({ 'acte/doutes': x.doutes, 'acte/traduction': x.traduction }[cle] ?? (/^acte\/(doutes|traduction)$/.test(cle ?? '') ? '' : x.texte)) ?? '';
const commentairesDe = (a, acte) => { const x = lireActe(a, acte); return fils(a).filter((f) => f.acte_id === acte).map((f) => {
  const t = texteDe(x, f.cle);
  // Le texte a pu être corrigé : le passage est recherché de nouveau, au plus près de sa place d'origine.
  if (!f.extrait || t.slice(f.debut, f.debut + f.extrait.length) === f.extrait) return f; let m = -1;
  for (let i = t.indexOf(f.extrait); i >= 0; i = t.indexOf(f.extrait, i + 1)) if (m < 0 || Math.abs(i - f.debut) < Math.abs(m - f.debut)) m = i; return { ...f, debut: m < 0 ? null : m }; }); };
/** Fils où l’utilisateur a eu le dernier mot. */
export const enAttente = (a) => fils(a).map((f) => ({ ...f, messages: f.messages.filter((m) => m.transmis) })).filter((f) => !f.regle && f.messages.at(-1)?.auteur === 'Utilisateur');
/** Données marquées fausses, avec ou sans commentaire. */
export const contestees = (a) => lecture(a, () => { const c = contexte(a); return [...c.decisions.keys()].flatMap((n) => { const x = lireActe(a, n); return lire(a, c, x, false).flatMap((g) => g.donnees.filter((d) => d.etat === 'conteste' && !d.miroir && !d.cle.endsWith('/personne')).map((d) => ({ acte: n, qui: g.nom, ...d }))); }); });

const ecrit = (t) => { const x = String(t ?? '').trim(); if (!x) throw refus('invalide', 'Le commentaire est vide.'); return x; };
export function commenter(a, acte, { fil, texte, cle, debut, extrait }) {
  const x = exiger(a, acte), t = ecrit(texte);
  if (fil) { const f = un(a, 'SELECT * FROM commentaires WHERE id=? AND acte_id=? AND fil IS NULL', fil, acte); if (!f) throw refus('invalide', 'Discussion introuvable'); }
  if (extrait && texteDe(x, cle).slice(debut, debut + extrait.length) !== extrait) throw refus('perimee', 'Le texte a changé depuis l’affichage : relis-la, puis commente de nouveau.');
  return geste(a, () => { if (fil) a.db.prepare('UPDATE commentaires SET regle=0 WHERE id=?').run(fil); return inserer(a.db, 'commentaires', { acte_id: acte, fil: fil ?? null, auteur: 'Utilisateur', texte: t, ...(!fil && { cle, ...(extrait && { debut, extrait }) }), transmis: 0 }); });
}
/** Seul un brouillon s'efface. */
export function effacerCommentaire(a, acte, id) { const c = un(a, 'SELECT * FROM commentaires WHERE id=? AND acte_id=?', id, acte); if (!c || c.transmis) throw refus('invalide', 'Un commentaire transmis ne s’efface pas.'); geste(a, () => a.db.prepare('DELETE FROM commentaires WHERE id=? OR fil=?').run(id, id)); }
export const transmettre = (a, acte) => geste(a, () => Number(a.db.prepare("UPDATE commentaires SET transmis=1 WHERE acte_id=? AND transmis=0").run(acte).changes));
export function reglerFil(a, acte, id, regle) { if (!geste(a, () => a.db.prepare('UPDATE commentaires SET regle=? WHERE id=? AND acte_id=? AND fil IS NULL').run(Number(!!regle), id, acte).changes)) throw refus('invalide', 'Discussion introuvable'); }
/** Avis de Claude sur un acte entier. Rien à y valider : l’utilisateur y répond s'il veut. */
export function donnerAvis(a, acte, texte) { exiger(a, acte); return geste(a, () => inserer(a.db, 'commentaires', { acte_id: acte, fil: null, auteur: 'Claude', texte: ecrit(texte), transmis: 1 })); }
/** Tout ce que Claude a écrit sur les actes. cle : la donnée commentée, si le fil porte sur elle. @returns {{id:number, acte:number, cle:string|null}[]} */
export const motsDeClaude = (a) => fils(a).flatMap((f) => f.messages.filter((m) => m.auteur === 'Claude').map((m) => ({ id: m.id, acte: f.acte_id, cle: f.cle })));
/** Réponse de Claude. Le fil reste ouvert : l’utilisateur seul le dit réglé. */
export function repondre(a, id, texte) { const f = un(a, 'SELECT * FROM commentaires WHERE id=? AND fil IS NULL', id); if (!f) throw new Error(`Discussion inconnue : ${id}`); return geste(a, () => inserer(a.db, 'commentaires', { acte_id: f.acte_id, fil: id, auteur: 'Claude', texte: ecrit(texte), transmis: 1 })); }
