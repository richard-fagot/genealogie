// Ce que Claude doit rendre, et ce que le programme en vérifie : un passage cité existe, un changement d'avis dit ce qui l'a convaincu.
import { lireActe } from '../../memoire/contrat.js';

const texte = { type: 'string' }, entier = { type: 'integer' }, liste = (items) => ({ type: 'array', items }), objet = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, required, properties });
const raisons = liste(objet({ type: { enum: ['acte', 'deduction'] }, dit: texte, acte: entier, passage: texte }, ['type', 'dit'])), VERDICT = { enum: ['confirme', 'doute', 'indecis'] };
export const GENRES = ['information', 'rapprochement', 'lien', 'homonyme', 'doute', 'question', 'recherche', 'regle'];
export const AVEUGLE = objet({ demande: liste(entier), reponse: texte, certitude: { enum: ['sûr', 'probable', 'impossible à dire'] }, arguments: raisons });
export const FINAL = objet({ verdict: VERDICT, change: { type: 'boolean' }, convaincu: texte, arguments: raisons, departage: texte, recherche: { type: 'boolean' }, consequences: texte });
const COMMUN = { verdict: VERDICT, texte, arguments: raisons, departage: texte, recherche: { type: 'boolean' } };
export const REPONSE = objet(COMMUN);
export const ENSEMBLE = objet({ ...COMMUN, initiatives: liste(objet({ genre: { enum: GENRES }, texte, dit: liste(objet({ acte: entier, passage: texte })), deduit: texte, personnes: liste(texte), reprend: entier, nouveau: texte }, ['genre', 'texte', 'dit', 'deduit'])) });

const plat = (t) => String(t ?? '').normalize('NFC').replace(/[\s\u00a0]+/g, ' ').replace(/[’`]/g, "'").replace(/[«»“”"]/g, '').trim().toLowerCase();
/** Le passage est-il écrit dans l'acte ? Seuls les espaces, les apostrophes et les majuscules peuvent différer. */
export function citeBien(a, { acte, passage }) { const p = plat(passage), x = acte && lireActe(a, acte); return !!x && p.length > 1 && [x.texte, x.traduction].some((t) => plat(t).includes(p)); }

/** Ce qui ne va pas, dit à Claude pour qu'il le refasse. fournis : à l'aveugle, les seuls actes qu'il a reçus. */
export function manques(a, r, fournis) {
  const l = (r.arguments ?? []).flatMap((x, i) => x.type !== 'acte' ? [] : !x.acte || !x.passage ? [`Argument ${i + 1} : un argument appuyé sur un acte cite son numéro et un passage exact.`] : fournis && !fournis.includes(x.acte) ? [`Argument ${i + 1} : A${x.acte} ne t’a pas été remis.`] : citeBien(a, x) ? [] : [`Argument ${i + 1} : « ${x.passage} » n’est pas dans A${x.acte}. Recopie un passage exact, ou présente-le comme une déduction.`]);
  if (r.change && !r.convaincu?.trim()) l.push('Tu changes d’avis : dis dans « convaincu » ce qui t’a convaincu.');
  if ('reponse' in r && !r.demande?.length && !r.reponse?.trim()) l.push('La réponse à la question manque.');
  if ('texte' in r && !r.texte?.trim()) l.push('Le texte de l’avis manque.');
  if (('reponse' in r || 'change' in r) && !r.demande?.length && !r.arguments?.length) l.push('Donne au moins un argument.');
  return l;
}
const nom = (t) => plat(t).normalize('NFD').replace(/\p{M}/gu, '');
/** Après deux renvois, un passage introuvable n'est plus une citation : il s'affiche comme tel. noms : C1 → { nom, dit }, où « dit » distingue deux homonymes. */
export function ranger(a, r, fournis, noms = new Map()) {
  const lire = (t) => typeof t === 'string' ? t.replace(/\bC\d\b(?:(?:,| :| –)? \(?([\p{L}' -]+)\)?)?/gu, (tout, suite) => { const c = tout.slice(0, 2), n = noms.get(c); if (!n) return tout; return suite && nom(suite).startsWith(nom(n.nom)) ? n.dit + tout.slice(tout.indexOf(suite) + n.nom.length).replace(/^\)/, '') : n.dit + tout.slice(2); }).trim() : t;
  return { ...Object.fromEntries(Object.entries(r).filter(([c]) => !['arguments', 'initiatives', 'demande'].includes(c)).map(([c, v]) => [c, lire(v)])),
    arguments: (r.arguments ?? []).map((x) => { const bon = x.type === 'acte' && (!fournis || fournis.includes(x.acte)) && citeBien(a, x); return { type: bon ? 'acte' : 'deduction', dit: lire(x.dit), ...(bon ? { acte: x.acte, passage: x.passage } : x.type === 'acte' && { introuvable: x.passage ?? '' }) }; }) };
}
