import { inserer, modifier } from '../../../commun/base.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { actesSansImage } from '../../validation/contrat.js';

const GENRES = ['deposer', 'demander', 'repondre', 'entretenir'], CLES = ['genre', 'titre', 'detail', 'actes', 'lien'];
const lienWeb = (l) => /^https?:\/\//.test(l ?? '') ? l : null;
const invalide = (t) => Object.assign(new Error(t), { code: 'invalide' });
const exiger = (a, id) => { const x = a.db.prepare('SELECT * FROM actions WHERE id=?').get(id); if (!x) throw invalide(`Action ${id} inconnue`); return x; };

/** Les actes attendus, avec ce qui leur manque encore. */
function attendus(a, x) {
  return JSON.parse(x.actes).map((n) => { const y = lireActe(a, n); return { id: n, titre: [y.type.replace(/_/g, ' '), y.date, y.lieu].filter(Boolean).join(', '), manque: !y.vues.some((v) => v.image), lien: lienWeb(y.url) ?? y.vues.map((v) => lienWeb(v.url)).find(Boolean) ?? null }; });
}
/**
 * État calculé : une demande de dépôt dont tous les actes ont leur image est close, sans que personne le dise.
 * @returns {{id:number, genre:string, titre:string, detail:string|null, lien:string|null, actes:object[], etat:'a_faire'|'signalee'|'close', issue:string|null, reponse:string|null, motif:string|null}[]}
 */
export const lister = (a) => a.db.prepare('SELECT * FROM actions ORDER BY id').all().map((x) => {
  const actes = attendus(a, x), arrivee = x.genre === 'deposer' && actes.length > 0 && actes.every((y) => !y.manque);
  return { id: x.id, genre: x.genre, titre: x.titre, detail: x.detail, lien: lienWeb(x.lien), actes, etat: x.close_le || arrivee ? 'close' : x.issue ? 'signalee' : 'a_faire', issue: x.issue, reponse: x.reponse, motif: x.motif ?? (arrivee ? 'Image reçue et rattachée.' : null) };
});
/** @param {{id?:number, genre:string, titre:string, detail?:string, actes?:number[], lien?:string}} o id : corrige une action ouverte */
export function ajouter(a, { id, ...o }) {
  const inconnues = Object.keys(o).filter((c) => !CLES.includes(c)); if (inconnues.length) throw invalide(`Clés inconnues : ${inconnues.join(', ')}`);
  if (o.lien && !lienWeb(o.lien)) throw invalide('Lien attendu en http(s)'); for (const n of o.actes ?? []) if (!lireActe(a, n)) throw invalide(`Acte A${n} inconnu`);
  if (id ? 'genre' in o && !GENRES.includes(o.genre) : !GENRES.includes(o.genre)) throw invalide(`Genre attendu : ${GENRES.join(', ')}`);
  if (id ? 'titre' in o && !o.titre?.trim() : !o.titre?.trim()) throw invalide('Titre manquant');
  const ligne = { ...o, ...(o.actes && { actes: JSON.stringify(o.actes) }) };
  if (id) { exiger(a, id); geste(a, () => modifier(a.db, 'actions', id, ligne)); return id; }
  return geste(a, () => Number(inserer(a.db, 'actions', ligne)));
}
/** Réponse de l’utilisateur. L'action attend alors Claude ; elle n'est pas close. */
export function repondre(a, id, { issue, reponse }) {
  const x = lister(a).find((y) => y.id === id) ?? exiger(a, id), texte = String(reponse ?? '').trim();
  if (x.etat === 'close') throw invalide('Cette action est déjà close'); if (!['fait', 'impossible'].includes(issue)) throw invalide('Réponse attendue : fait ou impossible');
  if (x.genre === 'repondre' && issue === 'fait' && !texte) throw invalide('Écris ta réponse');
  if (texte.length > 4000) throw invalide('Réponse trop longue');
  geste(a, () => a.db.prepare("UPDATE actions SET issue=?,reponse=?,repondu_le=datetime('now') WHERE id=?").run(issue, texte || null, id));
}
export function reprendre(a, id) {
  if (exiger(a, id).close_le) throw invalide('Cette action est déjà close');
  geste(a, () => a.db.prepare('UPDATE actions SET issue=NULL,reponse=NULL,repondu_le=NULL WHERE id=?').run(id));
}
export function clore(a, id, motif) {
  if (!motif?.trim?.()) throw invalide('Indique --motif'); exiger(a, id);
  geste(a, () => a.db.prepare("UPDATE actions SET motif=?,close_le=datetime('now') WHERE id=?").run(motif, id));
}
/** Actes de famille sans image que personne n'a demandés : rien ne doit rester oublié. */
export function oublis(a) {
  const demandes = new Set(lister(a).filter((x) => x.etat !== 'close').flatMap((x) => x.actes.map((y) => y.id)));
  return actesSansImage(a).map((x) => x.acte.id).filter((n) => !demandes.has(n));
}
