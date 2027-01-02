// Quelle valeur retenir quand plusieurs actes ne disent pas la même chose : l’utilisateur, puis Claude, puis une règle fixe. Et le fil des justifications de chaque donnée (décisions 029 et 031).
import './schema.js';
import { transaction } from '../../../commun/base.js';
import { afficherDate, lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { estReconstitue } from './confiance.js';
import { cleLien, cleUnion, valeurFait, verifDe } from './verifications.js';

/** Une seule valeur est vraie : naissance, baptême, décès, inhumation. Un métier ou un domicile, lui, s'ajoute. */
export const VITAUX = { NAISSANCE: 'naissance', BAPTEME: 'bapteme', DECES: 'deces', INHUMATION: 'inhumation' };
export const DIT = 'Dit par l’utilisateur';
const NOMS = ['nom', 'prenoms'], TYPE = Object.fromEntries(Object.entries(VITAUX).map(([t, r]) => [r, t]));
/** L'acte de l'événement même, puis celui qui le dit de près. */
const PROPRE = { NAISSANCE: [/naissance/i, /bapt/i], BAPTEME: [/bapt/i, /naissance/i], DECES: [/d[ée]c[èe]s/i, /s[ée]pult|inhum/i], INHUMATION: [/s[ée]pult|inhum/i, /tombe/i] };
const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);
const refus = (code, texte) => Object.assign(new Error(texte), { code });

/**
 * Le sujet d'une donnée : stable quand le dossier est réécrit. Un lien, ou un fait de couple, n'en a qu'un, le même sur les deux fiches.
 * @param {string|object|null} qui identifiant d'une personne, ou couple pour un fait de couple
 */
export function sujetDe(qui, f) {
  if (f.enfant) return cleLien(f); if ('a' in f) return cleUnion(f);
  const reste = { METIER: () => plat(f.valeur), RESIDENCE: () => plat(`${f.lieu ?? ''} ${f.valeur ?? ''}`) }[f.type];
  if (qui && typeof qui === 'object') qui = cleUnion(qui);
  return VITAUX[f.type] ? `${qui}/${VITAUX[f.type]}` : `${qui}/${f.type}/${reste ? reste() : plat(valeurFait(f))}`;
}
/**
 * L'état de chaque donnée, tiré de son fil : on ne fait qu'y ajouter, la dernière entrée l'emporte.
 * @returns {Map<string, {choix:{Utilisateur?:object, Claude?:object}, doute:object|null, fil:object[]}>} par sujet, fil du plus ancien au plus récent
 */
export function lireArbitrages(a) {
  if (tous(a, "SELECT 1 FROM sqlite_master WHERE name='arbitrages'").length) throw new Error(`Arbre ${a.nom} : justifications à reprendre avant tout. Lance ./gen --arbre ${a.nom} validation reprendre-justifications --confirmer`);
  const m = new Map();
  for (const x of tous(a, 'SELECT * FROM justifications ORDER BY id')) {
    let s = m.get(x.sujet); if (!s) m.set(x.sujet, s = { choix: {}, doute: null, fil: [] }); s.fil.push(x);
    if (x.nature === 'choix' || x.nature === 'saisie') s.choix[x.auteur] = x; else if (x.nature === 'choix_annule') delete s.choix[x.auteur]; else if (x.nature === 'doute') s.doute = x; else if (x.nature === 'doute_leve') s.doute = null;
  }
  return m;
}
const choixDe = (arb, sujet) => { const c = arb.get(sujet)?.choix; return c?.Utilisateur ?? c?.Claude; };
/** Le nom que l’utilisateur, sinon Claude, a retenu. Il s'applique à la lecture : la base garde celui d'avant. */
export const nomChoisi = (arb, id, champ) => choixDe(arb, `${id}/${champ}`)?.valeur;
export const appliquerNoms = (arb, i) => { if (arb.size) for (const c of NOMS) { const v = nomChoisi(arb, i.id, c); if (v != null) i[c] = v; } return i; };

