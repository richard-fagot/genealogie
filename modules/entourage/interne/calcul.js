// Les témoins, parrains et déclarants des actes de la famille, et ce qu'ils peuvent débloquer. Rien n'est enregistré.
import { lecture } from '../../../commun/base.js';
import { afficherDate, lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { compter, lireActe } from '../../memoire/contrat.js';
import { dossier, lignee, lireIndividus, nomComplet, recherchesDe } from '../../validation/contrat.js';
import { estTemoin, omissions, parenteDite } from './parente.js';

const TOUS = ['valide', 'a_valider', 'en_cours'], SUJET = /^(enfant|epou[xs]|defunt)/;
const annee = (t) => { try { const d = lireDate(t); return d && Number.isFinite(d.min) ? new Date(d.min * 864e5).getUTCFullYear() : null; } catch { return null; } };
/** « 26 ans 10 mois » → 26. */
const ans = (t) => +(/^\s*(\d{1,3})\b/.exec(t ?? '')?.[1] ?? 0);
const nommer = (m) => [m.prenoms, m.nom].filter(Boolean).join(' '), memeNom = (x, y) => !!plat(x ?? '') && plat(x) === plat(y ?? '');

/** Les actes où quelqu'un de l'arbre est rattaché, et qui porte chaque mention. */
function lire(a) {
  const { individus, unions, filiations } = lireIndividus(a, TOUS), index = new Map(individus.map((i) => [i.id, i])), porteur = new Map(), actes = new Map();
  for (const i of individus) for (const m of dossier(a, i.id).mentions) if (m.mention) { porteur.set(m.mention.id, i.id); if (!actes.has(m.mention.acte_id)) actes.set(m.mention.acte_id, lireActe(a, m.mention.acte_id)); }
  return { index, unions, filiations, porteur, actes: [...actes.values()].sort((x, y) => x.id - y.id) };
}
/** Un témoin, avec ce que l'acte en dit. */
function temoin(x, m, porteur) {
  const an = annee(x.date), age = ans(m.age), dit = parenteDite(m);
  let cible = null; if (dit && dit.lien !== 'aucun') { const l = x.mentions.filter((y) => y !== m && porteur.has(y.id) && !/precedent/.test(plat(y.role)) && (dit.cible ? plat(y.role) === dit.cible : SUJET.test(plat(y.role)))); if (l.length === 1) cible = porteur.get(l[0].id); }
  return { mention: m.id, acte: x.id, type: x.type, date: afficherDate(x.date), annee: an, nom: nommer(m), famille: m.nom, prenoms: m.prenoms, role: m.role, age: m.age, metier: m.metier, lieu: m.lieu, note: m.note, naissance: an && age ? an - age : null, parente: dit, cible, individu: porteur.get(m.id) ?? null };
}
const temoinsDe = (x, porteur) => x.mentions.filter((m) => estTemoin(x.type, m.role) && (m.nom || m.prenoms)).map((m) => temoin(x, m, porteur));

const sujetsDe = (x, porteur) => x.mentions.filter((y) => SUJET.test(plat(y.role))).map((y) => ({ nom: nommer(y), individu: porteur.get(y.id) ?? null }));
/** Tous les actes de la base. Une lecture par numéro : dix fois plus rapide que `chercher`, qui situe chaque acte. */
function tousLesActes(a) { const l = [], { actes } = compter(a); for (let n = 1; l.length < actes; n++) { const x = lireActe(a, n); if (x) l.push(x); } return l; }
const cle = (m) => m.nom && m.prenoms ? `${plat(m.nom)}|${plat(m.prenoms)}` : null;
/** Ce qui sert à toutes les fiches, à garder tant que la base ne change pas. */
export const preparer = (a) => lecture(a, () => {
  const noms = new Map(); for (const x of tousLesActes(a)) for (const m of x.mentions) { const k = cle(m); if (k) noms.set(k, [...noms.get(k) ?? [], { x, m }]); }
  return { c: lire(a), noms, pistes: pistes(a) };
});
/** Autres actes, de la famille ou non, qui nomment quelqu'un du même nom et du même prénom, d'un âge compatible, à moins de 45 ans d'écart. Un homonyme reste possible. */
function ailleurs({ noms, c }, t) {
  const vus = new Set([t.acte]);
  return (noms.get(cle({ nom: t.famille, prenoms: t.prenoms })) ?? []).flatMap(({ x, m }) => {
    const n = annee(x.date), g = n && ans(m.age); if (vus.has(x.id) || (n && t.annee && Math.abs(n - t.annee) > 45) || (g && t.naissance && Math.abs(n - g - t.naissance) > 5)) return [];
    vus.add(x.id); return [{ acte: x.id, type: x.type, date: afficherDate(x.date), role: m.role, pour: sujetsDe(x, c.porteur) }];
  });
}

/**
 * L'entourage d'une personne. Peut citer des vivants : jamais dans la version partagée.
 * @param {object} [pret] rendu par `preparer`, pour lire plusieurs fiches de suite
 * @returns {{autour:object[], temoinDe:object[], pistes:object|null}} autour : témoins, parrains et déclarants de ses propres actes, du plus récent au plus ancien, avec `mene` : les ascendants qu'ils peuvent débloquer ; temoinDe : actes où elle l'a été elle-même ; pistes : si elle est bloquée, ce qu'en dit `pistes`
 */
export const entourage = (a, id, pret = preparer(a)) => {
  const { c, pistes: toutes } = pret, siens = (x, f) => x.mentions.filter((m) => c.porteur.get(m.id) === id && f(m)), mene = (t) => toutes.filter((p) => p.pistes.some((q) => q.acte === t.acte && q.nom === t.nom && q.force === 'forte')).map((p) => ({ id: p.id, nom: p.nom }));
  const autour = c.actes.filter((x) => siens(x, (m) => SUJET.test(plat(m.role))).length).flatMap((x) => temoinsDe(x, c.porteur)).filter((t) => t.individu !== id).map((t) => ({ ...t, aussi: ailleurs(pret, t), mene: mene(t) })).sort((x, y) => (y.annee ?? 0) - (x.annee ?? 0) || x.acte - y.acte || x.mention - y.mention);
  return { autour, temoinDe: c.actes.flatMap((x) => siens(x, (m) => estTemoin(x.type, m.role)).map((m) => ({ acte: x.id, type: x.type, date: afficherDate(x.date), lieu: x.lieu, role: m.role, note: m.note, pour: sujetsDe(x, c.porteur) }))), pistes: toutes.find((p) => p.id === id) ?? null };
};

const FORCE = { forte: 0, moyenne: 1, faible: 2 };
/** Qui il est pour l'ascendant, et ce que ses actes peuvent donner. */
const SENS = { frere: ['son frère ou sa sœur', 'son mariage, sa naissance ou son décès peut nommer leurs parents (un seul en commun, parfois)'], grand: ['peut-être son père ou sa mère', 'son mariage ou son décès dirait ses enfants, son conjoint, son origine'], enfant: ['son enfant', 'ses actes donnent l’âge, le métier, le domicile ou l’origine de ses parents'], allie: ['parent par alliance', 'l’acte de son mariage nomme peut-être les parents cherchés'], cousin: ['cousin du même nom', 'ses grands-parents sont peut-être les parents cherchés'], nom: ['même nom, lien non dit', 'à identifier d’abord'] };

/**
 * Pour chaque ascendant à qui il manque un parent, les proches dont les actes peuvent le donner.
 * @returns {{id:string, nom:string, manque:string, pistes:{nom:string, force:'forte'|'moyenne'|'faible', qui:string, chercher:string, dit:string|null, acte:number|null, naissance:number|null, metier?:string, lieu?:string, individu:string|null}[]}[]} les mieux entourés d'abord
 */
export const pistes = (a) => lecture(a, () => {
  const c = lire(a), { directs, racine } = lignee(a), parents = (id) => c.filiations.filter((f) => f.enfant === id), bloque = (id) => directs.has(id) && new Set(parents(id).map((f) => f.role)).size < 2, r = new Map(), nomDe = (id) => c.index.get(id)?.nom;
  const noter = (id, p) => { if (!r.has(id)) r.set(id, []); const l = r.get(id), deja = l.find((y) => (p.individu && y.individu === p.individu) || plat(y.nom) === plat(p.nom)); if (!deja) l.push(p); else if (FORCE[p.force] < FORCE[deja.force]) Object.assign(deja, p); };
  for (const x of c.actes) for (const t of temoinsDe(x, c.porteur)) {
    const p = (force, sens) => ({ nom: t.nom, force, qui: SENS[sens][0], chercher: SENS[sens][1], dit: t.parente?.bref ?? null, acte: t.acte, naissance: t.naissance, metier: t.metier, lieu: t.lieu, individu: t.individu }), lien = t.parente?.lien;
    if (lien === 'aucun') continue;
    if (t.cible) {
      const X = t.cible, P = parents(X).filter((f) => !t.parente.cote || f.role === t.parente.cote).map((f) => f.parent), duNom = P.filter((y) => memeNom(nomDe(y), t.famille)), haut = duNom.length ? duNom : P;
      if (lien === 'frere') { if (bloque(X)) noter(X, p('forte', 'frere')); for (const y of P) if (bloque(y)) noter(y, p('moyenne', 'enfant')); }
      else if (lien === 'oncle') { for (const y of haut) if (bloque(y)) noter(y, p(duNom.length || t.parente.cote ? 'forte' : 'faible', duNom.length || t.parente.cote ? 'frere' : 'allie')); }
      else if (lien === 'grand-parent') { for (const y of P) if (bloque(y)) noter(y, p('forte', 'grand')); }
      else if (lien === 'enfant') { if (bloque(X)) noter(X, p('moyenne', 'enfant')); }
      else if (lien === 'cousin') { for (const y of duNom) if (bloque(y)) noter(y, p('moyenne', 'cousin')); }
      else if (['beau-frere', 'bel-oncle', 'gendre'].includes(lien)) for (const y of lien === 'bel-oncle' ? P : [X, ...(lien === 'beau-frere' ? P : [])]) if (bloque(y)) noter(y, p('moyenne', 'allie'));
    } else if (!t.individu) for (const m of x.mentions) { const y = c.porteur.get(m.id); if (y && bloque(y) && memeNom(m.nom, t.famille)) noter(y, p('faible', 'nom')); }
  }
  // Ses enfants hors de la lignée, déjà dans l'arbre.
  for (const f of c.filiations) if (!directs.has(f.enfant) && f.parent !== racine && bloque(f.parent)) noter(f.parent, { nom: nomComplet(c.index.get(f.enfant)), force: 'moyenne', qui: SENS.enfant[0], chercher: SENS.enfant[1], dit: null, acte: f.sources.find((s) => s.acte)?.acte ?? null, naissance: annee(c.index.get(f.enfant).faits.find((y) => y.type === 'NAISSANCE')?.date), individu: f.enfant });
  return [...r].map(([id, l]) => { const p = parents(id); return { id, nom: nomComplet(c.index.get(id)), manque: p.length ? p[0].role === 'pere' ? 'mère inconnue' : 'père inconnu' : 'parents inconnus', pistes: l.sort((x, y) => FORCE[x.force] - FORCE[y.force]) }; }).sort((x, y) => FORCE[x.pistes[0].force] - FORCE[y.pistes[0].force] || y.pistes.length - x.pistes.length);
});

/** Actes dont le texte en dit plus sur l'entourage que la liste des personnes ; `famille` : l'acte cite quelqu'un de l'arbre. */
export const oublis = (a) => lecture(a, () => { const famille = new Set(lire(a).actes.map((x) => x.id)); return tousLesActes(a).flatMap((x) => { const manque = omissions(x); return manque.length ? [{ acte: x.id, type: x.type, date: afficherDate(x.date), lecture: x.lecture, famille: famille.has(x.id), manque }] : []; }); });
/** Ascendants bloqués dont un proche, piste forte, n'a encore été cherché sous son nom. */
export const aExploiter = (a) => pistes(a).flatMap((p) => { const faites = recherchesDe(a, p.id), l = p.pistes.filter((q) => q.force === 'forte' && !faites.some((r) => { const q0 = plat(q.nom), n = plat(r.nom ?? ''), pr = plat(r.prenoms ?? '').split(' ')[0]; return n && pr && q0.includes(n) && q0.split(' ').includes(pr); })); return l.length ? [{ ...p, pistes: l }] : []; });
/** Témoins dont l'acte dit la parenté, et qui n'ont pas de fiche. */
export const aRelier = (a) => lecture(a, () => { const c = lire(a); return c.actes.flatMap((x) => temoinsDe(x, c.porteur)).filter((t) => !t.individu && t.parente && t.parente.lien !== 'aucun').map((t) => ({ ...t, de: t.cible && { id: t.cible, nom: nomComplet(c.index.get(t.cible)), parents: c.filiations.filter((f) => f.enfant === t.cible).length } })); });
