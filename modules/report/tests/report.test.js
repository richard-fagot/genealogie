import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { jouer } from '../../../commun/regles.js';
import { eprouver, toutesEprouvees } from '../../../commun/tests/eprouver.js';
import { agir, lister, oublis } from '../../audit/contrat.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../../validation/contrat.js';
import { REGLES } from '../interne/regles.js';
import { contexte } from '../interne/contexte.js';
import * as R from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'rep-')));
const TEXTE = 'Le trois mai mil neuf cent cinquante est née, avenue Hoche, à Valfictif, Zoé, de Jean Roux, maçon, et de Marie Tavel. Dressé le quatre mai mil neuf cent cinquante.';
const sur = (n) => ({ confiance: 'prouve', sources: [n] }), dit = { confiance: 'declare', sources: ['Déclaration'] };
/** L'acte est enregistré à la date où il a été dressé, et validé en entier : personne n'a relevé la naissance. */
function oubli({ declaree = '3 mai 1950', lieu = 'Valfictif', valide = true, texte = TEXTE } = {}) {
  const a = neuf(), x = enregistrerActe(a, { type: 'naissance', date: '4 mai 1950', lieu: 'Valfictif', texte, lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Zoé' }, { role: 'pere', nom: 'Roux', prenoms: 'Jean', metier: 'maçon' }, { role: 'mere', nom: 'Tavel', prenoms: 'Marie' }] }), [e, p, m] = x.mentions;
  const zoe = V.declarer(a, { origine: 'f:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F', faits: declaree ? [{ type: 'NAISSANCE', date: declaree, lieu, ...dit }] : [] }), jean = V.declarer(a, { origine: 'f:2', nom: 'Roux', prenoms: 'Jean', sexe: 'M' }), marie = V.declarer(a, { origine: 'f:3', nom: 'Tavel', prenoms: 'Marie', sexe: 'F' });
  V.completer(a, { id: zoe, mentions: [{ id: e, confiance: 'prouve' }], parents: [{ id: jean, role: 'pere', ...sur(x.id) }, { id: marie, role: 'mere', ...sur(x.id) }] });
  V.completer(a, { id: jean, mentions: [{ id: p, confiance: 'prouve' }], faits: [{ type: 'METIER', valeur: 'maçon', date: '1950', ...sur(x.id) }] }); V.completer(a, { id: marie, mentions: [{ id: m, confiance: 'prouve' }] });
  if (valide) V.verifier(a, x.id, donnees(a, x.id).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' })));
  return { a, n: x.id, e, p, m, zoe, jean, marie };
}
const donnees = (a, n) => V.informations(a, n).groupes.flatMap((g) => g.donnees), etat = (a, id, type = 'NAISSANCE') => V.lireIndividus(a).individus.find((i) => i.id === id).faits.filter((f) => f.type === type).map((f) => V.etatDonnee(f.sources));
const moi = (faire) => agir({ auteur: 'Utilisateur', contexte: 'site' }, faire), dire = (l) => l.map((x) => `${x.regle} ${x.nature}`);

test('une naissance écrite dans un acte validé, jamais relevée : signalée, puis prouvée en un geste (cas du 29/12/2026)', () => {
  const { a, n, e, zoe } = oubli(); assert.ok(V.etatsActes(a).get(n).valide); assert.deepEqual(etat(a, zoe), ['a_prouver']);
  const l = R.anomalies(a); assert.deepEqual(dire(l), ['L5 NAISSANCE']); assert.equal(l[0].passage, 'trois mai mil neuf cent cinquante'); assert.equal(l[0].lieuAbsent, undefined);
  moi(() => R.reprendre(a, { individu: zoe, acte: n, mention: e, nature: 'NAISSANCE', date: '3 mai 1950' }, 'Utilisateur'));
  assert.deepEqual(etat(a, zoe), ['prouve'], 'une seule naissance, prouvée'); assert.ok(V.etatsActes(a).get(n).valide, 'l’acte reste validé'); assert.deepEqual(R.anomalies(a), []);
  assert.equal(lister([a], { acte: n }).lignes[0].auteur, 'Utilisateur'); assert.equal(oublis(a), null);
  assert.throws(() => R.reprendre(a, { individu: zoe, acte: n, mention: e, nature: 'NAISSANCE', date: '3 mai 1950' }), { code: 'perimee' });
});
test('repris par Claude, ou dans un acte pas encore validé : à juger, jamais prouvé', () => {
  const x = oubli(), geste = (y, qui) => R.reprendre(y.a, { individu: y.zoe, acte: y.n, mention: y.e, nature: 'NAISSANCE', date: '3 mai 1950' }, qui);
  geste(x, 'Claude'); assert.deepEqual(etat(x.a, x.zoe), ['candidat']); const e = V.etatsActes(x.a).get(x.n); assert.deepEqual([e.valide, e.aCompleter], [false, true]);
  const y = oubli({ valide: false }); moi(() => geste(y, 'Utilisateur')); assert.deepEqual(etat(y.a, y.zoe), ['candidat']);
});
test('aucune date sur la fiche : les dates lues dans l’acte sont proposées ; celle de l’acte n’est pas prise pour celle de l’événement', () => {
  const { a, n, e, zoe } = oubli({ declaree: null }), [x] = R.anomalies(a), vise = { individu: zoe, acte: n, mention: e, nature: 'NAISSANCE' }; assert.deepEqual([x.regle, x.dates.map((d) => d.date)], ['L1', ['3 mai 1950', '4 mai 1950']]);
  assert.throws(() => R.reprendre(a, { ...vise, date: '5 mai 1950' }), /dates lues/); assert.throws(() => R.reprendre(a, vise), /dates lues/);
  moi(() => R.reprendre(a, { ...vise, date: '3 mai 1950' }, 'Utilisateur')); assert.deepEqual(V.dossier(a, zoe).faits.map((f) => [f.date, f.lieu]), [['3 mai 1950', 'Valfictif']]); assert.deepEqual(etat(a, zoe), ['prouve']); assert.deepEqual(R.anomalies(a), []);
});
test('écarter demande un motif, éteint l’alerte, et s’annule', () => {
  const { a, n, e, zoe } = oubli(), vise = { individu: zoe, acte: n, mention: e, nature: 'NAISSANCE', date: '3 mai 1950' }; assert.throws(() => R.ecarter(a, { ...vise, motif: ' ' }), /pourquoi/); assert.throws(() => R.ecarter(a, vise), /pourquoi/);
  moi(() => R.ecarter(a, { ...vise, motif: 'Erreur du maire' })); const r = R.aResoudre(a, zoe); assert.deepEqual([r.alertes, r.ecartees.map((x) => x.motif)], [[], ['Erreur du maire']], 'une seule réponse suffit'); assert.deepEqual(etat(a, zoe), ['a_prouver'], 'écarter ne prouve rien');
  R.retablir(a, { individu: zoe, ecart: r.ecartees[0].ecart }); assert.deepEqual(dire(R.anomalies(a)), ['L5 NAISSANCE']); assert.throws(() => R.retablir(a, { individu: zoe, ecart: 99 }), /n’existe plus/); assert.equal(oublis(a), null);
});
test('« l’acte ne le dit pas » : une réponse motivée, qui s’annule aussi', () => {
  const { a, n, e, zoe, jean } = oubli({ declaree: null }); moi(() => R.ecarter(a, { individu: zoe, acte: n, mention: e, nature: 'NAISSANCE', motif: 'Date raturée' }));
  const r = R.aResoudre(a, zoe); assert.deepEqual([r.alertes, r.absentes.map((x) => x.motif)], [[], ['Date raturée']]); assert.throws(() => R.retablir(a, { individu: jean, reponse: r.absentes[0].reponse }), /n’existe plus/, 'chacun sa fiche');
  R.retablir(a, { individu: zoe, reponse: r.absentes[0].reponse }); assert.deepEqual(dire(R.anomalies(a)), ['L1 NAISSANCE']);
});
test('métier et parents lus sur les mentions : à reprendre s’ils manquent sur la fiche ; un inconnu de l’arbre ne sonne pas', () => {
  const a = neuf(), x = enregistrerActe(a, { type: 'mariage', date: '9 juin 1920', lieu: 'Valfictif', texte: 'Le neuf juin mil neuf cent vingt, Luc Roux, maçon, fils de Jean Roux, et Eve Tavel', lecture: 'complete', mentions: [{ role: 'epoux', nom: 'Roux', prenoms: 'Luc', age: '20 ans', metier: 'maçon' }, { role: 'epouse', nom: 'Tavel', prenoms: 'Eve', metier: 'lingère' }, { role: 'pere_epoux', nom: 'Roux', prenoms: 'Jean' }, { role: 'temoin', nom: 'Rey', prenoms: 'Paul', metier: 'curé' }] }), [e, f, p] = x.mentions;
  const P = (prenoms, nom, sexe, id) => V.proposer(a, { nom, prenoms, sexe, avis: 'Sûr.', preuves: 'Acte.', mentions: [{ id, confiance: 'prouve' }] }).id, luc = P('Luc', 'Roux', 'M', e), eve = P('Eve', 'Tavel', 'F', f), jean = P('Jean', 'Roux', 'M', p);
  const de = (id) => dire(R.aResoudre(a, id).alertes).sort(), prendre = (individu, mention, nature, date) => R.reprendre(a, { individu, acte: x.id, mention, nature, date });
  assert.deepEqual(de(luc), ['L1 MARIAGE', 'L1 MERE', 'L4 METIER', 'L4 PERE']); assert.deepEqual(de(jean), []);
  prendre(luc, e, 'METIER'); prendre(luc, e, 'PERE'); prendre(luc, e, 'MARIAGE', '9 juin 1920'); assert.deepEqual(de(luc), ['L1 MERE']); assert.deepEqual(de(eve).filter((y) => /MARIAGE/.test(y)), [], 'le mariage vaut pour les deux');
  const { filiations, unions } = V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']); assert.deepEqual(filiations.map((y) => [y.enfant, y.parent, y.role]), [[luc, jean, 'pere']]); assert.deepEqual(unions.map((u) => [[u.a, u.b].sort(), u.faits[0].date]), [[[luc, eve].sort(), '9 juin 1920']]); assert.deepEqual(V.dossier(a, luc).faits.map((y) => [y.valeur, y.date]), [['maçon', '1920']]);
});
test('mariage daté sans son année, naissance d’un époux : les dates proposées viennent du texte', () => {
  const a = neuf(), x = enregistrerActe(a, { type: 'mariage', date: '9 juin 1920', lieu: 'Valfictif', texte: 'L’an mil neuf cent vingt, le neuf juin, Luc Roux, né à Fictirieux le deux mars mil huit cent quatre-vingt-dix, et Eve Tavel', lecture: 'complete', mentions: [{ role: 'epoux', nom: 'Roux', prenoms: 'Luc' }, { role: 'epouse', nom: 'Tavel', prenoms: 'Eve' }] });
  const [luc] = [['Luc', 'Roux', 'M'], ['Eve', 'Tavel', 'F']].map(([prenoms, nom, sexe], i) => V.proposer(a, { nom, prenoms, sexe, avis: 'Sûr.', preuves: 'Acte.', mentions: [{ id: x.mentions[i], confiance: 'prouve' }] }).id), l = R.aResoudre(a, luc).alertes, de = (n) => l.find((y) => y.nature === n);
  assert.deepEqual(l.map((y) => y.nature).sort(), ['MARIAGE', 'NAISSANCE'], 'le texte ne parle pas des parents'); assert.deepEqual(de('NAISSANCE').dates.map((d) => d.date), ['2 mars 1890']); assert.equal(de('NAISSANCE').lieu, undefined, 'le lieu du mariage n’est pas celui de la naissance');
  assert.deepEqual(de('MARIAGE').dates, [{ date: '9 juin 1920', passage: 'neuf juin' }], 'jamais la naissance d’un époux');
});
test('date déjà sur la fiche par un autre acte : la source s’ajoute, la naissance ne se double pas', () => {
  const { a, n, e, zoe } = oubli(), prendre = (acte, mention, nature, date) => R.reprendre(a, { individu: zoe, acte, mention, nature, date }); prendre(n, e, 'NAISSANCE', '3 mai 1950');
  const y = enregistrerActe(a, { type: 'deces', date: '9 mai 1990', lieu: 'Fictirieux', texte: 'Le neuf mai mil neuf cent quatre-vingt-dix est décédée Zoé Roux, née le trois mai mil neuf cent cinquante', lecture: 'complete', mentions: [{ role: 'defunte', nom: 'Roux', prenoms: 'Zoé' }] }); V.completer(a, { id: zoe, mentions: [{ id: y.mentions[0], confiance: 'prouve' }] });
  prendre(y.id, y.mentions[0], 'NAISSANCE', '3 mai 1950'); const l = V.dossier(a, zoe).faits.filter((f) => f.type === 'NAISSANCE'); assert.deepEqual(l.map((f) => [f.lieu, f.sources.map((s) => s.acte).filter(Boolean).sort()]), [['Valfictif', [n, y.id].sort()]]);
});
test('un mariage reconstitué contredit le baptême : désaccord dit tel quel, dates étrangères à la personne écartées, la fiche garde sa valeur', () => {
  const a = neuf(), P = (type, date, texte, ...m) => enregistrerActe(a, { type, date, lieu: 'Valfictif', texte, lecture: 'complete', mentions: m.map(([role, prenoms, nom]) => ({ role, prenoms, nom })) });
  const b = P('bapteme', '24 octobre 1847', 'Le vingt-quatre octobre mil huit cent quarante-sept a été baptisé Luc Roux, né aujourd’hui', ['enfant', 'Luc', 'Roux']), x = P('mariage', '9 juin 1871', 'Le neuf juin mil huit cent soixante et onze, mariage de Roux Luc, né à Valfictif le vingt-cinq octobre mil huit cent quarante-sept (25/10/1847), et de Tavel Eve née le deux août mil huit cent quarante-quatre. Acte rétabli par décision du treize janvier mil neuf cent trente trois', ['epoux', 'Luc', 'Roux'], ['epouse', 'Eve', 'Tavel']);
  const Q = (nom, prenoms, sexe, ids, plus) => V.proposer(a, { nom, prenoms, sexe, avis: 'Sûr.', preuves: 'Acte.', mentions: ids.map((id) => ({ id, confiance: 'prouve' })), ...plus }).id, luc = Q('Roux', 'Luc', 'M', [b.mentions[0], x.mentions[0]], { faits: [{ type: 'NAISSANCE', date: '24 octobre 1847', lieu: 'Valfictif', ...sur(b.id) }] }), eve = Q('Tavel', 'Eve', 'F', [x.mentions[1]]);
  const de = (id) => R.aResoudre(a, id).alertes.find((y) => y.nature === 'NAISSANCE'), l = de(luc); assert.deepEqual([l.desaccord, l.retabli, l.conseil, l.dates.map((d) => d.date), l.fiche], [true, true, 'fiche', ['25 octobre 1847'], { date: '24 octobre 1847', actes: [{ id: b.id, type: 'bapteme', retabli: false }] }]);
  assert.deepEqual(de(eve).dates.map((d) => d.date), ['2 août 1844']); assert.equal(de(eve).fiche, undefined);
  const ecrite = (date) => { a.db.exec(`UPDATE ${'faits'} SET date='${date}' WHERE type='NAISSANCE'`); const { desaccord, memeJour } = de(luc); return [desaccord, memeJour]; }; assert.deepEqual([ecrite('vers 1847'), ecrite('vers 1890'), ecrite('25 octobre 1847'), ecrite('24 octobre 1847')], [[false, false], [true, false], [false, true], [true, false]]);
  const page = R.aResoudre(a, { acte: x.id }).alertes; assert.deepEqual(page.filter((y) => y.nature === 'NAISSANCE').map((y) => y.nom), ['Luc ROUX', 'Eve TAVEL']);
  const vise = { individu: luc, acte: x.id, mention: x.mentions[0], nature: 'NAISSANCE', date: '25 octobre 1847' }, etat = () => V.arbitragesDe(a, luc)[`${luc}/naissance`], retenue = () => etat().valeurs.find((v) => v.retenu).texte;
  assert.throws(() => R.trancher(a, { ...vise, garder: true }), /pourquoi/); assert.throws(() => R.trancher(a, { ...vise, garder: true, texte: 'x' }, 'Claude'), /seul tranche/); assert.throws(() => R.trancher(a, { ...vise, individu: eve, mention: x.mentions[1], date: '2 août 1844', garder: false, texte: 'x' }), /pas d’autre date/);
  const essai = (o, voir) => { a.db.exec('SAVEPOINT s'); R.trancher(a, { ...vise, texte: 'Mon explication.', ...o }); voir(); a.db.exec('ROLLBACK TO s; RELEASE s'); }, douteux = () => V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.find((i) => i.id === luc).faits.some((f) => f.doute);
  essai({ garder: false }, () => { assert.match(retenue(), /^25 octobre 1847/); assert.ok(!etat().doute); });
  essai({ garder: true, doute: true }, () => { assert.match(retenue(), /^24 octobre 1847/); assert.equal(etat().doute, 'Mon explication.'); assert.ok(douteux()); assert.match(V.commandes.doutes.faire(a, {}, [luc]), /25 octobre 1847 .*Choix incertain/); });
  moi(() => R.trancher(a, { ...vise, garder: true, texte: 'Le baptême est un original.' })); assert.equal(de(luc), undefined); assert.ok(!etat().doute && !douteux(), 'arbitrer n’est pas douter'); assert.deepEqual(etat().fil.map((y) => [y.nature, y.texte]), [['choix', 'Le baptême est un original.']]);
  assert.match(V.commandes.doutes.faire(a, {}, [luc]), /ÉCARTÉ .*25 octobre 1847 .*peut répéter cette erreur/); assert.equal(V.commandes.doutes.faire(a, {}, [eve]), 'Aucun doute.');
  // Un acte de plus répète l'erreur : ce n'est plus un désaccord à trancher.
  const d = P('deces', '4 mai 1900', 'Le quatre mai mil neuf cent est décédé Luc Roux, né le vingt-cinq octobre mil huit cent quarante-sept', ['defunt', 'Luc', 'Roux']); V.completer(a, { id: luc, mentions: [{ id: d.mentions[0], confiance: 'prouve' }] });
  const e = R.aResoudre(a, luc).alertes.find((y) => y.acte === d.id && y.nature === 'NAISSANCE'); assert.deepEqual([e.repete, e.desaccord], [true, false]); R.reprendre(a, { individu: luc, acte: d.id, mention: d.mentions[0], nature: 'NAISSANCE', date: '25 octobre 1847' }, 'Utilisateur'); assert.match(retenue(), /^24 octobre 1847/);
  V.verifier(a, x.id, donnees(a, x.id).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' }))); assert.match(retenue(), /^24 octobre 1847/, 'valider le mariage ne change pas la date gardée');
  assert.deepEqual(V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.find((i) => i.id === luc).faits.filter((f) => f.type === 'NAISSANCE').map((f) => [f.date, f.retenu]), [['24 octobre 1847', true], ['25 octobre 1847', false]], 'la date du baptême reste retenue');
});
test('un acte cité pour la date d’un autre : corrigé, sa page dit ce qu’il écrit ; « juste » ne tranche pas la date de la fiche', () => {
  const a = neuf(), P = (type, date, texte, plus) => enregistrerActe(a, { type, date, lieu: 'Valfictif', texte, lecture: 'complete', mentions: [{ role: 'enfant', prenoms: 'Luc', nom: 'Roux' }], ...plus });
  const b = P('bapteme', '24 octobre 1847', 'Le vingt-quatre octobre mil huit cent quarante-sept a été baptisé à Valfictif Luc Roux, né aujourd’hui'), n = P('naissance', '25 octobre 1847', 'L’an mil huit cent quarante sept le vingt-cinq octobre en la commune de Valfictif est né Roux Luc', { reference: 'État civil reconstitué' });
  const luc = V.proposer(a, { nom: 'Roux', prenoms: 'Luc', sexe: 'M', avis: 'Sûr.', preuves: 'Actes.', mentions: [b, n].map((x) => ({ id: x.mentions[0], confiance: 'prouve' })), faits: [{ type: 'NAISSANCE', date: '24 octobre 1847', lieu: 'Valfictif', confiance: 'prouve', sources: [b.id, n.id] }] }).id;
  const page = (x) => donnees(a, x.id).find((d) => d.libelle === 'Naissance').texte, fiche = () => V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.find((i) => i.id === luc).faits.filter((f) => f.type === 'NAISSANCE').map((f) => [f.date, f.retenu, f.sources.map((s) => s.acte)]);
  assert.match(page(n), /^24 octobre/); const [y, ...reste] = R.anomalies(a); assert.deepEqual([y.regle, y.acte, y.date, y.dates[0], reste.length], ['L9', n.id, '24 octobre 1847', { date: '25 octobre 1847', passage: 'vingt-cinq octobre' }, 0]);
  R.reprendre(a, { individu: luc, acte: n.id, mention: n.mentions[0], nature: 'NAISSANCE', date: y.date }); assert.equal(page(n), '25 octobre 1847, Valfictif'); assert.match(page(b), /^24 octobre/); assert.deepEqual(fiche(), [['24 octobre 1847', true, [b.id]], ['25 octobre 1847', false, [n.id]]]); assert.deepEqual(R.anomalies(a), []);
  V.verifier(a, n.id, donnees(a, n.id).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' }))); assert.equal(fiche()[0][0], '24 octobre 1847', 'juste : l’acte est bien lu, la fiche garde la date de l’original');
});
test('chaque règle se tait si tout est juste, et réagit seule à son erreur', () => {
  const sain = () => { const x = oubli(); R.reprendre(x.a, { individu: x.zoe, acte: x.n, mention: x.e, nature: 'NAISSANCE', date: '3 mai 1950' }); return x; };
  // Abîmer la base à la main : c'est l'erreur injectée. Jamais ailleurs que dans une base jetable.
  const F = 'faits', S = 'sources', D = 'donnees_lues', faire = (...l) => (x) => sansPorte((a) => { for (const q of l) a.db.exec(q); })(x.a), sansActe = (type) => `DELETE FROM ${S} WHERE cible='${F}' AND acte_id IS NOT NULL AND cible_id IN (SELECT id FROM ${F} WHERE type='${type}')`, oublier = `DELETE FROM ${D}`;
  const erreurs = {
    'métier retiré de la fiche du père': { abimer: faire(sansActe('METIER'), `DELETE FROM ${F} WHERE type='METIER'`), attendues: ['L4'] },
    'lien vers la mère retiré': { abimer: faire(`DELETE FROM ${S} WHERE cible='filiations'`, `DELETE FROM ${'filiations'} WHERE role='mere'`, `DELETE FROM ${'filiations'} WHERE role='pere'`), attendues: ['L4'] },
    'naissance redevenue « À prouver »': { abimer: faire(sansActe('NAISSANCE'), oublier), attendues: ['L5'] },
    'date de la page changée pour celle d’un autre acte': { abimer: faire(`UPDATE ${F} SET date='5 mai 1950' WHERE type='NAISSANCE'`), attendues: ['L9'] },
    'réponse dont la mention a disparu': { abimer: faire(`UPDATE ${D} SET mention_id=999`), attendues: ['L6'] },
    'passage corrigé dans la transcription': { abimer: (x) => { R.corrigerTexte(x.a, x.n, { texte: TEXTE.replace('Marie Tavel', 'Maria Blanche') }, 'Utilisateur'); }, attendues: ['L7'] },
  };
  const limites = { 'un accent corrigé': (x) => { R.corrigerTexte(x.a, x.n, { texte: TEXTE.replace('maçon', 'macon') }, 'Utilisateur'); }, 'né la veille de l’acte': (x) => { faire(`UPDATE ${F} SET date='5 mai 1950' WHERE type='NAISSANCE'`)(x); faire(`UPDATE ${'actes'} SET texte=texte||' Né hier.'`)(x); }, 'même jour, une autre année': faire(sansActe('NAISSANCE'), `UPDATE ${F} SET date='3 mai 1951' WHERE type='NAISSANCE'`, oublier), 'métier connu par un autre acte': faire(`UPDATE ${F} SET date='1940' WHERE type='METIER'`, sansActe('METIER')) };
  eprouver({ controler: (x) => jouer(REGLES, contexte(x.a)), sain, erreurs, limites }); toutesEprouvees(REGLES, erreurs);
});
