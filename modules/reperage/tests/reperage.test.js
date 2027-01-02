import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { agir } from '../../audit/contrat.js';
import { enregistrerActe as poser } from '../../memoire/contrat.js';
import * as V from '../../validation/contrat.js';
import { affecter } from '../../report/contrat.js';
import { commandes, ecarter, rapprochements, reste, retablir } from '../contrat.js';
import { mesurer } from '../interne/calcul.js';
import { oublies } from '../interne/balayage.js';
import { AUTRES } from '../interne/reste.js';
import { memePrenom, nomProche, prenomProche, prenomsInclus } from '../../../commun/ressemblance.js';

const enregistrerActe = sansPorte(poser), lien = (id, role) => ({ id, role, confiance: 'probable', sources: ['souvenir'] }), ne = (date) => ({ faits: [{ type: 'NAISSANCE', date, confiance: 'probable', sources: ['souvenir'] }] });
/** Zoé Roux, racine ; Jean Roux, né en 1840, son père ; Luc Roux et Rose Tavel, ses grands-parents. */
function monter() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'rep-'))), P = (prenoms, nom, sexe, plus) => V.completer(a, { nom, prenoms, sexe, ...plus });
  const zoe = V.declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' }), jean = P('Jean', 'Roux', 'M', { ...ne('4 mai 1840'), enfants: [lien(zoe, 'pere')] }), luc = P('Luc', 'Roux', 'M', { enfants: [lien(jean, 'pere')] }), rose = P('Rose', 'Tavel', 'F', { enfants: [lien(jean, 'mere')] });
  return { a, zoe, jean, luc, rose, P };
}
const acte = (a, type, date, mentions, plus = {}) => enregistrerActe(a, { type, date, lieu: 'Valfictif', texte: 'Texte.', lecture: 'complete', mentions, ...plus });
const noces = (a, { date = '3 juin 1866', age, pere = 'Luc', prenoms = 'Jean' } = {}) => acte(a, 'mariage', date, [{ role: 'epoux', nom: 'Roux', prenoms, sexe: 'M', age }, { role: 'epouse', nom: 'Vidal', prenoms: 'Anne', sexe: 'F' }, { role: "pere de l'epoux", nom: 'Roux', prenoms: pere, sexe: 'M' }]);
const de = (a, id) => rapprochements(a, id).propositions.map((r) => [r.acte, r.role, r.force]);

