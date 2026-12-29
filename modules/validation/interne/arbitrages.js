// Quelle valeur retenir quand plusieurs actes ne disent pas la même chose (décision 029) : l’utilisateur, puis Claude, puis une règle fixe.
import './schema.js';
import { afficherDate, lireDate } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { geste } from '../../audit/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { cleLien, cleUnion, valeurFait, verifDe } from './verifications.js';

/** Une seule valeur est vraie : naissance, baptême, décès, inhumation. Un métier ou un domicile, lui, s'ajoute. */
export const VITAUX = { NAISSANCE: 'naissance', BAPTEME: 'bapteme', DECES: 'deces', INHUMATION: 'inhumation' };
const NOMS = ['nom', 'prenoms'], TYPE = Object.fromEntries(Object.entries(VITAUX).map(([t, r]) => [r, t]));
/** L'acte de l'événement même, puis celui qui le dit de près. */
const PROPRE = { NAISSANCE: [/naissance/i, /bapt/i], BAPTEME: [/bapt/i, /naissance/i], DECES: [/d[ée]c[èe]s/i, /s[ée]pult|inhum/i], INHUMATION: [/s[ée]pult|inhum/i, /tombe/i] };
const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);
const refus = (code, texte) => Object.assign(new Error(texte), { code });

/** Le sujet d'un choix ou d'un doute : stable quand le dossier est réécrit. Un lien n'en a qu'un, le même sur les deux fiches. */
export function sujetDe(qui, f) {
  if (f.enfant) return cleLien(f); if ('a' in f) return cleUnion(f);
  const reste = { METIER: () => plat(f.valeur), RESIDENCE: () => plat(`${f.lieu ?? ''} ${f.valeur ?? ''}`) }[f.type];
  return VITAUX[f.type] ? `${qui}/${VITAUX[f.type]}` : `${qui}/${f.type}/${reste ? reste() : plat(valeurFait(f))}`;
}
/** @returns {Map<string, object>} « sujet|auteur|nature » → ligne */
export const lireArbitrages = (a) => new Map(tous(a, 'SELECT * FROM arbitrages').map((x) => [`${x.sujet}|${x.auteur}|${x.nature}`, x]));
/** Le nom que l’utilisateur, sinon Claude, a retenu. Il s'applique à la lecture : la base garde celui d'avant. */
export const nomChoisi = (arb, id, champ) => (arb.get(`${id}/${champ}|Utilisateur|choix`) ?? arb.get(`${id}/${champ}|Claude|choix`))?.valeur;
export const appliquerNoms = (arb, i) => { if (arb.size) for (const c of NOMS) { const v = nomChoisi(arb, i.id, c); if (v != null) i[c] = v; } return i; };

const largeur = (f) => { const d = f.date && lireDate(f.date); if (!d) return Infinity; const l = d.max - d.min; return Number.isFinite(l) ? l : 1e9; };
/** Du plus fort au plus faible. Chaque critère sait se dire. */
const CRITERES = [
  ['vérifié par toi', (f) => ({ valide: 0, conteste: 2 })[verifDe(f.sources)] ?? 1],
  ['un acte, pas un simple témoignage', (f) => f.sources.some((s) => s.acte) ? 0 : 1],
  ['l’acte de l’événement', (f, type) => Math.min(3, ...f.sources.filter((s) => s.acte).map((s) => { const i = PROPRE[f.type].findIndex((r) => r.test(type(s.acte) ?? '')); return i < 0 ? 2 : i; }))],
  ['plus précis', (f) => largeur(f)],
  ['plus complet', (f) => f.lieu ? 0 : 1],
];
const comparer = (type) => (x, y) => { for (const [, g] of CRITERES) { const d = g(x, type) - g(y, type); if (d) return d; } return 0; };

/**
 * Place en premier la valeur retenue de chaque fait unique, et marque « retenu ». Une valeur saisie par l’utilisateur, ou disparue des actes depuis son choix, devient un fait sans acte.
 * @param {Map} arb rendu par lireArbitrages
 */
export function retenir(a, arb, i) {
  const type = (n) => lireActe(a, n)?.type;
  for (const [t, r] of Object.entries(VITAUX)) {
    const places = i.faits.flatMap((f, n) => f.type === t ? [n] : []), choix = ['Utilisateur', 'Claude'].map((q) => arb.get(`${i.id}/${r}|${q}|choix`)).filter(Boolean); if (!places.length && !choix.length) continue;
    const l = places.map((n) => i.faits[n]); if (l.length > 1) l.sort(comparer(type));
    for (const c of choix) {
      let f = l.find((x) => valeurFait(x) === c.valeur);
      if (!f && c.auteur === 'Utilisateur') { const [date, lieu, valeur] = c.valeur.split('|').map((v) => v || null); f = { type: t, date, lieu, valeur, confiance: 'declare', statut: 'valide', note: null, sources: [{ libelle: 'Dit par l’utilisateur' }] }; l.push(f); }
      if (!f) continue;
      l.splice(l.indexOf(f), 1); l.unshift(f); f.par = c.auteur; break;
    }
    l.forEach((f, n) => { f.retenu = !n; });
    const reste = l.slice(places.length); places.forEach((n, k) => { i.faits[n] = l[k]; }); i.faits.push(...reste);
  }
}
export const enDoute = (arb, sujet) => arb.has(`${sujet}|Utilisateur|doute`);

