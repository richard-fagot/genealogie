// Ce qui peut quitter la machine. Dans le doute, on retire.
import { existsSync, readFileSync } from 'node:fs';
import { vies } from '../../site/contrat.js';
import { verifDe } from '../../validation/contrat.js';
import { AN, lireDate } from '../../../commun/dates.js';
import { plat, nomsDe } from '../../../commun/noms.js';

/** Personnes nées, et actes dressés, depuis moins de cent ans. */
export const PROTECTION = 100;
/** Sites dont les conditions interdisent la diffusion (docs/sites.md) : aucun réglage ne les autorise. */
const JAMAIS = ['AD80', 'Agatha'];

export const lireReglages = (f) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};

/** Tous les textes d'un objet, quelle que soit la profondeur, passés par f. */
const textes = (x, f) => typeof x === 'string' ? f(x) : Array.isArray(x) ? x.map((y) => textes(y, f)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, textes(v, f)])) : x;

/**
 * Retire vivants, naissances de moins de cent ans sans décès connu, actes récents ou réservés, images non autorisées, signatures non acceptées.
 * Un vivant qui relie des ancêtres reste une case anonyme, sans nom, sexe ni date.
 * @param {{images?:string[], jour?:number}} o images : codes des sites dont l’utilisateur autorise la diffusion
 * @returns {{lot:object, bilan:object, interdits:string[][], noms:Set<string>}} noms : noms complets des personnes publiées
 */
