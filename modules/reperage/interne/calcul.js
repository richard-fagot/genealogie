// Les personnes citées dans les actes déjà lus, sans fiche, qui pourraient être quelqu'un de l'arbre. Une proposition, jamais un rattachement.
import './schema.js';
import { inserer, lecture } from '../../../commun/base.js';
import { AN, afficherDate, lireDate } from '../../../commun/dates.js';
import { nomsDe, plat } from '../../../commun/noms.js';
import { bornesVie, deces, naissance } from '../../../commun/vie.js';
import { arbreActe } from '../../arbreacte/contrat.js';
import { geste } from '../../audit/contrat.js';
import { compter, lireActe } from '../../memoire/contrat.js';
import { dossier, lireIndividus, nomComplet, refusees } from '../../validation/contrat.js';
import { memePrenom, nomProche, prenomsInclus, semblables } from '../../../commun/ressemblance.js';

export const TOUS = ['valide', 'a_valider', 'en_cours'];
/** Il faut être en vie pour l'être. */
const PRESENT = /temoin|declarant|parrain|marraine|^epou[xs]e?$|recense|habitant|^chef|signataire/, FOYER = /^recensement/, PRECIS = 12 * AN, JEU = 4 * AN;
const jours = (t) => { try { return (t && lireDate(t)) || null; } catch { return null; } };
const ans = (t) => +(/^\s*(\d{1,3})\s*(ans?\b|$)/.exec(t ?? '')?.[1] ?? 0), etroit = (p) => p.max - p.min <= PRECIS, touche = (p, q, jeu = 0) => p.min <= q.max + jeu && q.min <= p.max + jeu;

/** Tout ce qui sert, à garder tant que la base ne change pas. */
export const preparer = (a) => lecture(a, () => {
  const { individus, filiations, unions } = lireIndividus(a, TOUS), index = new Map(individus.map((i) => [i.id, i])), porteur = new Map(), parNom = new Map(), proches = new Map(individus.map((i) => [i.id, []])), actes = [];
  for (const i of individus) { for (const m of dossier(a, i.id).mentions) if (m.mention) porteur.set(m.mention.id, i.id); for (const n of nomsDe(i)) parNom.set(n, [...parNom.get(n) ?? [], i]); }
  for (const f of filiations) { proches.get(f.enfant)?.push({ sens: 'parent', id: f.parent, sources: f.sources }); proches.get(f.parent)?.push({ sens: 'enfant', id: f.enfant, sources: f.sources }); }
  for (const u of unions) for (const [x, y] of [[u.a, u.b], [u.b, u.a]]) proches.get(x)?.push({ sens: 'conjoint', id: y, sources: [...u.sources, ...u.faits.flatMap((f) => f.sources)] });
  for (let n = 1, { actes: total } = compter(a); actes.length < total; n++) { const x = lireActe(a, n); if (x) actes.push(x); }
  const ecartes = new Set(a.db.prepare('SELECT mention_id m,individu_id i FROM rapprochements_ecartes').all().map((x) => `${x.m}|${x.i}`));
  const vus = new Map(), duNom = (n) => { if (!vus.has(n)) vus.set(n, [...new Set([...parNom].flatMap(([m, l]) => nomProche(n, m) ? l : []))]); return vus.get(n); };
  const c = { index, filiations, porteur, duNom, proches, actes, refus: refusees(a), ecartes }; return { ...c, trouves: actes.flatMap((x) => dansActe(c, x)) };
});