test('une personne entre dans l’arbre : la mention oubliée d’un acte déjà lu lui est proposée, avec ses raisons', () => {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'rep-'))), x = noces(a, { age: '26 ans' }), zoe = V.declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' });
  assert.deepEqual(de(a, zoe), []); const jean = V.completer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', ...ne('4 mai 1840'), enfants: [lien(zoe, 'pere')] }); assert.deepEqual(de(a, jean), [[x.id, 'epoux', 'moyenne']]);
  V.completer(a, { nom: 'Roux', prenoms: 'Luc', sexe: 'M', enfants: [lien(jean, 'pere')] }); const [r] = rapprochements(a, jean).propositions; assert.equal(r.force, 'forte'); assert.deepEqual(r.raisons, ['âge concordant', 'cité avec son père, Luc ROUX']);
  assert.match([commandes.bilan.faire(a)].flat().join('\n'), /^2 rapprochement[^]*Jean Roux, 26 ans, epoux = Jean ROUX/);
});
test('ce qui s’oppose écarte : autre père, âge impossible, acte d’avant sa naissance, autre sexe', () => {
  for (const faux of [{ pere: 'Hector' }, { age: '45 ans' }, { date: '3 juin 1830' }]) { const { a, jean } = monter(); noces(a, faux); assert.deepEqual(de(a, jean), [], JSON.stringify(faux)); }
  const { a, jean } = monter(); acte(a, 'naissance', '1866', [{ role: 'mere', nom: 'Roux', prenoms: 'Jean', sexe: 'F', age: '26' }]); assert.deepEqual(de(a, jean), []);
});
test('le nom seul n’est pas une proposition ; il est compté', () => {
  const { a, jean } = monter(); acte(a, 'mariage', '1870', [{ role: 'temoin', nom: 'Roux', prenoms: 'Jean' }]); const r = rapprochements(a, jean); assert.deepEqual([r.propositions, r.memeNom], [[], 1]);
});
test('deux frères du même nom conviennent : aucun n’est fort, et chacun nomme l’autre', () => {
  const { a, jean, luc, P } = monter(), autre = P('Jean', 'Roux', 'M', { ...ne('1843') }); V.completer(a, { id: luc, enfants: [lien(jean, 'pere'), lien(autre, 'pere')] }); noces(a);
  for (const [id, y] of [[jean, autre], [autre, jean]]) { const [r] = rapprochements(a, id).propositions; assert.equal(r.force, 'moyenne'); assert.deepEqual(r.aussi.map((z) => z.id), [y]); }
});
test('prénoms : latin et flamand se reconnaissent, deux prénoms partagés à moitié ne suffisent pas', () => {
  assert.equal(memePrenom('Joannes Baptista', 'Jean Baptiste'), 2); assert.equal(memePrenom('Pieter', 'Pierre'), 2); assert.equal(memePrenom('Paul', 'Jean'), 0);
  assert.equal(prenomsInclus('Marie', 'Marie Anne'), true); assert.equal(prenomsInclus('Jean Joseph', 'Joseph Amable'), false);
  const { a, jean } = monter(); V.completer(a, { id: jean, prenoms: 'Jean' }); noces(a, { prenoms: 'Joseph Jean' }); assert.deepEqual(de(a, jean).map((r) => r[2]), ['forte']);
});
const paires = (l) => l.split(', ').map((x) => x.split(' '));
test('un prénom se reconnaît d’une langue à l’autre, décliné ou mal orthographié', () => {
  for (const [x, y] of paires('Joannes Jean, Jan Jean, Petri Pierre, Petro Pierre, Pieter Piotr, Jaques Jacobus, Karol Charles, Szczepan Étienne, Wojciech Adalbertus, Judocus Josse, Wawrzyniec Laurentius, Michał Michel, Małgorzata Marguerite, Franciszka Françoise, Mariae Marie, Theresia Thérèse, Amandus Amand, Jenne Jeanne, Palmire Palmyre')) assert.ok(prenomProche(x, y) && prenomProche(y, x), `${x} ${y}`);
});
test('deux prénoms proches à l’oreille ou à l’écrit restent deux personnes : l’autre sexe, et les voisins d’une même langue', () => {
  for (const [x, y] of paires('Joanna Joannes, Jacoba Jacobus, Jean Jeanne, Louis Louise, Josèphe Joseph, Józef Józefa, Victor Victoire, Franciszek Franciszka, Louis Clovis, Jules Julien, Auguste Augustin, Marie Marius, Maria Martina, Constant Constance, Paul Pierre')) assert.ok(!prenomProche(x, y) && !prenomProche(y, x), `${x} ${y}`);
});
test('un nom de famille se reconnaît à la distance de Jaro-Winkler, sauf s’il est court', () => {
  for (const [x, y] of paires('Verbrughe Verbruge, Wrzołek Wrzolek, Zabrodzka Zabrodzki, Lefebvre Lefèvre, Ravelaere Ravelaer')) assert.ok(nomProche(x, y), `${x} ${y}`);
  for (const [x, y] of paires('Nart Nats, Roux Rose, Martin Morin, Nodel Bagot')) assert.ok(!nomProche(x, y), `${x} ${y}`); assert.ok(!nomProche('', 'Roux'));
});
test('un recensement : âge et foyer ensemble font une proposition forte', () => {
  const { a, jean } = monter(), x = acte(a, 'recensement', '1846', [{ role: 'chef', nom: 'Roux', prenoms: 'Luc', age: '40' }, { role: 'fils', nom: 'Roux', prenoms: 'Jean', age: '6' }]); assert.deepEqual(de(a, jean), [[x.id, 'fils', 'forte']]);
});
test('« ce n’est pas lui » : la proposition ne revient pas, et se remet ; « c’est lui » passe par la correction de l’acte', () => {
  const { a, jean } = monter(), x = noces(a), m = x.mentions[0], moi = (f) => agir({ auteur: 'Utilisateur', contexte: 'essai' }, f);
  moi(() => ecarter(a, { mention: m, individu: jean })); const r = rapprochements(a, jean); assert.deepEqual([r.propositions.length, r.ecartes.length], [0, 1]); assert.throws(() => ecarter(a, { mention: m, individu: jean }), /n’existe plus/);
  moi(() => retablir(a, { mention: m, individu: jean })); assert.equal(de(a, jean).length, 1); assert.throws(() => retablir(a, { mention: m, individu: jean }), /Rien/);
  moi(() => affecter(a, x.id, m, jean)); assert.deepEqual(de(a, jean), []); assert.ok(V.dossier(a, jean).mentions.some((y) => y.mention?.id === m));
});
test('une affectation que l’utilisateur a refusée n’est pas proposée de nouveau', () => {
  const { a, jean } = monter(), x = noces(a), m = x.mentions[0]; affecter(a, x.id, m, jean); affecter(a, x.id, m, null); assert.deepEqual(de(a, jean), []);
});
test('la mesure cache ce que l’acte a apporté : le lien qu’il est seul à donner ne l’aide pas à se retrouver', () => {
  const { a, jean, zoe } = monter(), x = noces(a); V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }); assert.equal(mesurer(a).forte, 1);
  const anne = V.completer(a, { nom: 'Vidal', prenoms: 'Anne', sexe: 'F', mentions: [{ id: x.mentions[1], confiance: 'prouve' }] }); V.completer(a, { id: jean, unions: [{ conjoint: anne, confiance: 'prouve', sources: [x.id] }] }); const r = mesurer(a); assert.deepEqual([r.connus, r.forte, r.faible], [2, 1, 1]); assert.ok(zoe);
});
const chercher = (a, id, type, issue, nom = 'Roux', prenoms = 'Jean') => V.noterRecherche(a, { individus: [id], nom, prenoms, type, lieu: 'Valfictif', ou: 'archives', issue, resultat: 'Rien.', pour: [{ individu: id, element: type }] });
test('une source perdue devient une piste : les autres actes qui le disent, sauf ceux qu’on a ou qu’on a déjà cherchés', () => {
  const { a, jean } = monter(); assert.deepEqual(reste(a, jean), []); chercher(a, jean, 'naissance', 'lacune'); const lire = () => reste(a, jean).find((x) => x.quoi === 'naissance'), noms = () => lire().tenter.map((t) => t.element);
  assert.equal(lire().echecs[0].issue, 'source perdue ou pas en ligne'); assert.deepEqual(noms(), ['bapteme', 'mariage', 'militaire', 'deces', 'habitation']);
  chercher(a, jean, 'deces', 'absent'); assert.ok(!noms().includes('deces')); chercher(a, jean, 'mariage', 'incomplet'); assert.equal(lire().tenter.find((t) => t.element === 'mariage').reprendre, true);
  const x = noces(a); V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }); assert.ok(!noms().includes('mariage'));
});
test('pas de piste impossible : ni dossier militaire pour une femme, ni décès pour qui peut vivre, ni état civil avant 1792', () => {
  const { a, zoe, P } = monter(); V.completer(a, { id: zoe, ...ne('1990') }); chercher(a, zoe, 'naissance', 'lacune', 'Roux', 'Zoé'); const l = reste(a, zoe)[0].tenter.map((t) => t.element); assert.ok(!l.includes('militaire') && !l.includes('deces'));
  const vieux = P('Paul', 'Roux', 'M', { faits: [{ type: 'NAISSANCE', date: '1680', confiance: 'probable', sources: ['s'] }, { type: 'DECES', date: '1740', confiance: 'probable', sources: ['s'] }] }); chercher(a, vieux, 'bapteme', 'lacune', 'Roux', 'Paul'); assert.deepEqual(reste(a, vieux)[0].tenter.map((t) => t.element), ['mariage_religieux', 'sepulture', 'notaire']);
});
test('chaque voie mène à un acte qu’on sait chercher', () => { const { a, jean } = monter(); for (const [q, l] of Object.entries(AUTRES)) for (const [e] of l) { chercher(a, jean, e, 'absent'); assert.notEqual(q, e); } });
test('balayage : un nom écrit et oublié ressort ; signature, titre, nom déjà relevé et mot qui n’est pas un prénom se taisent', () => {
  const noms = new Set(['roux', 'vidal']), prenoms = new Set(['jean', 'luc', 'anne', 'joannes']), x = (texte, mentions = []) => oublies({ type: 'deces', texte, mentions }, noms, prenoms).map((o) => o.nom);
  assert.deepEqual(x('est comparu Luc Roux, tisserand'), ['Luc Roux']); assert.deepEqual(x('est comparu Luc Roux, tisserand', [{ nom: 'Roux', prenoms: 'Jean' }]), ['Luc Roux']); assert.deepEqual(x('est comparu Luc Roux', [{ nom: 'Roux', prenoms: 'Luc' }]), []);
  const nom = (texte, prenoms2, n) => oublies({ type: 'deces', texte, mentions: [{ nom: n, prenoms: prenoms2 }] }, new Set(['verbruge', 'roux']), new Set(['joannus', 'jacobus'])); assert.deepEqual(nom('Joannus Verbruge', 'Joannes', 'Verbrughe'), []); assert.deepEqual(nom('Jacobus Roux', 'Jaques', 'Roux'), []); assert.equal(nom('Jacobus Verbruge', 'Joannes', 'Verbrughe').length, 1);
  assert.deepEqual(nom('devant nous Jacobus Roux, adjoint au maire', 'Luc', 'Verbrughe'), []); assert.equal(nom('en présence de Jacobus Verbrug', 'Luc', 'Roux').length, 1);
  assert.deepEqual(x('Joannis Roux', [{ nom: 'Roux', prenoms: 'Joannes' }]), []); assert.deepEqual(x('Lu.\nSignatures : Luc Roux, Anne Vidal'), []); assert.deepEqual(x('Mariage Roux Vidal'), []); assert.deepEqual(x('devant Nous Roux, maire'), []);
});