export function filtrer(lot, o = {}) {
  const limite = (o.jour ?? Date.now() / 864e5) - PROTECTION * AN, V = vies(lot), images = new Set((o.images ?? []).filter((x) => !JAMAIS.includes(x)));
  const caches = new Set(lot.individus.filter((i) => { const v = V.get(i.id); return !v.decede && !(v.n.max <= limite); }).map((i) => i.id));
  const visible = (id) => id && !caches.has(id);

  // Noms à ne laisser passer nulle part : premier prénom et nom d'une personne retirée, sauf homonyme publié.
  // Une personne au double nom (reconnue après sa naissance) compte sous chacun des deux.
  const sousChaqueNom = (l) => l.flatMap((i) => (i.nom ? nomsDe(i) : [null]).map((nom) => ({ prenoms: i.prenoms, nom })));
  const publiees = sousChaqueNom(lot.individus.filter((i) => visible(i.id))), cle = (i) => [plat(i.prenoms).split(' ')[0], plat(i.nom)].filter(Boolean);
  const publies = new Set(publiees.map((i) => cle(i).join('|')));
  // Homonyme publié au premier prénom : on compare alors deux prénoms (Jean-Michel n'est pas Jean Baptiste).
  const deux = (i) => [...plat(i.prenoms).split(' ').slice(0, 2), plat(i.nom)].filter(Boolean), publies2 = new Set(publiees.map((i) => deux(i).join('|')));
  const interdits = sousChaqueNom(lot.individus.filter((i) => caches.has(i.id))).map((i) => { const c = cle(i), d = deux(i); return c.length === 2 && !publies.has(c.join('|')) ? c : d.length === 3 && !publies2.has(d.join('|')) ? d : null; }).filter(Boolean);
  const cite = (t) => { const p = ` ${plat(t)} `; return interdits.some((c) => c.every((m) => p.includes(` ${m} `))); };
  let caviardes = 0;
  const net = (x) => textes(x, (t) => cite(t) ? (caviardes++, '[texte non publié : il cite une personne protégée]') : t);

  // Actes liés à une personne retirée, récents, sans date, ou en accès réservé : rien n'en est publié.
  const lies = new Set();
  const lier = (l) => { for (const x of l) for (const s of x.sources ?? []) if (s.acte) lies.add(String(s.acte)); };
  for (const i of lot.individus) if (caches.has(i.id)) { lier(i.faits); for (const m of i.mentions ?? []) lies.add(m.acte); }
  for (const f of lot.filiations) if (!visible(f.enfant) || !visible(f.parent)) lier([f]);
  for (const u of lot.unions) if ((u.a && !visible(u.a)) || (u.b && !visible(u.b))) { lier([u]); lier(u.faits); }
  const actes = new Map(); let retires = 0, imagesRetirees = 0;
  for (const [id, x] of lot.actes) {
    const d = x.date && lireDate(x.date);
    if (lies.has(id) || !d || !(d.max <= limite) || x.vues.some((v) => v.reserve)) { retires++; continue; }
    const vues = x.vues.map((v) => images.has(v.site) ? { ...v, signatures: (v.signatures ?? []).filter((s) => s.statut === 'valide') } : (imagesRetirees += (v.image || v.recadrage) ? 1 : 0, { ...v, image: null, recadrage: null, signatures: [] }));
    // L'arbre de l'acte vient de ses personnes : si le texte cite une personne protégée, il part avec lui.
    const mentions = cite(x.texte) || (x.mentions ?? []).some((m) => cite(`${m.prenoms ?? ''} ${m.nom ?? ''}`)) ? [] : x.mentions;
    actes.set(id, net({ ...x, mentions, vues, imagesRetirees: vues.some((v, i) => (x.vues[i].image || x.vues[i].recadrage) && !v.image && !v.recadrage) }));
  }
  // « retire » : une donnée prouvée par un acte non publié reste prouvée.
  const retirer = (s, libelle) => ({ libelle, ...(s.acte && { retire: true }), ...(s.verif && { verif: s.verif }) }), sources = (l) => l.map((s) => !s.acte || actes.has(String(s.acte)) ? s : retirer(s, 'acte non publié')), muettes = (l) => l.map((s) => retirer(s, 'source non publiée'));
  const propre = (x) => net({ ...x, sources: sources(x.sources) });

  // Jugé faux par l’utilisateur : rien à publier.
  const retenus = (l) => l.filter((f) => verifDe(f.sources) !== 'conteste').map(propre);

  // Les vivants utiles : ceux qui ont un ascendant publié ou relié.
  const parents = new Map(); for (const f of lot.filiations) parents.set(f.enfant, [...(parents.get(f.enfant) ?? []), f.parent]);
  const relie = new Map(), utile = (id, vus = new Set()) => { if (visible(id)) return true; if (relie.has(id)) return relie.get(id); if (vus.has(id)) return false; vus.add(id); const r = (parents.get(id) ?? []).some((p) => utile(p, vus)); relie.set(id, r); return r; };
  const gardes = new Set(lot.individus.filter((i) => utile(i.id)).map((i) => i.id));

  const individus = lot.individus.filter((i) => gardes.has(i.id)).map((i) => caches.has(i.id)
    ? { id: i.id, nom: null, prenoms: null, sexe: null, statut: i.statut, avecActe: i.avecActe, signale: null, faits: [], mentions: [], masque: true }
    : { ...net({ ...i, faits: [], mentions: [], identite: undefined }), identite: i.identite && Object.fromEntries(Object.entries(i.identite).map(([c, l]) => [c, sources(l)])), faits: retenus(i.faits), mentions: (i.mentions ?? []).filter((m) => actes.has(m.acte)) });
  const unions = lot.unions.filter((u) => visible(u.a) || visible(u.b)).map((u) => (!u.a || visible(u.a)) && (!u.b || visible(u.b))
    ? { ...propre(u), faits: retenus(u.faits) }
    : { id: u.id, a: visible(u.a) ? u.a : null, b: visible(u.b) ? u.b : null, faits: [], confiance: u.confiance, statut: u.statut, sources: muettes([...u.sources, ...u.faits.flatMap((f) => f.sources).filter((s) => s.verif === 'valide')]) });
  const filiations = lot.filiations.filter((f) => gardes.has(f.enfant) && gardes.has(f.parent)).map((f) => visible(f.enfant) && visible(f.parent) ? propre(f) : { ...f, note: null, sources: muettes(f.sources) });
  const garder = (m) => new Map([...m].filter(([id]) => visible(id)).map(([id, x]) => [id, net(x)]));
  const res = { ...lot, individus, unions, filiations, actes, dossiers: garder(lot.dossiers), recits: garder(lot.recits), alias: Object.fromEntries(Object.entries(lot.alias).filter(([a, b]) => visible(a) && visible(b))) };
  return { lot: res, interdits, noms: new Set(publiees.filter((i) => i.prenoms && i.nom).map((i) => plat(`${i.prenoms} ${i.nom}`).trim())), bilan: { publies: individus.filter((i) => !i.masque).length, proteges: caches.size, actes: actes.size, actesRetires: retires, imagesRetirees, caviardes } };
}

/**
 * Dernier contrôle, sur ce qui va être chiffré : aucun nom protégé dans aucun paquet.
 * Seule exception : un texte qui n'est rien d'autre que le nom complet d'une personne publiée (« Anne Marie X » n'est pas « Marie-José X »).
 */
export function controler(paquets, interdits, noms = new Set()) {
  for (const [nom, d] of paquets) textes(d, (t) => {
    const p = ` ${plat(t)} `;
    if (!noms.has(p.trim()) && interdits.some((c) => c.every((m) => p.includes(` ${m} `)))) throw new Error(`Publication arrêtée : un nom protégé reste dans « ${nom} »`);
    return t;
  });
}
