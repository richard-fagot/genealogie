import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { declarer } from '../../validation/contrat.js';
import * as A from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'gen-')));
// Mini-langage d'essai : p('id', 'M', naissance, décès, {pere, mere, faits}) ; u(a, b, mariage, divorce)
const p = (id, sexe, n, d, x = {}) => ({ id, nom: `N${id}`, prenoms: `P${id}`, sexe, faits: [n && { type: 'NAISSANCE', date: n }, d && { type: 'DECES', date: d }, ...(x.faits ?? [])].filter(Boolean), x });
const u = (a, b, m, div) => ({ a, b, faits: [m && { type: 'MARIAGE', date: m }, div && { type: 'DIVORCE', date: div }].filter(Boolean) });
const arbre = (individus, unions = []) => A.indexer({ individus, unions, filiations: individus.flatMap(({ id, x }) => ['pere', 'mere'].filter((r) => x[r]).map((role) => ({ enfant: id, parent: x[role], role, nature: x.nature ?? 'biologique' }))) });
const codes = (...a) => A.controler(arbre(...a)).map((x) => x.code).sort();

test('chaque cas du tableau alerte', () => {
  const M = p('m', 'F', '1800', '1840'), P = p('p', 'M', '1800', '5 mars 1840'), e = (n, x) => p('e', 'M', n, null, x);
  const cas = {
    naissance_avant_parent: [[M, e('1799', { mere: 'm' })]],
    naissance_apres_deces_mere: [[M, e('1841', { mere: 'm' })]],
    naissance_apres_deces_pere: [[P, e('10 février 1841', { pere: 'p' })]],
    fait_apres_deces: [[p('a', 'M', '1800', '1850', { faits: [{ type: 'METIER', date: '1851' }] })]],
    boucle: [[p('a', 'M', null, null, { pere: 'b' }), p('b', 'M', null, null, { pere: 'a' })]],
    mere_jeune: [[M, e('1814', { mere: 'm' })]],
    mere_agee: [[p('m', 'F', '1800'), e('1852', { mere: 'm' })]],
    pere_age: [[p('p', 'M', '1800'), e('1867', { pere: 'p' })]],
    fratrie_rapprochee: [[M, e('1 mars 1830', { mere: 'm' }), p('f', 'F', '1 août 1830', null, { mere: 'm' })]],
    remariage: [[p('a', 'M'), p('b', 'F'), p('c', 'F')], [u('a', 'b', '1830'), u('a', 'c', '1840')]],
    plus_de_100_ans: [[p('a', 'M', '1700', '1802')]],
    doublon: [[{ ...p('a', 'M', '1800'), nom: 'Lefèvre', prenoms: 'Jean' }, { ...p('b', 'M', 'vers 1802'), nom: 'Lefebvre', prenoms: 'Jean Pierre' }]],
  };
  for (const [code, donnees] of Object.entries(cas)) assert.deepEqual(codes(...donnees), [code], code);
});
test('aucune fausse alerte : jumeaux, dates larges, adoption, veuvage, divorce, posthume', () => {
  const M = p('m', 'F', '1800', '1840'), P = p('p', 'M', '1800', '5 mars 1840');
  const sains = [
    [[M, p('e', 'M', '1 mars 1830', null, { mere: 'm' }), p('f', 'F', '2 mars 1830', null, { mere: 'm' })]],
    [[M, p('e', 'M', '1830', null, { mere: 'm' }), p('f', 'F', '1830', null, { mere: 'm' })]],
    [[M, p('e', 'M', 'vers 1812', null, { mere: 'm' })]],
    [[P, p('e', 'M', 'décembre 1840', null, { pere: 'p' })]],
    [[M, p('e', 'M', '1805', null, { mere: 'm', nature: 'adoption' })]],
    [[p('a', 'M'), p('b', 'F', null, '1835'), p('c', 'F')], [u('a', 'b', '1830'), u('a', 'c', '1840')]],
    [[p('a', 'M'), p('b', 'F'), p('c', 'F')], [u('a', 'b', '1830', '1838'), u('a', 'c', '1840')]],
    [[p('a', 'M', '1800', '1850', { faits: [{ type: 'INHUMATION', date: '1851' }, { type: 'SUCCESSION', date: '1852' }] })]],
  ];
  for (const s of sains) assert.deepEqual(codes(...s), []);
});
test('Sosa : plusieurs numéros pour un ancêtre commun, racine au choix', () => {
  const t = arbre([p('r', 'M', null, null, { pere: 'a', mere: 'b' }), p('a', 'M', null, null, { pere: 'c' }), p('b', 'F', null, null, { pere: 'c' }), p('c', 'M')]);
  const copie = structuredClone(t.individus), s = A.sosa(t, 'r');
  assert.deepEqual([s.get('a'), s.get('b'), s.get('c')], [[2n], [3n], [4n, 6n]]);
  assert.deepEqual([...A.sosa(t, 'b')], [['b', [1n]], ['c', [2n]]]);
  assert.deepEqual(t.individus, copie);
});
test('famille.md : import relançable, maillon inconnu, date illisible', () => {
  const a = neuf(), f = join(a.dossier, 'famille.md');
  const ecrire = (n4) => writeFileSync(f, `# F\n\n## 1. Moi\n\n- Nom, prénoms : Test, Luc Jean\n- Naissance (date, lieu) : 06/03/1977, Fictikerque\n\n## 2. Mon père\n\n- Nom, prénoms :\n\n## 4. GP\n\n- Nom, prénoms : ${n4}\n- Mariage (date, lieu) :30/08/1941, Fictidouai\n- Décès (date, lieu) : jadis, Lens\n\n## Au-delà\n`);
  ecrire('Test, Victor');
  const r = A.importerFamille(a, f);
  assert.deepEqual([r.declares, r.inconnus, r.illisibles.length], [2, 1, 1]);
  const t1 = A.charger(a); ecrire('Teste, Victor'); A.importerFamille(a, f); const t2 = A.charger(a);
  assert.equal(t2.individus.length, 3); assert.equal(t2.unions.length, 1); assert.equal(t2.unions[0].faits[0].lieu, 'Fictidouai');
  assert.deepEqual(t2.individus.map((i) => i.id), t1.individus.map((i) => i.id));
  assert.equal(t2.individus.find((i) => i.prenoms === 'Victor').nom, 'Teste');
  assert.deepEqual([...A.sosa(t2, t2.individus.find((i) => i.nom === 'Test').id).values()].flat().map(Number).sort(), [1, 2, 4]);
});
test('GEDCOM : structure, dates, sources, stabilité', () => {
  const a = neuf(), x = enregistrerActe(a, { type: 'naissance', date: '12 brumaire an IV', texte: '@ligne 1\nligne 2' }).id;
  const m = declarer(a, { origine: 't:3', nom: 'Dœuf', prenoms: 'Anne', sexe: 'F' }), h = declarer(a, { origine: 't:2', nom: 'Roux', prenoms: 'Jean', sexe: 'M' });
  declarer(a, { origine: 't:1', nom: 'Roux', sexe: 'M', faits: [{ type: 'NAISSANCE', date: '12 brumaire an IV', confiance: 'prouve', sources: [x] }, { type: 'DECES', confiance: 'declare', sources: ['oral'] }, { type: 'METIER', valeur: 'meunier', confiance: 'declare', sources: ['oral'] }],
    parents: [{ id: h, confiance: 'prouve', sources: [x] }, { id: m, confiance: 'prouve', sources: [x] }] });
  declarer(a, { origine: 't:2', unions: [{ conjoint: m, confiance: 'declare', sources: ['oral'], faits: [{ type: 'MARIAGE', date: 'vers 1790' }] }] });
  const { chemin } = A.exporterGedcom(a), g = readFileSync(chemin, 'utf8');
  for (const s of ['2 VERS 7.0', '2 DATE 3 NOV 1795\n3 PHRASE 12 brumaire an IV', '1 DEAT Y', '1 OCCU meunier', '2 DATE ABT 1790', '1 TEXT @@ligne 1\n2 CONT ligne 2', '1 NAME Anne /Dœuf/']) assert.ok(g.includes(s), s);
  assert.equal(g.match(/ FAM$/gm).length, 1);
  assert.ok(g.replace(/^\uFEFF/, '').trimEnd().split('\n').every((l) => /^\d (@[A-Z0-9_]+@ )?[A-Z_]+( .+)?$/.test(l)));
  const definis = new Set([...g.matchAll(/^0 (@\w+@)/gm)].map((r) => r[1]));
  for (const r of g.matchAll(/^\d [A-Z]+ (@\w+@)$/gm)) assert.ok(definis.has(r[1]), r[1]);
  A.exporterGedcom(a); assert.equal(readFileSync(chemin, 'utf8'), g);
});
test('GEDCOM : le nom d\'usage d\'abord, puis le nom de naissance typé', () => {
  const a = neuf(), s = [{ libelle: 'Essai' }]; declarer(a, { origine: 'x', nom: 'Bagot', prenoms: 'Pierre Louis', sexe: 'M', faits: [{ type: 'NOM_NAISSANCE', valeur: 'Nodel', confiance: 'declare', sources: s }] });
  const t = A.exporterGedcom(a), g = readFileSync(join(a.dossier, 'arbre.ged'), 'utf8');
  assert.ok(t); assert.deepEqual(g.split('\n').filter((l) => l.startsWith('1 NAME')), ['1 NAME Pierre Louis /Bagot/', '1 NAME Pierre Louis /Nodel/']); assert.match(g, /\/Nodel\/\n2 TYPE BIRTH\n2 GIVN Pierre Louis\n2 SURN Nodel\n2 SOUR/); assert.doesNotMatch(g, /nom naissance/);
});
