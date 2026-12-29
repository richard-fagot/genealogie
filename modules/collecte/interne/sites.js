// Un agent par site, dans les limites de docs/sites.md. Tout tient dans des fichiers : aucun agent n'écrit dans la base.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PROJET } from '../../../commun/base.js';

/** Les lignes de l'utilisateur (arbres/.sites/sites.md, hors Git) passent avant le catalogue commun. */
const catalogue = () => ['arbres/.sites/sites.md', 'docs/sites.md'].map((f) => join(PROJET, f)).filter(existsSync).map((f) => readFileSync(f, 'utf8')).join('\n');

export const dossierFile = (a, ...p) => { const d = join(a.dossier, 'file', ...p); mkdirSync(d, { recursive: true }); return d; };
/** Réservations et pages du jour : à côté des arbres, communes à tous. Un site ne compte pas nos arbres, il compte nos visites. */
const commun = (a, ...p) => { const d = join(dirname(a.dossier), '.sites', ...p); mkdirSync(d, { recursive: true }); return d; };
const MODES = ['ASSISTÉ', 'MANUEL', 'À VÉRIFIER'], PAR_JOUR = 100, PAUSE = 5000;

/** Ligne du catalogue d'un site, donné par son code (AD59, Agatha) ou son adresse. */
export function lireSite(nom, source = catalogue()) {
  const cherche = String(nom ?? '').toLowerCase(), lignes = source.split('\n').filter((l) => l.startsWith('|')).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  for (const c of lignes) {
    const mode = c.map((x) => x.replace(/\*/g, '')).find((x) => MODES.includes(x)), adresse = c[0].match(/[\w-]+(?:\.[\w-]+)+/)?.[0]?.toLowerCase(), code = c[0].match(/\((\w+)\)/)?.[1];
    if (mode && adresse && [adresse, code?.toLowerCase()].includes(cherche)) return { adresse, code: code ?? adresse, mode, limite: Math.min(PAR_JOUR, +(c.join(' ').match(/(\d+) vues par jour/)?.[1] ?? PAR_JOUR)) };
  }
  throw new Error(`Site « ${nom} » absent de docs/sites.md, ou sans code ni adresse`);
}
const fiche = (a, s) => join(commun(a, 'tenus'), `${s.adresse}.json`), jour = () => new Date().toISOString().slice(0, 10);
const carnet = (a, s) => join(commun(a, 'pages'), `${s.adresse}-${jour()}.txt`), pages = (f) => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : [];
export const tenant = (a, s) => existsSync(fiche(a, s)) ? JSON.parse(readFileSync(fiche(a, s), 'utf8')) : null;