const dire = (f) => [afficherDate(f.date), f.lieu, f.valeur].filter(Boolean).join(', ') || 'sans précision';
/** « Vers 1842, dans l'acte A335 ». */
const citer = (a, f) => { const l = [...new Set(f.sources.filter((s) => s.acte).map((s) => s.acte))]; return l.length ? l.map((n) => `${lireActe(a, n)?.type?.replace(/_/g, ' ') ?? 'acte'} A${n}`).join(', ') : [...new Set(f.sources.map((s) => s.libelle))].join(', ') || 'sans acte'; };
function parRegle(a, l) {
  const [f, ...autres] = l, type = (n) => lireActe(a, n)?.type;
  if (!autres.length) return `Seule valeur connue : ${citer(a, f)}.`;
  return `${autres.map((g) => { const c = CRITERES.find(([, v]) => v(f, type) !== v(g, type))?.[0] ?? 'à égalité, premier enregistré'; return `Retenu plutôt que « ${dire(g)} » (${citer(a, g)}) : ${c}`; }).join('. ')}.`;
}
/** Empreinte des valeurs en présence : une justification écrite pour d'autres valeurs ne vaut plus. */
const enPresence = (l) => l.map(valeurFait).sort().join('\n');
const opposees = (l) => { const d = l.filter((f) => f.date).map((f) => lireDate(f.date)); return d.length > 1 && Math.max(...d.map((x) => x.min)) > Math.min(...d.map((x) => x.max)); };

/** Valeurs que l’utilisateur peut retenir pour un nom : l'actuel, puis ceux des actes. */
function valeursNom(a, i, champ) {
  const m = new Map(), ajouter = (v, acte) => { if (!v) return; if (!m.has(v)) m.set(v, new Set()); if (acte) m.get(v).add(acte); };
  ajouter(tous(a, 'SELECT * FROM individus WHERE id=?', i.id)[0]?.[champ]); ajouter(i[champ]);
  for (const x of i.ecrits ?? []) ajouter(x[champ], x.acte_id);
  return [...m].map(([valeur, actes]) => ({ valeur, texte: valeur, source: [...actes].map((n) => `A${n}`).join(', '), retenu: valeur === i[champ] }));
}
/**
 * Pour la fiche locale : ce qui est retenu, pourquoi, les autres valeurs, et les doutes de l’utilisateur.
 * @param {object} i personne lue par lireIndividus ; ecrits : ses mentions
 * @returns {Object<string, {valeurs?, par?, texte?, regle?, doute?}>} par sujet
 */