/** Les liens que l'acte écrit, vus de chaque personne citée. Ceux qu'on a déduits n'y sont pas. */
function liensDe(x) {
  const r = new Map(), poser = (de, sens, vers) => r.set(de, [...r.get(de) ?? [], { sens, vers }]), rang = (p) => /^p\d+$/.test(p) ? x.mentions[+p.slice(1) - 1]?.id : null;
  for (const l of arbreActe(x)?.liens ?? []) { const d = rang(l.de), v = rang(l.vers); if (l.deduit || !d || !v) continue; if (l.type === 'parent') { poser(v, 'parent', d); poser(d, 'enfant', v); } else if (l.type === 'conjoint') { poser(d, 'conjoint', v); poser(v, 'conjoint', d); } }
  return r;
}
const SIEN = { parent: { M: 'son père', F: 'sa mère' }, enfant: { M: 'son fils', F: 'sa fille' }, conjoint: { M: 'son mari', F: 'sa femme' } }, NEUTRE = { parent: 'son parent', enfant: 'son enfant', conjoint: 'son conjoint' };
/**
 * Ce qui rapproche une mention d'une personne. sans : fait comme si cet acte était inconnu de l'arbre, pour mesurer.
 * @returns {{fort:boolean, force:'forte'|'moyenne'|'faible', raisons:string[]}|null} fort : un proche concorde, même si les prénoms laissent un doute ; null : quelque chose s'y oppose
 */
function comparer(c, x, liens, m, i, sans) {
  if (m.sexe && i.sexe && m.sexe !== i.sexe) return null; const connu = (l) => !sans || l.some((s) => s.acte !== x.id);
  const vu = sans ? { ...i, faits: i.faits.filter((f) => connu(f.sources)) } : i, role = plat(m.role), D = jours(x.date), age = ans(m.age), vie = bornesVie(vu), siens = c.proches.get(i.id).filter((p) => connu(p.sources)), raisons = []; let proche = false, date = false, foyer = false;
  if (D) {
    if (D.max < vie.n.min || (PRESENT.test(role) && D.min > vie.d.max) || (/^(epou[xs]e?|pere|mere)$/.test(role) && D.max < vie.n.min + 12 * AN)) return null;
    if (age) { const ne = { min: D.min - (age + 1) * AN, max: D.max - age * AN }; if (!touche(ne, vie.n, JEU)) return null; if (etroit(vie.n)) { date = true; raisons.push('âge concordant'); } }
    for (const [r, t, p, dit] of [['enfant', /^(naissance|bapteme)$/, naissance(vu), 'naissance à la même date'], ['defunt', /^(deces|sepulture)$/, deces(vu), 'décès à la même date']]) if (role.startsWith(r) && t.test(x.type) && Number.isFinite(p.max)) { const q = Number.isFinite(p.min) ? p : { min: p.max - AN, max: p.max }; if (!touche(D, q, AN)) return null; if (etroit(q)) { date = true; raisons.push(dit); } }
  }
  const dire = (p) => { const y = c.index.get(p.id); return `${SIEN[p.sens][y.sexe] ?? NEUTRE[p.sens]}, ${nomComplet(y)}`; };
  for (const { sens, vers } of liens.get(m.id) ?? []) {
    const y = x.mentions.find((z) => z.id === vers), l = siens.filter((p) => p.sens === sens), bon = l.find((p) => (!sans && c.porteur.get(vers) === p.id) || semblables(y, c.index.get(p.id)));
    if (bon) { proche = true; raisons.push(`cité${{ M: '', F: 'e' }[i.sexe] ?? '(e)'} avec ${dire(bon)}`); }
    // Un autre père, une autre mère : c'est quelqu'un d'autre.
    else if (sens === 'parent' && y.nom && y.prenoms && l.some((p) => c.index.get(p.id).sexe === (y.sexe ?? (/mere/.test(plat(y.role)) ? 'F' : /pere/.test(plat(y.role)) ? 'M' : null)))) return null;
  }
  if (FOYER.test(x.type)) { const p = siens.find((q) => x.mentions.some((y) => y !== m && y.nom && y.prenoms && semblables(y, c.index.get(q.id)))); if (p) { foyer = true; raisons.push(`sur la même page que ${dire(p)}`); } }
  // Frères et pères partagent souvent un prénom : sans tous les autres, rien n'est fort.
  const fort = proche || (foyer && date); return { fort, force: fort && prenomsInclus(m.prenoms, i.prenoms) ? 'forte' : fort || date || foyer ? 'moyenne' : 'faible', raisons };
}

