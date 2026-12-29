// Lire tout le texte d'un acte et dire quels noms de l'arbre n'ont pas leur personne dans la liste. Un mot peut tromper : l'utilisateur écarte.
import './schema.js';
import { inserer, lecture } from '../../../commun/base.js';
import { nomsDe, plat } from '../../../commun/noms.js';
import { geste } from '../../audit/contrat.js';
import { preparer } from './calcul.js';
import { estPrenom, nomProche, prenomProche } from '../../../commun/ressemblance.js';

const NOM = /\p{Lu}[\p{L}'’-]{2,}/gu, TITRE = /\b(mariage|famille|menage|table|signatures?|acte|bapteme|deces|naissance)$/;
/** « Par devant nous Joseph Roux, adjoint au maire » : celui qui dresse l'acte n'en est pas une personne. */
const OFFICIER = /\bnous,?\s+$/i;
/** « Joannis » et « Joannes », « Sylwestra » et « Sylwester » : le début suffit. */
const debut = (x, y) => Math.min(x.length, y.length) >= 3 && (x.startsWith(y) || y.startsWith(x));

/** Le nom et quelques mots autour, jamais coupés. */
const extrait = (t, d, f) => `${t.slice(Math.max(0, d - 40), d).replace(d > 40 ? /^\S*\s/ : /^/, '')}${t.slice(d, f)}${t.slice(f, f + 40).replace(f + 40 < t.length ? /\s\S*$/ : /$/, '')}`.replace(/\s+/g, ' ').trim();
/**
 * @param {{texte?:string, type:string, mentions:object[]}} x
 * @param {Set<string>} noms noms de famille de l'arbre, à plat @param {Set<string>} connus prénoms déjà relevés dans la base, à plat : « Conseiller » n'en est pas un
 * @returns {{nom:string, famille:string, prenoms:string, passage:string}[]}
 */
export function oublies(x, noms, connus, duNom = (p) => noms.has(p) || (!connus.has(p) && !estPrenom(p) && [...noms].some((n) => nomProche(n, p)))) {
  if (!x.texte || /^(registre_page|table_)/.test(x.type)) return [];
  // Une signature répète un nom déjà lu, ou un prénom abrégé.
  const texte = x.texte.replace(/\bsignatures?\s*:[^\n]*/giu, (t) => ' '.repeat(t.length)), l = [...texte.matchAll(NOM)].map((m) => ({ mot: m[0], p: plat(m[0]), d: m.index, f: m.index + m[0].length })), cites = x.mentions.map((m) => plat([m.nom, m.prenoms, m.note].filter(Boolean).join(' ')).split(' ')), r = [], vus = new Set();
  const colles = (y, z) => y && z && /^\s+$/.test(texte.slice(y.f, z.d));
  l.forEach((y, k) => {
    if (y.p.length < 4 || !duNom(y.p) || TITRE.test(plat(texte.slice(Math.max(0, y.d - 40), y.d)))) return;
    let a = k; while (colles(l[a - 1], l[a])) a--; let b = k; while (colles(l[b], l[b + 1])) b++;
    const autour = l.slice(a, b + 1), prenoms = autour.filter((z) => z !== y && !duNom(z.p) && connus.has(z.p)); if (!prenoms.length || TITRE.test(autour[0].p) || OFFICIER.test(texte.slice(0, autour[0].d))) return;
    if (cites.some((c) => c.some((w) => debut(w, y.p) || nomProche(w, y.p)) && prenoms.some((z) => c.some((w) => debut(w, z.p) || prenomProche(w, z.p))))) return;
    const nom = autour.map((z) => z.mot).join(' '), cle = plat(nom); if (vus.has(cle)) return; vus.add(cle);
    r.push({ nom, famille: y.mot, prenoms: autour.filter((z) => z !== y).map((z) => z.mot).join(' '), passage: extrait(x.texte, autour[0].d, autour.at(-1).f) });
  });
  return r;
}

/**
 * Dans les actes de la famille, ou tous. Lu une fois par `pret`.
 * @returns {{acte:number, type:string, nom:string, famille:string, prenoms:string, passage:string, ecarte:boolean}[]}
 */
export function oublis(a, { acte, tout = false } = {}, pret = preparer(a)) {
  if (!pret.noms) {
    pret.noms = new Set([...pret.index.values()].flatMap(nomsDe).map(plat).filter((n) => n.length > 3 && !n.includes(' '))); pret.prenoms = new Set([...pret.index.values(), ...pret.actes.flatMap((x) => x.mentions)].flatMap((m) => plat(m.prenoms).split(' ')).filter((p) => p.length > 2));
    pret.ecartesTexte = new Set(lecture(a, () => a.db.prepare('SELECT acte_id a,nom FROM oublis_ecartes').all()).map((x) => `${x.a}|${x.nom}`));
  }
  const lire = (l) => l.flatMap((x) => oublies(x, pret.noms, pret.prenoms).map((o) => ({ acte: x.id, type: x.type, ...o, ecarte: pret.ecartesTexte.has(`${x.id}|${o.nom}`) }))), famille = () => pret.actes.filter((x) => x.mentions.some((m) => pret.porteur.has(m.id)));
  if (acte != null) return (pret.oublis ??= lire(famille())).filter((o) => o.acte === acte); return tout ? lire(pret.actes) : pret.oublis ??= lire(famille());
}
/** Combien par acte, écartés exclus. */
export const compterOublis = (a, pret) => oublis(a, {}, pret).filter((o) => !o.ecarte).reduce((n, o) => ({ ...n, [o.acte]: (n[o.acte] ?? 0) + 1 }), {});
const refus = (t, statut = 400) => Object.assign(new Error(t), { statut });
export function ecarterOubli(a, acte, nom) { if (!oublis(a, { acte }).some((o) => o.nom === nom && !o.ecarte)) throw refus('Ce nom n’est plus à regarder : recharge la page.', 409); geste(a, () => inserer(a.db, 'oublis_ecartes', { acte_id: acte, nom, auteur: 'Utilisateur' })); }
export function retablirOubli(a, acte, nom) { if (!geste(a, () => a.db.prepare('DELETE FROM oublis_ecartes WHERE acte_id=? AND nom=?').run(acte, nom).changes)) throw refus('Rien à remettre.'); }