export function arbitragesDe(a, i, arb = lireArbitrages(a)) {
  const r = {}, suite = (s) => { const c = ['Utilisateur', 'Claude'].map((q) => arb.get(`${s}|${q}|choix`)).find(Boolean), j = arb.get(`${s}|Claude|justification`), d = arb.get(`${s}|Utilisateur|doute`); return { c, j, base: { ...(c && { par: c.auteur, texte: c.texte }), ...(d && { doute: d.texte }) } }; };
  for (const n of NOMS) { const s = `${i.id}/${n}`, { base, j } = suite(s); const l = valeursNom(a, i, n), tenu = l.find((v) => v.retenu); r[s] = { ...base, valeurs: l, regle: base.par === 'Utilisateur' || !tenu ? null : tenu.source ? `Écrit ainsi dans ${tenu.source}.` : 'Aucun acte ne l’écrit exactement ainsi.', ...(j && !base.par && { par: 'Claude', texte: j.texte }) }; }
  for (const [t, nom] of Object.entries(VITAUX)) {
    const s = `${i.id}/${nom}`, l = i.faits.filter((f) => f.type === t), { c, j, base } = suite(s); if (!l.length) { r[s] = { ...base, valeurs: [] }; continue; }
    const tenu = c && l[0].par === c.auteur, vaut = j && j.valeur === enPresence(l);
    r[s] = { ...(base.doute && { doute: base.doute }), valeurs: l.map((f) => ({ valeur: valeurFait(f), texte: dire(f), source: citer(a, f), retenu: f.retenu })), ...(tenu ? { par: c.auteur, texte: c.texte } : vaut ? { par: 'Claude', texte: j.texte } : {}), regle: tenu && c.auteur === 'Utilisateur' ? null : parRegle(a, l) };
  }
  for (const x of arb.values()) if (x.nature === 'doute' && x.individu_id === i.id && !r[x.sujet]) r[x.sujet] = { doute: x.texte };
  for (const x of arb.values()) if (x.nature === 'doute' && /^(lien|union)\//.test(x.sujet) && x.sujet.includes(i.id)) r[x.sujet] = { doute: x.texte };
  return r;
}

/** Le sujet doit appartenir à cette personne : sa fiche, ou un lien qui la nomme. */
function controler(i, sujet) {
  const s = String(sujet ?? ''), [tete, reste] = s.split('/');
  if (tete === i.id && reste) return s; if (/^(lien|union)$/.test(tete) && s.includes(i.id)) return s;
  throw refus('invalide', 'Cette donnée n’est pas sur la fiche de cette personne.');
}
/**
 * Un geste sur la valeur finale. choisir : une valeur en présence ; saisir : une autre, avec une phrase ; douter ; annuler (choix ou doute).
 * @param {object} i personne lue par lireIndividus, avec « ecrits »
 */
export function arbitrer(a, i, { sujet, geste: quoi, valeur, date, lieu, texte, nature }, auteur) {
  const s = controler(i, sujet), champ = s.split('/')[1], t = String(texte ?? '').trim() || null, unique = s.startsWith(i.id) && (NOMS.includes(champ) || (TYPE[champ] && s === `${i.id}/${champ}`));
  const poser = (n, v) => a.db.prepare('INSERT INTO arbitrages(sujet,individu_id,auteur,nature,valeur,texte) VALUES(?,?,?,?,?,?) ON CONFLICT DO UPDATE SET individu_id=excluded.individu_id,valeur=excluded.valeur,texte=excluded.texte,le=CURRENT_TIMESTAMP').run(s, i.id, auteur, n, v ?? null, t);
  geste(a, () => {
    if (quoi === 'annuler') { if (!['choix', 'doute', 'justification'].includes(nature)) throw refus('invalide', 'Que faut-il annuler ?'); a.db.prepare('DELETE FROM arbitrages WHERE sujet=? AND auteur=? AND nature=?').run(s, auteur, nature); return; }
    if (quoi === 'douter') { if (!t) throw refus('invalide', 'Dis ce qui te fait douter.'); poser('doute'); return; }
    if (quoi === 'justifier') { if (!t) throw refus('invalide', 'Une justification est nécessaire'); if (!unique) throw refus('invalide', 'Seuls le nom, les prénoms, la naissance, le baptême, le décès et l’inhumation se justifient ici.'); poser('justification', TYPE[champ] ? enPresence(i.faits.filter((f) => f.type === TYPE[champ])) : i[champ]); return; }
    if (!unique) throw refus('invalide', 'Plusieurs valeurs peuvent être vraies ici : tu peux seulement mettre un doute.');
    if (quoi === 'choisir') {
      const connues = TYPE[champ] ? i.faits.filter((f) => f.type === TYPE[champ]).map(valeurFait) : valeursNom(a, i, champ).map((v) => v.valeur);
      if (!connues.includes(valeur)) throw refus('perimee', 'Cette valeur n’est plus dans les actes : relis la fiche.');
      if (auteur === 'Claude' && !t) throw refus('invalide', 'Une justification est nécessaire'); poser('choix', valeur); return;
    }
    if (quoi !== 'saisir' || auteur !== 'Utilisateur') throw refus('invalide', 'Geste inconnu');
    if (!t) throw refus('invalide', 'Dis d’où tu tiens cette valeur.');
    if (!TYPE[champ]) { const v = String(valeur ?? '').trim(); if (!v) throw refus('invalide', 'Écris la valeur à retenir.'); poser('choix', v); return; }
    const d = String(date ?? '').trim().replace(/\|/g, ' '), l = String(lieu ?? '').trim().replace(/\|/g, ' '); if (!d && !l) throw refus('invalide', 'Écris une date ou un lieu.');
    try { lireDate(d || null); } catch { throw refus('invalide', `Date illisible : « ${d} ». Exemples : 3 mai 1842, mai 1842, vers 1842.`); }
    poser('choix', valeurFait({ date: d || null, lieu: l || null }));
  });
}

/** Dates qui se contredisent, sans choix de l’utilisateur ni justification de Claude encore valable. */
export function aJustifier(individus, arb) {
  return individus.flatMap((i) => Object.entries(VITAUX).flatMap(([t, r]) => {
    const s = `${i.id}/${r}`, l = i.faits.filter((f) => f.type === t); if (!opposees(l) || l[0].par === 'Utilisateur' || l[0].par === 'Claude' || arb.get(`${s}|Claude|justification`)?.valeur === enPresence(l)) return [];
    return [{ i, rubrique: r, l }];
  }));
}
export const direValeur = (a, f) => `${dire(f)} (${citer(a, f)})`;