const largeur = (f) => { const d = f.date && lireDate(f.date); if (!d) return Infinity; const l = d.max - d.min; return Number.isFinite(l) ? l : 1e9; };
/** 0 et 1 : l'original de l'événement, ou de celui qui le suit de près ; 2 et 3 : les mêmes, reconstitués ; 4 : un autre acte ; 5 : aucun. */
const rangActe = (f, type, lire) => Math.min(5, ...f.sources.filter((s) => s.acte).map((s) => { const i = PROPRE[f.type].findIndex((r) => r.test(type(s.acte) ?? '')); return i < 0 ? 4 : i + (estReconstitue(lire(s.acte)) ? 2 : 0); }));
/** Du plus fort au plus faible. Chaque critère sait se dire. */
const CRITERES = [
  ['non contesté', (f) => verifDe(f.sources) === 'conteste' ? 1 : 0],
  ['un acte, pas un simple témoignage', (f) => f.sources.some((s) => s.acte) ? 0 : 1],
  ['l’acte de l’événement', (f, type, lire) => rangActe(f, type, lire)],
  // « Juste » dit que l'acte est bien lu, et sur la bonne personne ; pas que sa date est la vraie. Il ne départage donc que des actes de même force.
  ['vérifié par toi', (f) => verifDe(f.sources) === 'valide' ? 0 : 1],
  ['plus précis', (f) => largeur(f)],
  ['plus complet', (f) => f.lieu ? 0 : 1],
];
const comparer = (type, lire) => (x, y) => { for (const [, g] of CRITERES) { const d = g(x, type, lire) - g(y, type, lire); if (d) return d; } return 0; };

/** Empreinte des valeurs en présence : ce que Claude a écrit pour d'autres valeurs ne vaut plus. */
const enPresence = (l) => l.map(valeurFait).sort().join('\n');
/** La valeur telle qu'en base, même quand un autre lieu a été retenu. */
const brute = (f) => f.brute ?? valeurFait(f);
/**
 * Place en premier la valeur retenue de chaque fait unique, et marque « retenu ». Une valeur saisie par l’utilisateur, ou disparue des actes depuis son choix, devient un fait sans acte. Un lieu choisi remplace celui de la valeur retenue, sans toucher à sa date.
 * @param {Map} arb rendu par lireArbitrages
 * @param {(i:object, rubrique:string)=>string} presence valeurs en présence dans tout l'arbre, même si la lecture est partielle
 */
export function retenir(a, arb, i, presence) {
  const lire = (n) => lireActe(a, n), type = (n) => lire(n)?.type; i.presence = {};
  for (const [t, r] of Object.entries(VITAUX)) {
    const places = i.faits.flatMap((f, n) => f.type === t ? [n] : []), l = places.map((n) => i.faits[n]), c = arb.get(`${i.id}/${r}`)?.choix ?? {}; i.presence[r] = enPresence(l);
    const choix = [c.Utilisateur, c.Claude && (c.Claude.presence == null || c.Claude.presence === presence(i, r)) ? c.Claude : null].filter(Boolean); if (!l.length && !choix.length) continue;
    if (l.length > 1) l.sort(comparer(type, lire));
    for (const c of choix) {
      let f = l.find((x) => valeurFait(x) === c.valeur);
      if (!f && c.auteur === 'Utilisateur') { const [date, lieu, valeur] = c.valeur.split('|').map((v) => v || null); f = { type: t, date, lieu, valeur, confiance: 'declare', statut: 'valide', note: null, sources: [{ libelle: DIT }] }; l.push(f); }
      if (!f) continue;
      l.splice(l.indexOf(f), 1); l.unshift(f); f.par = c.auteur; break;
    }
    l.forEach((f, n) => { f.retenu = !n; }); if (l.length && arb.get(`${i.id}/${r}`)?.doute) l[0].doute = true;
    const lieu = choixDe(arb, `${i.id}/${r}/lieu`); if (lieu && l.length) { l[0].brute = valeurFait(l[0]); l[0].lieuBrut = l[0].lieu; l[0].lieu = lieu.valeur; }
    const reste = l.slice(places.length); places.forEach((n, k) => { i.faits[n] = l[k]; }); i.faits.push(...reste);
  }
}

