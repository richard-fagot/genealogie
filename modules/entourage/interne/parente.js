// Ce qu'un acte dit du lien entre un témoin et les autres : « oncle de l’épouse », « beau-frère de l’époux ». Calcul pur.
import { plat } from '../../../commun/noms.js';

const LIENS = [['grand-parent', /\bgrand (pere|mere)\b|\baieule?\b/], ['beau-frere', /\b(beau frere|belle s(oe|œ|e)ur)\b/], ['bel-oncle', /\b(bel|beau) oncle\b|\bbelle tante\b/], ['beau-parent', /\bbeau pere\b|\bbelle mere\b/], ['gendre', /\bgendre\b|\bbeau fils\b|\bbelle fille\b|\bbru\b/],
  ['frere', /\bfrere\b|\bs(oe|œ|e)ur\b/], ['oncle', /\boncle\b|\btante\b/], ['cousin', /\bcousine?\b/], ['neveu', /\bneveu\b|\bniece\b/], ['enfant', /\bfils\b|\bfille\b/], ['parent', /\bpere\b|\bmere\b/]];
const CIBLE = /\b(?:de l |du |de la |de )(epouse|epoux|enfant|defunte|defunt|mariee?)\b/;
export const TEMOIN = /temoin|declarant|parrain|marraine/;
/** Un proche présent, noté par sa seule parenté : « frere », « cousin germain ». Dans un recensement, ce serait un membre du ménage. */
const PROCHE = /^(beau (frere|pere|fils)|belle s|bel oncle|frere|soeur|sœur|oncle|tante|cousine?|neveu|niece|gendre|petit fils|fils|fille)\b/, VITAL = /^(naissance|bapteme|mariage|mariage_religieux|deces|sepulture)$/;
export const estTemoin = (type, role) => { const r = plat(role ?? ''); return TEMOIN.test(r) || (VITAL.test(type) && PROCHE.test(r)); };

const BREF = /(?:^|[,;»«])\s*([^,;»«]*?(?:époux|épouse|epoux|epouse|enfant|défunte?|defunte?|mariée?))(?![\p{L}])/iu;
const SEUL = /^(son |sa )?((beau |bel |belle |demi |petit |grand )?(frere|soeur|sœur|oncle|tante|cousine?|neveu|niece|fils|fille|pere|mere)|gendre|aieule?)( (germaine?|paternel(le)?|maternel(le)?|par alliance))?(?=\s*([,;(]|$))/;

/**
 * @param {{role?:string, note?:string}} m
 * @returns {{lien:string, cible:string|null, cote:'pere'|'mere'|null, texte:string, bref:string}|null} bref : « oncle de l’épouse », sans le reste de la note ; lien « aucun » : l'acte dit qu'il n'est pas parent ; cible null : l'enfant ou le défunt, seul sujet de l'acte
 */
export function parenteDite({ role, note }) {
  const n = plat(note ?? ''), r = plat(role ?? '');
  if (/\b(non parent|sans parente|non parente)\b/.test(n)) return { lien: 'aucun', cible: null, cote: null, texte: note, bref: 'sans parenté' };
  const c = CIBLE.exec(n)?.[1], cote = /\bpaternel/.test(n) ? 'pere' : /\bmaternel/.test(n) ? 'mere' : null, lire = (t) => LIENS.find(([, e]) => e.test(t))?.[0];
  // « fils de cultivateur » n'est pas un lien : la note doit nommer l'époux, l'enfant ou le défunt juste après.
  const avant = c && lire(n.slice(0, CIBLE.exec(n).index + 1)); if (avant) return { lien: avant, cible: c.replace(/^mariee$/, 'epouse').replace(/^marie$/, 'epoux'), cote, texte: note, bref: BREF.exec(note)?.[1].trim() ?? note };
  // « frère », « cousin germain, ne sait signer » : l'enfant ou le défunt, seul sujet possible.
  const seul = estTemoin('naissance', role) && SEUL.exec((note ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/-/g, ' ')); if (seul) return { lien: lire(seul[0]), cible: null, cote, texte: note, bref: note.split(/[,;(]/)[0].trim() };
  const dit = estTemoin('naissance', role) && lire(r); return dit ? { lien: dit, cible: null, cote: null, texte: role, bref: role.replace(/,?\s*(t[ée]moin|d[ée]clarante?)\b/i, '').replace(/^frere$/, 'frère').trim() } : null;
}

const NOMME = /t[ée]moins?\b|parrain|marraine|en pr[ée]sence d(?!e s(?:es|on|a)\b)|getuygen|getuigen|testibus|testes|susceptor|patrin|świadk(?!ów niniejszy)|свид[ѣе]тел/i;
const MOTS = /(?<![\p{L}])(?:beaux?[- ]?fr[eè]res?|belles?[- ]?s(?:œ|oe)urs?|bel[- ]oncle|oncles?|tantes?|fr[eè]res?|s(?:œ|oe)urs?|cousine?s?|neveux?|ni[eè]ces?|gendres?|beau[- ]?p[eè]re|grand[- ]?(?:p[eè]re|m[eè]re))(?![\p{L}])/giu, DIT = /frere|soeur|sœur|oncle|tante|cousin|neveu|niece|gendre|beau (pere|fils)|grand (pere|mere)|aieul|petit fils/;
/**
 * Ce qu'un acte dit de l'entourage et que sa liste de personnes ne reprend pas. Un mot peut tromper : on signale, on n'interdit pas.
 * @param {{type:string, texte?:string, mentions?:{role?:string, nom?:string, note?:string}[]}} acte
 * @returns {string[]} vide si rien ne manque
 */
export function omissions({ type, texte, mentions = [] }) {
  if (!VITAL.test(type) || !texte) return []; const l = [], t = texte.replace(/\s+/g, ' ');
  if (NOMME.test(t) && !mentions.some((m) => estTemoin(type, m.role))) l.push('le texte nomme des témoins, parrains ou déclarants, absents des personnes');
  // « Cécile Frère » est un nom, pas un lien.
  const noms = new Set(mentions.flatMap((m) => plat(m.nom ?? '').split(' '))), mots = [...t.matchAll(MOTS)].map((m) => m[0]).filter((m) => !noms.has(plat(m))), dits = mentions.filter((m) => DIT.test(plat(`${m.role ?? ''} ${m.note ?? ''}`))).length;
  if (mots.length > dits) l.push(`parenté écrite, non relevée dans « note » : ${[...new Set(mots.map((m) => m.toLowerCase()))].join(', ')} (${mots.length} dans le texte, ${dits} relevée${dits > 1 ? 's' : ''})`);
  return l;
}
