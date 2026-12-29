// Ce que Claude propose de lui-même. Rien n'en découle sans l'utilisateur ; ce qu'il a écarté ne revient pas sans élément nouveau, et c'est le programme qui le vérifie.
import { inserer } from '../../../commun/base.js';
import { plat } from '../../../commun/noms.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { trouverId } from '../../validation/contrat.js';
import { empreintes, lire } from './dossier.js';
import { GENRES, citeBien } from './reponse.js';

const refus = (texte) => Object.assign(new Error(texte), { code: 'invalide' }), VIDES = new Set(['dans', 'pour', 'avec', 'cette', 'celui', 'elle', 'leur', 'sont', 'etre', 'acte', 'serait', 'pourrait', 'peut', 'plus', 'meme', 'donc', 'aussi', 'comme', 'sans']);
const suitesDe = (a, id) => a.db.prepare('SELECT nature,auteur,texte,le FROM initiatives_suites WHERE initiative_id=? ORDER BY id').all(id);
/** @returns {object[]} la plus récente d'abord ; etat : ouverte, acceptee, refusee, fait */
export function listerInitiatives(a) {
  return a.db.prepare('SELECT * FROM initiatives ORDER BY id DESC').all().map((x) => { const suites = suitesDe(a, x.id); return { ...x, individus: lire(x.individus, []), dit: lire(x.dit, []), pieces: lire(x.pieces, []), nouveau: lire(x.nouveau), suites, etat: suites.filter((s) => s.nature !== 'repondu').at(-1)?.nature ?? 'ouverte' }; });
}
const mots = (t) => new Set(plat(t).split(/[^a-z0-9]+/).filter((m) => m.length > 3 && !VIDES.has(m)));
/** La même idée, dite autrement : mêmes personnes et même genre, ou presque les mêmes mots. */
function pareille(x, y) {
  const memes = x.individus.length > 0 && [...x.individus].sort().join() === [...y.individus].sort().join(), p = mots(x.texte), q = mots(y.texte), communs = [...p].filter((m) => q.has(m)).length, proche = communs / (Math.min(p.size, q.size) || 1);
  return (memes && x.genre === y.genre && (x.acte_id === y.acte_id || proche >= 0.4)) || (proche >= 0.7 && (memes || x.acte_id === y.acte_id));
}
/**
 * @param {{genre, texte, dit?:{acte,passage}[], deduit?, personnes?:string[], reprend?:number, nouveau?:string}} o
 * @returns {{id:number}|{ecartee:string}} ecartee : pourquoi elle n'entre pas
 */
export function proposer(a, o, { acte = null, avis = null } = {}) {
  if (!GENRES.includes(o.genre)) throw refus(`Genre attendu : ${GENRES.join(', ')}`); if (!o.texte?.trim()) throw refus('Une initiative se dit en une phrase au moins.');
  const dit = (o.dit ?? []).filter((d) => citeBien(a, d)); if (dit.length < (o.dit?.length ?? 0)) return { ecartee: 'un passage cité n’est pas dans l’acte' };
  const individus = [...new Set((o.personnes ?? []).flatMap((p) => { try { return [trouverId(a, p)]; } catch { return []; } }))], ici = acte ?? o.acte ?? dit[0]?.acte ?? null; if (ici && !lireActe(a, ici)) throw refus(`Acte inconnu : A${ici}`);
  const x = { genre: o.genre, texte: o.texte.trim(), acte_id: ici, individus }, avant = listerInitiatives(a).filter((y) => pareille(x, y) || y.id === o.reprend), pieces = empreintes(a, [...(ici ? [ici] : []), ...dit.map((d) => d.acte)]);
  if (avant.some((y) => ['ouverte', 'acceptee', 'fait'].includes(y.etat))) return { ecartee: 'déjà proposée' };
  // Un élément nouveau est une pièce : un acte que l'ancienne proposition ne citait pas, ou dont le texte a changé depuis.
  const refusees = avant.filter((y) => y.etat === 'refusee'), vues = new Set(refusees.flatMap((y) => y.pieces.map((p) => `${p.acte}/${p.empreinte}`))), neuves = pieces.filter((p) => dit.some((d) => d.acte === p.acte) && !vues.has(`${p.acte}/${p.empreinte}`));
  if (refusees.length && (!neuves.length || !o.nouveau?.trim())) return { ecartee: `déjà refusée (n° ${refusees[0].id}), sans élément nouveau` };
  return { id: geste(a, () => inserer(a.db, 'initiatives', { avis_id: avis, genre: x.genre, acte_id: ici, individus: JSON.stringify(individus), texte: x.texte, dit: JSON.stringify(dit), deduit: o.deduit?.trim() || null, pieces: JSON.stringify(pieces), reprend: refusees[0]?.id ?? null, nouveau: refusees.length ? JSON.stringify({ dit: o.nouveau.trim(), actes: neuves.map((p) => p.acte) }) : null })) };
}
/** Le geste de l'utilisateur. Accepter ne change aucune donnée : la suite est faite par la session principale (« bilan »). */
export function repondreInitiative(a, id, nature, texte, auteur = 'Utilisateur') {
  const x = listerInitiatives(a).find((y) => y.id === id), t = String(texte ?? '').trim(); if (!x) throw refus('Initiative inconnue');
  if (nature === 'refusee' && !t) throw refus('Dis pourquoi : Claude en tiendra compte.'); if (nature === 'repondu' && !t) throw refus('Écris ta réponse.');
  if (nature !== 'fait' && x.etat !== 'ouverte') throw Object.assign(new Error('Cette proposition a déjà sa réponse. Recharge la page.'), { code: 'perimee' });
  geste(a, () => inserer(a.db, 'initiatives_suites', { initiative_id: id, nature, auteur, texte: t || null })); return x;
}