const RANG = { forte: 0, moyenne: 1, faible: 2 }, parForce = (x, y) => RANG[x.force] - RANG[y.force];
/** sans : ignore ce que cet acte a déjà donné à l'arbre. */
export function dansActe(c, x, { sans = false } = {}) {
  let liens = null; const presents = new Set(x.mentions.map((m) => c.porteur.get(m.id)).filter(Boolean));
  return x.mentions.flatMap((m) => {
    if (!m.nom || !m.prenoms || (!sans && c.porteur.has(m.id))) return [];
    const l = c.duNom(m.nom).filter((i) => memePrenom(m.prenoms, i.prenoms) && (sans || (!presents.has(i.id) && !c.refus.has(`${x.id}|${i.id}`)))).flatMap((i) => { const r = comparer(c, x, liens ??= liensDe(x), m, i, sans); return r ? [{ i, ...r }] : []; }).sort(parForce);
    // Deux personnes de l'arbre conviennent autant : aucune n'est une proposition forte.
    return l.map((r) => { const aussi = l.filter((y) => y !== r && (y.force === r.force || (r.fort && y.fort))); return { acte: x.id, type: x.type, date: afficherDate(x.date), lieu: x.lieu, transcrit: x.lecture === 'complete' && !!x.texte?.trim(), mention: m.id, role: m.role, nom: [m.prenoms, m.nom].join(' '), age: m.age, metier: m.metier, individu: r.i.id, force: aussi.length && r.force === 'forte' ? 'moyenne' : r.force, raisons: r.raisons, aussi: aussi.map((y) => ({ id: y.i.id, nom: nomComplet(y.i) })), ecarte: c.ecartes.has(`${m.id}|${r.i.id}`) }; });
  });
}

/** @param {object} [pret] rendu par `preparer` @returns {{propositions:object[], ecartes:object[], memeNom:number}} memeNom : mentions du même nom, sans rien d'autre qui les rapproche */
export function rapprochements(a, id, pret = preparer(a)) {
  const l = pret.trouves.filter((r) => r.individu === id).sort(parForce), vifs = l.filter((r) => !r.ecarte);
  return { propositions: vifs.filter((r) => r.force !== 'faible'), ecartes: l.filter((r) => r.ecarte), memeNom: vifs.filter((r) => r.force === 'faible').length };
}
const refus = (t) => Object.assign(new Error(t), { statut: 400 });
/** L'utilisateur seul dit qui n'est pas qui. */
export function ecarter(a, { mention, individu, motif }) {
  const r = preparer(a).trouves.find((x) => x.mention === mention && x.individu === individu && !x.ecarte); if (!r) throw Object.assign(refus('Cette proposition n’existe plus : recharge la page.'), { statut: 409 });
  geste(a, () => inserer(a.db, 'rapprochements_ecartes', { acte_id: r.acte, mention_id: mention, individu_id: individu, motif: String(motif ?? '').trim() || null, auteur: 'Utilisateur' }));
}
export function retablir(a, { mention, individu }) { if (!geste(a, () => a.db.prepare('DELETE FROM rapprochements_ecartes WHERE mention_id=? AND individu_id=?').run(mention, individu).changes)) throw refus('Rien à remettre.'); }

/** Le contrôle sur la vraie base : chaque rattachement connu, caché avec tout ce que son acte a apporté, est-il retrouvé ? */
export function mesurer(a) {
  const c = preparer(a), r = { connus: 0, forte: 0, moyenne: 0, faible: 0, perdu: 0, trompes: [] };
  lecture(a, () => { for (const x of c.actes) if (x.mentions.some((m) => c.porteur.has(m.id))) { const l = dansActe(c, x, { sans: true }); for (const m of x.mentions) { const bon = c.porteur.get(m.id); if (!bon) continue; r.connus++; r[l.find((y) => y.mention === m.id && y.individu === bon)?.force ?? 'perdu']++; const faux = l.find((y) => y.mention === m.id && y.individu !== bon && y.force === 'forte'); if (faux) r.trompes.push({ acte: x.id, nom: faux.nom, propose: nomComplet(c.index.get(faux.individu)), bon: nomComplet(c.index.get(bon)), raisons: faux.raisons }); } } });
  return r;
}