const dire = (f) => [afficherDate(f.date), f.lieu, f.valeur].filter(Boolean).join(', ') || 'sans précision';
/** « Vers 1842, dans l'acte A12 ». */
const citer = (a, f) => { const l = [...new Set(f.sources.filter((s) => s.acte).map((s) => s.acte))]; return l.length ? l.map((n) => `${lireActe(a, n)?.type?.replace(/_/g, ' ') ?? 'acte'} A${n}`).join(', ') : [...new Set(f.sources.map((s) => s.libelle))].join(', ') || 'sans acte'; };
function parRegle(a, l) {
  const [f, ...autres] = l, lire = (n) => lireActe(a, n), type = (n) => lire(n)?.type; if (!autres.length) return 'Règle automatique : seule valeur connue';
  const nommer = (t, g) => t === 'l’acte de l’événement' && rangActe(f, type, lire) < 2 && [2, 3].includes(rangActe(g, type, lire)) ? 'l’acte original de l’événement, l’autre est reconstitué' : t;
  return `Règle automatique : ${[...new Set(autres.map((g) => nommer(CRITERES.find(([, v]) => v(f, type, lire) !== v(g, type, lire))?.[0], g) ?? 'à égalité, premier enregistré'))].join(', ')}`;
}
const opposees = (l) => { const d = l.filter((f) => f.date).map((f) => lireDate(f.date)); return d.length > 1 && Math.max(...d.map((x) => x.min)) > Math.min(...d.map((x) => x.max)); };

const lieuBrut = (f) => f.brute ? f.lieuBrut : f.lieu, morceaux = (t) => t.split(/[,()]/).map(plat).filter(Boolean);
/** « Valfictif » et « Valfictif, Gironde » : le même lieu, écrit autrement. */
const memeLieu = (x, y) => { const [p, q] = [morceaux(x), morceaux(y)].sort((s, u) => s.length - u.length); return p.every((m) => q.includes(m)); };
/** Lieux d'un même événement, s'ils se contredisent ou si l'un d'eux a été choisi ; sinon null. */
function lieuxDe(a, l, choisi) {
  const m = new Map(); for (const f of l) { const v = lieuBrut(f); if (v) m.set(v, [...(m.get(v) ?? []), f]); }
  const noms = [...m.keys()]; if (!choisi && !noms.some((x) => noms.some((y) => !memeLieu(x, y)))) return null;
  if (choisi && !m.has(choisi.valeur)) m.set(choisi.valeur, []);
  return [...m].map(([v, f]) => ({ valeur: v, texte: v, source: f.length ? [...new Set(f.map((x) => citer(a, x)))].join(', ') : DIT, retenu: v === l[0]?.lieu }));
}

/** Valeurs que l’utilisateur peut retenir pour un nom : l'actuel, puis ceux des actes. */
function valeursNom(a, i, champ) {
  const m = new Map(), ajouter = (v, acte) => { if (!v) return; if (!m.has(v)) m.set(v, new Set()); if (acte) m.get(v).add(acte); };
  ajouter(tous(a, 'SELECT * FROM individus WHERE id=?', i.id)[0]?.[champ]); ajouter(i[champ]);
  for (const x of i.ecrits ?? []) ajouter(x[champ], x.acte_id);
  return [...m].map(([valeur, actes]) => ({ valeur, texte: valeur, source: [...actes].map((n) => `A${n}`).join(', '), retenu: valeur === i[champ] }));
}
/**
 * Pour la fiche locale : ce qui est retenu et par qui, les autres valeurs, le doute en cours et le fil, du plus récent au plus ancien.
 * @param {object} i personne lue par lireIndividus ; ecrits : ses mentions
 * @returns {Object<string, {valeurs?, par?, regle?, doute?:string, fil:{auteur, nature, texte, le, caduque?}[]}>} par sujet ; un lien ou un métier sans rien n'y est pas
 */