/** Limite du jour : celle du site, plus les pages que l’utilisateur a accordées à cette réservation (`--accord`). */
const plafond = (s, t) => s.limite + (t?.accord ?? 0);
/** Pages encore permises : la limite du jour, et celle de la mission si elle est donnée. */
function reste(a, s, t, l = pages(carnet(a, s))) {
  const miennes = l.filter((x) => { const [le, qui] = x.split('\t'); return qui === t?.agent && le >= t.depuis; }).length;
  return Math.min(plafond(s, t) - l.length, t?.limite ? t.limite - miennes : Infinity);
}
const registre = (a) => join(commun(a), 'accords.json');
/** Sites que l'utilisateur a ouverts à Claude. @returns {Object<string, {le:string}>} par adresse */
export const lireAccords = (a) => existsSync(registre(a)) ? JSON.parse(readFileSync(registre(a), 'utf8')) : {};
/** L'accord vaut pour tous les arbres : consulter le site avec Claude, et garder l'image des actes de la famille. */
export function accorder(a, nom, oui, source) {
  const s = lireSite(nom, source), l = lireAccords(a); if (oui) l[s.adresse] = { le: jour() }; else delete l[s.adresse];
  writeFileSync(registre(a), `${JSON.stringify(l, null, 1)}\n`); return s;
}
/** Réserve un site, avec une limite de pages propre à la mission. Échoue s'il est déjà tenu, ou si son mode interdit d'y aller. */
export function prendre(a, nom, agent, source, limite, accord) {
  if (!agent) throw new Error('Indique --agent <nom>');
  if (limite != null && !(Number.isInteger(+limite) && +limite > 0)) throw new Error('--limite attend un nombre de pages');
  if (accord != null && !(Number.isInteger(+accord) && +accord > 0)) throw new Error('--accord attend le nombre de pages en plus accordées par l’utilisateur');
  const s = lireSite(nom, source); if (s.mode !== 'ASSISTÉ') throw new Error(`${s.adresse} est en mode ${s.mode} : aucun agent n'y va`);
  if (!lireAccords(a)[s.adresse]) throw new Error(`${s.adresse} n'est pas ouvert à Claude. L'utilisateur seul l'ouvre, dans son propre terminal : ./gen collecte autoriser ${s.code}`);
  // « wx » : le système de fichiers départage deux agents simultanés.
  try { writeFileSync(fiche(a, s), JSON.stringify({ agent, code: s.code, depuis: new Date().toISOString(), ...(limite != null && { limite: +limite }), ...(accord != null && { accord: +accord }) }), { flag: 'wx' }); }
  catch (e) { if (e.code !== 'EEXIST') throw e; const t = tenant(a, s); if (t?.agent !== agent) throw new Error(`${s.adresse} est déjà pris par ${t?.agent}`); }
  return { ...s, reste: reste(a, s, tenant(a, s)) };
}
export function rendre(a, nom, agent, source) {
  const s = lireSite(nom, source), t = tenant(a, s); if (!t) return s;
  if (agent && t.agent !== agent) throw new Error(`${s.adresse} est tenu par ${t.agent}`);
  unlinkSync(fiche(a, s)); return s;
}
export function exigerTenant(a, nom, agent, source) {
  const s = lireSite(nom, source), t = tenant(a, s); if (!agent || t?.agent !== agent) throw new Error(`${s.adresse} : prends d'abord le site (./gen collecte prendre ${s.code} --agent ${agent ?? '<nom>'})`);
  return s;
}
/** Avant chaque page : décompte, attente de 5 s depuis la précédente, refus au-delà de la limite ou d'une page déjà ouverte ce jour. */
export async function ouvrirPage(a, nom, agent, adresse, { source, pause = PAUSE } = {}) {
  const s = exigerTenant(a, nom, agent, source), f = carnet(a, s), l = pages(f); if (!adresse) throw new Error('Indique la page : --page <adresse ou cote et vue>');
  const max = plafond(s, tenant(a, s)); if (l.length >= max) throw new Error(`${s.adresse} : ${max} pages ouvertes aujourd'hui, limite atteinte. Arrête et rends le site.`);
  if (reste(a, s, tenant(a, s), l) <= 0) throw new Error(`Limite de ta mission atteinte (${tenant(a, s).limite} pages). Arrête et rends le site.`);
  if (l.some((x) => x.split('\t')[2] === adresse)) throw new Error('Page déjà ouverte aujourd\'hui : relis ce qui en a été déposé');
  const attente = l.length ? Date.parse(l.at(-1).split('\t')[0]) + pause - Date.now() : 0; if (attente > 0) await new Promise((r) => setTimeout(r, Math.min(attente, pause)));
  appendFileSync(f, `${new Date().toISOString()}\t${agent}\t${adresse}\n`);
  return reste(a, s, tenant(a, s));
}
/** Combien de vues cet agent vient d'ouvrir l'une après l'autre dans le même registre. Informe, n'empêche rien. */
export function vuesDeSuite(a, nom, agent, source) {
  const l = pages(carnet(a, lireSite(nom, source))).map((x) => x.split('\t')).filter((x) => x[1] === agent).map((x) => x[2]?.match(/^(.*?)(\d+)\D*$/)).reverse(); let n = l[0] ? 1 : 0;
  while (n && l[n] && l[n][1] === l[0][1] && Math.abs(l[n][2] - l[n - 1][2]) === 1) n++; return n;
}
export const sitesPris = (a) => readdirSync(commun(a, 'tenus')).filter((f) => f.endsWith('.json')).map((f) => ({ adresse: f.slice(0, -5), ...JSON.parse(readFileSync(join(commun(a, 'tenus'), f), 'utf8')) }));
export const compterPages = (a) => readdirSync(commun(a, 'pages')).filter((f) => f.endsWith(`${jour()}.txt`)).map((f) => ({ adresse: f.slice(0, -15), n: pages(join(commun(a, 'pages'), f)).length }));
