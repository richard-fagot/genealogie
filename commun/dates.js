// Dates approximatives : lecture du français, bornes en jours, affichage, GEDCOM.
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MOIS_AFF = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_GED = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const REPUB = ['vendemiaire', 'brumaire', 'frimaire', 'nivose', 'pluviose', 'ventose', 'germinal', 'floreal', 'prairial', 'messidor', 'thermidor', 'fructidor'];
// Jour de septembre du 1er vendémiaire, ans I (1792) à XIV (1805).
const DEBUT_AN = [22, 22, 22, 23, 22, 22, 22, 23, 23, 23, 23, 24, 23, 23];
const ROMAINS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv'];

export const AN = 365.2425;
/** Marge de « vers 1850 », en années de part et d'autre. */
export const MARGE_VERS = 5;

const jour = (a, m, j) => { const d = new Date(0); d.setUTCFullYear(a, m - 1, j); return Math.round(d.getTime() / 864e5); };
const dernier = (a, m) => { const d = new Date(0); d.setUTCFullYear(a, m, 0); return d.getUTCDate(); };
const depuisJour = (n) => { const d = new Date(n * 864e5); return { a: d.getUTCFullYear(), m: d.getUTCMonth() + 1, j: d.getUTCDate() }; };

function point(t) {
  let m;
  if ((m = t.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/))) return verifier(+m[1], +m[2], m[3] && +m[3]);
  if ((m = t.match(/^(?:(\d{1,2})[/.])?(\d{1,2})[/.](\d{4})$/))) return verifier(+m[3], +m[2], m[1] && +m[1]);
  if ((m = t.match(/^(\d{3,4})$/))) return { a: +m[1] };
  if ((m = t.match(/^(?:(\d{1,2})(?:er)? )?([a-z]+) (\d{3,4})$/)) && MOIS.includes(m[2])) return verifier(+m[3], MOIS.indexOf(m[2]) + 1, m[1] && +m[1]);
  if ((m = t.match(/^(?:(\d{1,2})(?:er)? )?(?:(?:jour )?(complementaires?|sans culottides?)|([a-z]+))(?: de)?(?: l)? an ([ivx]+|\d{1,2})$/))) {
    const an = /^\d/.test(m[4]) ? +m[4] : ROMAINS.indexOf(m[4]) + 1;
    const mois = m[2] ? 12 : REPUB.indexOf(m[3]);
    if (an < 1 || an > 14 || mois < 0) return null;
    const debut = jour(1791 + an, 9, DEBUT_AN[an - 1]) + mois * 30;
    if (m[1]) { if (+m[1] < 1 || +m[1] > (m[2] ? 6 : 30)) return null; return depuisJour(debut + +m[1] - 1); }
    return { min: debut, max: debut + (m[2] ? 5 : 29) };
  }
  if ((m = t.match(/^an ([ivx]+|\d{1,2})$/))) {
    const an = /^\d/.test(m[1]) ? +m[1] : ROMAINS.indexOf(m[1]) + 1;
    if (an < 1 || an > 14) return null;
    const debut = jour(1791 + an, 9, DEBUT_AN[an - 1]);
    return { min: debut, max: debut + 364 };
  }
  return null;
}
function verifier(a, m, j) {
  if (m < 1 || m > 12 || (j !== undefined && (j < 1 || j > dernier(a, m)))) return null;
  return j ? { a, m, j } : { a, m };
}
const bornes = (p) => p.min !== undefined ? p
  : { min: jour(p.a, p.m ?? 1, p.j ?? 1), max: jour(p.a, p.m ?? 12, p.j ?? dernier(p.a, p.m ?? 12)) };

/**
 * @typedef {{type:'simple'|'vers'|'avant'|'apres'|'entre', p:object, q?:object, min:number, max:number, origine:string}} DateGen
 * min et max sont en jours depuis 1970, infinis si la borne est inconnue.
 * @returns {DateGen|null} null si vide ; erreur si illisible.
 */
export function lireDate(texte) {
  const origine = String(texte ?? '').trim();
  if (!origine) return null;
  let t = origine.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ' ').replace(/-culottide/g, ' culottide').replace(/\s+/g, ' ');
  let type = 'simple';
  if (/\?$/.test(t)) { type = 'vers'; t = t.replace(/\s*\?$/, ''); }
  let m;
  const echec = () => new Error(`Date illisible : « ${origine} »`);
  if ((m = t.match(/^(?:entre |de )?(.+?)(?: et | a |\.\.)(.+)$/))) {
    const p = point(m[1]), q = point(m[2]);
    if (!p || !q || bornes(p).min > bornes(q).max) throw echec();
    return { type: 'entre', p, q, min: bornes(p).min, max: bornes(q).max, origine };
  }
  if ((m = t.match(/^(vers|environ|ca\.?|circa|~|avant|<|apres|>)\s*(?:le |l )?(.+)$/))) {
    type = /^(avant|<)/.test(m[1]) ? 'avant' : /^(apres|>)/.test(m[1]) ? 'apres' : 'vers';
    t = m[2];
  }
  const p = point(t.replace(/^le /, ''));
  if (!p) throw echec();
  const b = bornes(p), marge = Math.round(MARGE_VERS * AN);
  const [min, max] = type === 'vers' ? [b.min - marge, b.max + marge]
    : type === 'avant' ? [-Infinity, b.min - 1] : type === 'apres' ? [b.max + 1, Infinity] : [b.min, b.max];
  return { type, p, min, max, origine };
}

const affPoint = (p) => p.min !== undefined ? `entre ${affPoint(depuisJour(p.min))} et ${affPoint(depuisJour(p.max))}`
  : [p.j === 1 ? '1er' : p.j, p.m && MOIS_AFF[p.m - 1], p.a].filter(Boolean).join(' ');

/** Affichage français ; l'original républicain est rappelé entre parenthèses. */
export function afficherDate(texte) {
  const d = lireDate(texte);
  if (!d) return '';
  const s = d.type === 'entre' ? `entre ${affPoint(d.p)} et ${affPoint(d.q)}`
    : { simple: '', vers: 'vers ', avant: 'avant ', apres: 'après ' }[d.type] + affPoint(d.p);
  return /\ban\b/i.test(d.origine) ? `${s} (${d.origine})` : s;
}

const gedPoint = (p) => [p.j, p.m && MOIS_GED[p.m - 1], p.a].filter(Boolean).join(' ');
/** @returns {{date:string, phrase?:string}|null} */
export function dateGedcom(texte) {
  const d = lireDate(texte);
  if (!d) return null;
  const etendu = d.p.min !== undefined;
  const p = etendu ? depuisJour(d.p.min) : d.p, q = etendu ? depuisJour(d.p.max) : d.q;
  const date = d.type === 'entre' || (etendu && d.type === 'simple') ? `BET ${gedPoint(p)} AND ${gedPoint(d.q?.min !== undefined ? depuisJour(d.q.max) : q)}`
    : { simple: '', vers: 'ABT ', avant: 'BEF ', apres: 'AFT ' }[d.type] + gedPoint(d.type === 'apres' && etendu ? q : p);
  return /\ban\b|\?/i.test(d.origine) ? { date, phrase: d.origine } : { date };
}

export const versISO = (n) => Number.isFinite(n) ? new Date(n * 864e5).toISOString().slice(0, 10) : null;