export function arbitragesDe(a, i, arb = lireArbitrages(a)) {
  const caduque = (x, champ) => x.auteur === 'Claude' && x.presence != null && champ in i.presence && x.presence !== i.presence[champ];
  const suivi = (s) => { const x = arb.get(s), champ = s.split('/')[1], enCours = x?.doute; return { ...(enCours && { doute: enCours.texte }), fil: (x?.fil ?? []).map((e) => ({ auteur: e.auteur, nature: e.nature, le: e.le, texte: e === enCours ? null : e.texte, ...(s === `${i.id}/${champ}` && caduque(e, champ) && { caduque: true }) })).reverse() }; };
  const r = {}, ici = (s) => s.startsWith(`${i.id}/`) || (/^(lien|union)\//.test(s) && s.includes(i.id)); for (const s of arb.keys()) if (ici(s)) r[s] = suivi(s);
  for (const n of NOMS) { const s = `${i.id}/${n}`, c = choixDe(arb, s); r[s] = { ...suivi(s), valeurs: valeursNom(a, i, n).map((v) => ({ ...v, source: v.source || (c?.nature === 'saisie' && v.valeur === c.valeur ? DIT : '') })), ...(c ? { par: c.auteur } : { regle: 'Valeur enregistrée' }) }; }
  for (const [t, nom] of Object.entries(VITAUX)) {
    const s = `${i.id}/${nom}`, l = i.faits.filter((f) => f.type === t); if (!l.length) continue;
    const choisi = choixDe(arb, `${s}/lieu`), lieux = lieuxDe(a, l, choisi), [f] = l;
    // Lieux divergents : la même date avec un autre lieu n'est pas une autre date.
    r[s] = { ...suivi(s), valeurs: l.filter((g) => g === f || !lieux || g.date !== f.date || g.valeur !== f.valeur).map((g) => ({ valeur: brute(g), texte: g === f && lieux ? dire({ ...g, lieu: null }) : dire(g), source: citer(a, g), retenu: g.retenu })), ...(f.par ? { par: f.par } : { regle: parRegle(a, l) }) };
    if (lieux) r[`${s}/lieu`] = { ...suivi(`${s}/lieu`), valeurs: lieux, ...(choisi ? { par: choisi.auteur } : { regle: 'Valeur enregistrée avec la date retenue' }) };
  }
  return r;
}

/** Ce que vise un geste : une donnée à valeur unique (nom, événement, lieu d'un événement), ou null pour un lien, un métier… qui s'ajoutent. */
function viser(i, sujet) {
  const s = String(sujet ?? ''), [tete, champ, reste, ...trop] = s.split('/'), connu = i.id === tete && !trop.length;
  if (connu && !reste && (NOMS.includes(champ) || TYPE[champ])) return { s, champ, genre: TYPE[champ] ? 'fait' : 'nom' };
  if (connu && reste === 'lieu' && TYPE[champ]) return { s, champ, genre: 'lieu' };
  if (i.sujets.has(s)) return { s, champ, genre: null };
  throw refus('invalide', 'Cette donnée n’est pas sur la fiche de cette personne.');
}
/**
 * Un geste, donc une entrée de plus dans le fil. justifier : une phrase, qui ne décide de rien ; choisir : une valeur en présence, avec « doute » (vrai ou faux) pour dire du même geste si le choix est sûr ; saisir : une autre, avec une phrase ; douter ; annuler (choix ou doute).
 * @param {object} i personne lue par lireIndividus, avec « ecrits » et « sujets »
 */
export function arbitrer(a, i, { sujet, geste: quoi, valeur, date, lieu, texte, nature, doute }, auteur) {
  const { s, champ, genre } = viser(i, sujet), t = String(texte ?? '').trim() || null, faits = genre && genre !== 'nom' ? i.faits.filter((f) => f.type === TYPE[champ]) : [], etat = lireArbitrages(a).get(s), presence = genre === 'fait' ? i.presence[champ] : null;
  const noter = (n, v, dit = t) => geste(a, () => { a.db.prepare('INSERT INTO justifications(sujet,individu_id,auteur,nature,valeur,presence,texte) VALUES(?,?,?,?,?,?,?)').run(s, i.id, auteur, n, v ?? null, presence, dit); });
  if (quoi === 'justifier') { if (!t) throw refus('invalide', 'Une justification est nécessaire.'); return noter('justification'); }
  if (quoi === 'annuler' && nature === 'choix') { if (!etat?.choix[auteur]) throw refus('invalide', 'Aucun choix à annuler.'); return noter('choix_annule'); }
  if (quoi === 'choisir' || (quoi === 'saisir' && auteur === 'Utilisateur')) if (!genre) throw refus('invalide', 'Plusieurs valeurs peuvent être vraies ici : une justification ou un doute, pas un choix.');
  if (quoi === 'choisir') {
    const connues = genre === 'fait' ? faits.map(brute) : (genre === 'lieu' ? lieuxDe(a, faits, etat?.choix.Utilisateur ?? etat?.choix.Claude) ?? [] : valeursNom(a, i, champ)).map((v) => v.valeur);
    if (!connues.includes(valeur)) throw refus('perimee', 'Cette valeur n’est plus dans les actes : relis la fiche.');
    if (auteur === 'Claude' && !t) throw refus('invalide', 'Une justification est nécessaire.');
    if (auteur === 'Claude' || doute === undefined) return noter('choix', valeur);
    if (!t) throw refus('invalide', doute ? 'Dis d’où vient ce doute.' : 'Dis pourquoi tu retiens cette valeur.');
    return geste(a, () => { noter('choix', valeur, doute ? null : t); if (doute) noter('doute'); else if (etat?.doute) noter('doute_leve', null, null); });
  }
  if (auteur !== 'Utilisateur') throw refus('invalide', 'Geste réservé à l’utilisateur.');
  if (quoi === 'douter') { if (!t) throw refus('invalide', 'Dis d’où vient ce doute.'); if (etat?.doute) throw refus('invalide', 'Un doute est déjà en cours.'); return noter('doute'); }
  if (quoi === 'annuler' && nature === 'doute') { if (!etat?.doute) throw refus('invalide', 'Aucun doute à lever.'); return noter('doute_leve'); }
  if (quoi !== 'saisir') throw refus('invalide', 'Geste inconnu');
  if (!t) throw refus('invalide', 'Dis d’où tu tiens cette valeur.');
  if (genre !== 'fait') { const v = String(valeur ?? '').trim(); if (!v) throw refus('invalide', 'Écris la valeur à retenir.'); return noter('saisie', v); }
  const d = String(date ?? '').trim().replace(/\|/g, ' '), l = String(lieu ?? '').trim().replace(/\|/g, ' '); if (!d && !l) throw refus('invalide', 'Écris une date ou un lieu.');
  try { lireDate(d || null); } catch { throw refus('invalide', `Date illisible : « ${d} ». Exemples : 3 mai 1842, mai 1842, vers 1842.`); }
  noter('saisie', valeurFait({ date: d || null, lieu: l || null }));
}

/** Dates qui se contredisent, sans choix de l’utilisateur ni justification de Claude encore valable. */
export function aJustifier(individus, arb) {
  return individus.flatMap((i) => Object.entries(VITAUX).flatMap(([t, r]) => {
    const l = i.faits.filter((f) => f.type === t); if (!opposees(l) || l[0].par || arb.get(`${i.id}/${r}`)?.fil.some((x) => x.auteur === 'Claude' && x.nature === 'justification' && x.presence === i.presence[r])) return [];
    return [{ i, rubrique: r, l }];
  }));
}
export const direValeur = (a, f) => `${dire(f)} (${citer(a, f)})`;

/** Une fois : l'ancienne table, une entrée par auteur, devient le fil. Auteur, date et texte tels quels ; rien n'est supprimé si les comptes diffèrent. */
export function reprendreJustifications(a, { confirmer = false } = {}) {
  if (!tous(a, "SELECT 1 FROM sqlite_master WHERE name='arbitrages'").length) return null;
  const compter = (t) => Object.fromEntries(tous(a, `SELECT 'phrases' n, count(texte) c FROM ${t} UNION ALL SELECT nature, count(*) FROM ${t} GROUP BY nature`).map((x) => [x.n, x.c])), avant = compter('arbitrages'); if (!confirmer) return { avant };
  return transaction(a, () => {
    if (tous(a, 'SELECT 1 FROM justifications LIMIT 1').length) throw new Error('Le fil contient déjà des entrées : reprise abandonnée.');
    a.db.exec("INSERT INTO justifications(sujet,individu_id,auteur,nature,valeur,presence,texte,le) SELECT sujet, individu_id, auteur, nature, CASE nature WHEN 'choix' THEN valeur END, CASE nature WHEN 'justification' THEN valeur END, texte, le FROM arbitrages ORDER BY le, rowid");
    const apres = compter('justifications'); if (JSON.stringify(avant) !== JSON.stringify(apres)) throw new Error(`Comptes différents, rien n’est changé : ${JSON.stringify({ avant, apres })}`);
    a.db.exec('DROP TABLE arbitrages'); return { avant, apres };
  });
}
