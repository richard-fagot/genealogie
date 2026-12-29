import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { agir, lister, oublis } from '../../audit/contrat.js';
import { enregistrerActe as poserBrut, lireActe } from '../../memoire/contrat.js';
import { donneesLues } from '../../lecture/contrat.js';
import * as V from '../../validation/contrat.js';
import * as R from '../contrat.js';

const poser = sansPorte(poserBrut), MOI = 'Utilisateur', sur = (n) => ({ confiance: 'prouve', sources: [n] });
const TEXTE = 'Dnia trzeciego maja 1850 urodziła się Zofia, córka Jana Kowala, tkacza, lat trzydzieści, i Marii Nowak.';
const TRAD = 'Le trois mai 1850 est née Zofia, fille de Jan Kowal, tisserand, trente ans, et de Maria Nowak.';
/** Un acte étranger, tel que Claude le laisse : personnes rattachées, rien de jugé. */
function monter({ valide = false, plus = {}, naissance = true } = {}) {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'cor-'))), x = poser(a, { type: 'naissance', date: '3 mai 1850', lieu: 'Wola', texte: TEXTE, langue: 'polonais', traduction: TRAD, traduit_par: 'Claude', lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Kowal', prenoms: 'Zofia', sexe: 'F' }, { role: 'pere', nom: 'Kowala', prenoms: 'Jana', metier: 'tkacza', age: '30 ans' }, { role: 'mere', nom: 'Nowak', prenoms: 'Marii' }], ...plus }), [e, p, m] = x.mentions;
  const zofia = V.declarer(a, { origine: 'f:1', nom: 'Kowal', prenoms: 'Zofia', sexe: 'F' }), jan = V.declarer(a, { origine: 'f:2', nom: 'Kowal', prenoms: 'Jan', sexe: 'M' }), autre = V.declarer(a, { origine: 'f:3', nom: 'Kowal', prenoms: 'Janusz', sexe: 'M' });
  V.completer(a, { id: zofia, mentions: [{ id: e, confiance: 'prouve' }], faits: naissance ? [{ type: 'NAISSANCE', date: '3 mai 1850', lieu: 'Wola', ...sur(x.id) }] : [], parents: [{ id: jan, role: 'pere', ...sur(x.id) }] }); V.completer(a, { id: jan, mentions: [{ id: p, confiance: 'prouve' }] });
  const c = { a, n: x.id, e, p, m, zofia, jan, autre, page: () => V.informations(a, x.id), donnee: (cle) => V.informations(a, x.id).groupes.flatMap((g) => g.donnees).find((d) => d.cle === cle), tout: () => R.verifier(a, x.id, V.informations(a, x.id).groupes.flatMap((g) => g.donnees).filter((d) => !d.etat).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' }))) };
  if (valide) c.tout(); return c;
}
const toutL7 = (c) => R.anomalies(c.a, { acte: c.n }).filter((y) => y.regle === 'L7').map((y) => [y.cle, y.avant, y.passage]);
/** Sans la traduction, à relire dès que l'original change : elle a son propre essai. */
const l7 = (c) => toutL7(c).filter(([cle]) => cle !== 'acte/traduction');

test('corriger la transcription : ce qui est validé le reste, seule la donnée dont le passage change est à revérifier, l’ancienne version est gardée', () => {
  const c = monter({ valide: true }); assert.equal(c.page().valide, true);
  assert.equal(R.corrigerTexte(c.a, c.n, { avant: { texte: TEXTE }, texte: TEXTE.replace('trzydzieści', 'trzydzieści dwa').replace('córka', 'Corka') }, MOI), 1, 'l’âge est lu dans la traduction : elle seule est à relire'); assert.deepEqual(l7(c), []); assert.equal(c.page().valide, true);
  const t = lireActe(c.a, c.n).texte; assert.equal(R.corrigerTexte(c.a, c.n, { texte: t.replace('tkacza', 'szewca') }, MOI), 2, 'le métier, et la traduction'); assert.deepEqual(l7(c), [[`mention/${c.p}/metier`, 'tkacza', 'szewca,']]); assert.equal(c.page().valide, true, 'la validation acquise reste');
  assert.ok(lister([c.a], { texte: 'tkacza' }).lignes.length, 'l’ancienne version est dans l’audit'); assert.equal(oublis(c.a), null);
  R.corriger(c.a, c.n, { cle: `mention/${c.p}/metier`, valeur: 'tkacza', texte: 'cordonnier' }, MOI); assert.deepEqual(l7(c), []); assert.equal(c.donnee(`mention/${c.p}/metier`).etat, 'valide'); assert.equal(c.page().valide, true);
  assert.throws(() => R.corrigerTexte(c.a, c.n, { avant: { texte: TEXTE }, texte: 'x' }, MOI), (e) => e.code === 'perimee'); for (const texte of [' ', lireActe(c.a, c.n).texte]) assert.throws(() => R.corrigerTexte(c.a, c.n, { texte }, MOI), (e) => e.code === 'invalide');
});
test('« toujours juste » éteint l’alerte sans toucher au jugement ; juger de nouveau aussi', () => {
  const c = monter({ valide: true }), cle = `mention/${c.p}/metier`, changer = (d, v) => R.corrigerTexte(c.a, c.n, { texte: lireActe(c.a, c.n).texte.replace(d, v) }, MOI);
  changer('tkacza', 'szewca'); R.confirmer(c.a, c.n, cle); assert.deepEqual(l7(c), []); assert.equal(c.donnee(cle).etat, 'valide'); assert.throws(() => R.confirmer(c.a, c.n, cle), /changé/);
  R.verifier(c.a, c.n, [{ cle: `mention/${c.m}/identite`, valeur: c.donnee(`mention/${c.m}/identite`).valeur, decision: 'valide' }]); changer('Marii', 'Magdaleny'); assert.equal(l7(c).length, 1); R.verifier(c.a, c.n, [{ cle: l7(c)[0][0], valeur: c.donnee(l7(c)[0][0]).valeur, decision: 'conteste' }]); assert.deepEqual(l7(c), []);
});
test('chaque donnée à revérifier a sa ligne sur la page, avec l’ancien et le nouveau passage : aucune ne reste sans pouvoir être close', () => {
  const c = monter({ valide: true }); R.ajouter(c.a, c.n, { mention: c.p, nature: 'NAISSANCE', date: 'vers 1820', passage: 'lat trzydzieści' }, MOI);
  R.corrigerTexte(c.a, c.n, { texte: TEXTE.replace('trzydzieści', 'czterdzieści').replace('Marii', 'Magdaleny') }, MOI);
  assert.deepEqual(l7(c), [[`fait/${c.jan}/NAISSANCE`, 'lat trzydzieści', 'lat czterdzieści,'], [`mention/${c.m}/identite`, 'Marii Nowak', 'Magdaleny Nowak']]); for (const [cle] of l7(c)) assert.ok(c.donnee(cle), cle);
  R.ajouter(c.a, c.n, { mention: c.m, nature: 'DECES', statut: 'incertaine', date: '1890', passage: 'Nowak' }, MOI); R.corrigerTexte(c.a, c.n, { texte: lireActe(c.a, c.n).texte.replace('Nowak', 'Nowacka') }, MOI); const cles = new Set([...c.page().groupes.flatMap((g) => g.donnees), ...R.lecturesDe(c.a, c.n)].map((d) => d.cle)); assert.deepEqual(R.aReverifier(c.a, c.n).filter((r) => !cles.has(r.cle)), []);
});
test('la traduction se corrige et se juge à part ; corrigée par Claude, elle est à juger', () => {
  const c = monter({ valide: true }), texte = c.donnee('acte/texte').valeur; R.corrigerTexte(c.a, c.n, { traduction: TRAD.replace('tisserand', 'cordonnier') }, MOI);
  assert.deepEqual([c.donnee('acte/texte').valeur, c.donnee('acte/texte').etat, c.donnee('acte/traduction').etat], [texte, 'valide', 'valide']); assert.equal(lireActe(c.a, c.n).traduit_par, 'Claude, corrigée par l’utilisateur'); assert.equal(R.anomalies(c.a, { acte: c.n }).some((y) => y.regle === 'L7'), false);
  R.corrigerTexte(c.a, c.n, { traduction: TRAD }); assert.deepEqual([c.donnee('acte/texte').etat, c.donnee('acte/traduction').etat, c.page().valide], ['valide', null, false]);
});
test('corriger une date : l’acte et la fiche suivent, l’ancienne n’a plus de source ; le métier se corrige partout', () => {
  const c = monter({ valide: true }), cle = `fait/${c.zofia}/NAISSANCE`; R.corriger(c.a, c.n, { cle, valeur: c.donnee(cle).valeur, date: '4 mai 1850', lieu: 'Wola' }, MOI);
  assert.deepEqual([c.donnee(cle).texte, c.donnee(cle).etat], ['4 mai 1850, Wola', 'valide']); const f = () => V.dossier(c.a, c.zofia).faits.filter((y) => y.type === 'NAISSANCE').map((y) => y.date); assert.deepEqual(f(), ['4 mai 1850']);
  assert.throws(() => R.corriger(c.a, c.n, { cle, valeur: 'vieille', date: '5 mai 1850' }, MOI), (e) => e.code === 'perimee'); assert.throws(() => R.corriger(c.a, c.n, { cle, valeur: c.donnee(cle).valeur, date: 'le jour de la foire' }, MOI), (e) => e.code === 'invalide'); assert.deepEqual(f(), ['4 mai 1850'], 'refusé : rien ne bouge');
  V.completer(c.a, { id: c.jan, faits: [{ type: 'METIER', valeur: 'tkacza', date: '1850', ...sur(c.n) }] }); const m = `fait/${c.jan}/METIER`; R.corriger(c.a, c.n, { cle: m, valeur: c.donnee(m).valeur, texte: 'tisserand', date: '1850' }, MOI);
  assert.equal(lireActe(c.a, c.n).mentions[1].metier, 'tisserand'); assert.equal(c.page().groupes.flatMap((g) => g.donnees).filter((d) => /metier$/i.test(d.cle)).length, 1, 'dit une seule fois');
  R.corriger(c.a, c.n, { cle: 'acte/lieu', valeur: 'Wola', texte: 'Wola Mała' }, MOI); assert.equal(c.donnee('acte/lieu').etat, 'valide'); assert.throws(() => R.corriger(c.a, c.n, { cle: `lien/${c.zofia}/${c.jan}`, valeur: 'pere|biologique' }, MOI), /personne/);
  assert.equal(c.page().valide, true);
});
test('ajouter depuis un passage : une naissance oubliée arrive sur la fiche ; une date différente attend l’arbitrage ; une personne oubliée entre dans l’acte', () => {
  const c = monter({ valide: true }), jan = () => V.dossier(c.a, c.jan).faits.map((f) => [f.type, f.date ?? f.valeur]);
  R.ajouter(c.a, c.n, { mention: c.p, nature: 'NAISSANCE', date: 'vers 1820', passage: 'lat trzydzieści' }, MOI); assert.deepEqual(jan(), [['NAISSANCE', 'vers 1820']]); assert.equal(c.donnee(`fait/${c.jan}/NAISSANCE`).etat, 'valide'); assert.equal(c.page().valide, true);
  R.ajouter(c.a, c.n, { mention: c.e, nature: 'NAISSANCE', date: '2 mai 1850', passage: 'trzeciego maja' }, MOI); assert.deepEqual(V.dossier(c.a, c.zofia).faits.map((f) => f.date), ['3 mai 1850'], 'la fiche garde sa date');
  const m = R.ajouter(c.a, c.n, { role: 'temoin', nom: 'Lis', prenoms: 'Piotr' }, MOI); assert.equal(lireActe(c.a, c.n).mentions.length, 4); assert.equal(c.donnee(`mention/${m}/identite`).etat, 'valide'); assert.equal(c.page().valide, true);
  R.ajouter(c.a, c.n, { mention: m, nature: 'LIEU', valeur: 'Wola' }, MOI); assert.equal(lireActe(c.a, c.n).mentions[3].lieu, 'Wola'); assert.throws(() => R.ajouter(c.a, c.n, { role: 'temoin' }, MOI), /nom/); assert.throws(() => R.ajouter(c.a, c.n, { mention: m, nature: 'DECES', statut: 'illisible' }, MOI), /pourquoi/);
  R.ajouter(c.a, c.n, { mention: m, nature: 'PERE', vers: c.m }, MOI); const lien = R.lecturesDe(c.a, c.n).find((y) => y.mention === m); assert.equal(lien.vers, 'Marii Nowak'); R.retirer(c.a, c.n, lien.cle); assert.throws(() => R.retirer(c.a, c.n, lien.cle), (e) => e.code === 'perimee');
  R.ajouter(c.a, c.n, { mention: m, nature: 'DECES', statut: 'absente', motif: 'Rien sur lui' }, MOI); const [d] = R.lecturesDe(c.a, c.n).filter((y) => y.mention === m); assert.deepEqual([d.libelle, d.dit, d.motif], ['décès', 'l’acte n’en dit rien', 'Rien sur lui']); R.retirer(c.a, c.n, d.cle); assert.equal(R.lecturesDe(c.a, c.n).some((y) => y.mention === m), false);
});
test('choisir une autre personne : l’ancienne perd l’acte sans être mise en doute, la nouvelle le reçoit ; Claude ne peut pas', () => {
  const c = monter({ valide: true }); assert.throws(() => R.affecter(c.a, c.n, c.p, c.autre, 'Claude'), /seul/); R.affecter(c.a, c.n, c.p, c.autre);
  const g = c.page().groupes.find((y) => y.mention === c.p); assert.equal(g.individu, c.autre); assert.equal(c.donnee(`mention/${c.p}/personne`).etat, 'valide'); assert.equal(V.dossier(c.a, c.jan).mentions.length, 0); assert.equal(V.dossier(c.a, c.jan).individu.signale, null); assert.equal(c.page().groupes.some((y) => y.individu === c.jan), false);
  R.affecter(c.a, c.n, c.p, null); assert.equal(c.page().groupes.find((y) => y.mention === c.p).individu, null); assert.throws(() => R.affecter(c.a, c.n, c.p, null), /déjà/);
  R.affecter(c.a, c.n, c.p, c.jan); assert.equal(c.page().groupes.find((y) => y.mention === c.p).individu, c.jan); assert.equal(c.page().rejete, false, 'revenir en arrière marche');
  R.affecter(c.a, c.n, c.e, null); assert.deepEqual(donneesLues(c.a, lireActe(c.a, c.n)).filter((d) => d.id && d.mention === c.e).map((d) => [d.nature, d.date]), [['NAISSANCE', '3 mai 1850']], 'le passage vient de la traduction');
});
test('une mauvaise personne : ce que l’acte disait de l’événement reste dans l’acte, à reprendre sur la bonne fiche', () => {
  const c = monter({ plus: { texte: 'Le trois mai mil huit cent cinquante est née Zofia Kowal.', langue: undefined, traduction: undefined, traduit_par: undefined } }); R.affecter(c.a, c.n, c.e, c.autre);
  assert.deepEqual(R.anomalies(c.a, { acte: c.n }).filter((y) => y.mention === c.e && y.nature === 'NAISSANCE').map((y) => [y.regle, y.nature, y.date, y.individu]), [['L4', 'NAISSANCE', '3 mai 1850', c.autre]]); assert.equal(R.lecturesDe(c.a, c.n)[0].quoi, 'Zofia Kowal, naissance');
});
test('un acte étranger, corrigé et validé de bout en bout : Claude n’est jamais appelé, tout est signé de l’utilisateur', () => {
  const c = monter({ plus: { traduction: null, traduit_par: null, lecture: 'partielle', doutes: 'Âge du père illisible' } }), moi = (f) => agir({ auteur: MOI, contexte: 'site' }, f); assert.ok(c.page().portee.doutes.length);
  moi(() => { R.corrigerTexte(c.a, c.n, { texte: `${TEXTE} Podpisano.`, lecture: 'complete', doutes: '' }, MOI); R.corrigerTexte(c.a, c.n, { traduction: TRAD }, MOI); R.corriger(c.a, c.n, { cle: `mention/${c.p}/identite`, valeur: 'pere|Kowala|Jana', role: 'pere', nom: 'Kowal', prenoms: 'Jan' }, MOI); c.tout(); });
  const i = c.page(); assert.equal(i.valide, true); assert.deepEqual(i.portee.doutes, []); assert.equal(i.acte.doutes, null); assert.equal(i.acte.traduit_par, MOI); assert.ok(lister([c.a], { acte: c.n }).lignes.filter((l) => l.contexte === 'site').every((l) => l.auteur === MOI)); assert.equal(oublis(c.a), null);
});
test('acte étranger : dates et âges se trouvent dans la traduction, et la corriger les met à revérifier', () => {
  const c = monter({ valide: true }), lire = (cle) => c.donnee(cle).motsTraduits; assert.equal(lire(`mention/${c.p}/age`), 'trente ans'); assert.equal(lire('acte/date'), 'trois mai 1850'); assert.equal(lire(`fait/${c.zofia}/NAISSANCE`), 'trois mai 1850'); assert.equal(lire(`mention/${c.p}/identite`), undefined, 'trouvé dans l’original : la traduction ne sert pas');
  R.corrigerTexte(c.a, c.n, { texte: TEXTE.replace('trzydzieści', 'czterdzieści') }, MOI); assert.deepEqual(toutL7(c), [['acte/traduction', 'trzydzieści,', 'czterdzieści,']], 'l’original change : la traduction est à relire');
  R.corrigerTexte(c.a, c.n, { traduction: TRAD.replace('trente', 'quarante') }, MOI); assert.deepEqual(toutL7(c), [[`mention/${c.p}/age`, 'trente ans', 'quarante ans']]); assert.equal(c.page().valide, true);
  R.corriger(c.a, c.n, { cle: `mention/${c.p}/age`, valeur: '30 ans', texte: '40 ans' }, MOI); assert.deepEqual(l7(c), []); assert.equal(lire(`mention/${c.p}/age`), 'quarante ans');
});
test('le lieu trouvé dans l’original ne cache pas la date, lue dans la traduction ; « née hier » se lit d’après la date de l’acte', () => {
  const c = monter({ plus: { texte: `We wsi Wola. ${TEXTE}` } }), d = c.donnee(`fait/${c.zofia}/NAISSANCE`); assert.deepEqual([d.mots, d.motsTraduits], [null, 'trois mai 1850']);
  const h = monter({ plus: { date: '4 mai 1850', traduction: 'Le quatre mai 1850 j’ai baptisé Zofia, née hier matin, de Jan Kowal.' } }); assert.equal(h.donnee(`fait/${h.zofia}/NAISSANCE`).motsTraduits, 'hier');
  const non = monter({ plus: { date: '9 mai 1850', traduction: 'Le neuf mai 1850 j’ai baptisé Zofia, née hier matin.' } }); assert.notEqual(non.donnee(`fait/${non.zofia}/NAISSANCE`).motsTraduits, 'hier', 'hier était le 8 mai');
});
test('acte étranger : une date oubliée est proposée d’après la traduction, et reprise avec son passage', () => {
  const c = monter({ naissance: false }), [y] = R.anomalies(c.a, { acte: c.n }).filter((z) => z.regle === 'L1' && z.nature === 'NAISSANCE');
  assert.deepEqual(y.dates, [{ date: '3 mai 1850', passage: 'trois mai 1850' }]); R.reprendre(c.a, { ...y, date: '3 mai 1850' }, MOI); assert.equal(c.donnee(`fait/${c.zofia}/NAISSANCE`).texte, '3 mai 1850, Wola'); assert.equal(R.anomalies(c.a, { acte: c.n }).some((z) => z.regle === 'L2'), false);
});
