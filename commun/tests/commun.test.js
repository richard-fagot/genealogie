import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROJET, dossierDepot, lireReglages, listerArbres, ouvrirArbre, regler } from '../base.js';
import { lireDate, afficherDate, dateGedcom, versISO } from '../dates.js';
import { plat, phonetique, nomAffiche, nomsDe } from '../noms.js';

const b = (t) => { const d = lireDate(t); return [versISO(d.min), versISO(d.max)]; };
test('dates exactes et partielles', () => {
  assert.deepEqual(b('03/09/1979'), ['1979-09-03', '1979-09-03']);
  assert.deepEqual(b('12 mai 1843'), ['1843-05-12', '1843-05-12']);
  assert.deepEqual(b('février 1844'), ['1844-02-01', '1844-02-29']);
  assert.deepEqual(b('1843'), ['1843-01-01', '1843-12-31']);
  assert.throws(() => lireDate('31/02/1843')); assert.throws(() => lireDate('jadis'));
  assert.equal(lireDate(''), null);
});
test('dates approximatives', () => {
  assert.equal(lireDate('avant 1850').min, -Infinity);
  assert.equal(b('avant 1850')[1], '1849-12-31');
  assert.equal(b('après 1850')[0], '1851-01-01');
  assert.deepEqual(b('entre 1840 et mars 1845'), ['1840-01-01', '1845-03-31']);
  assert.equal(lireDate('1920 ?').type, 'vers');
});
test('calendrier républicain', () => {
  assert.equal(b('18 brumaire an VIII')[0], '1799-11-09');
  assert.equal(b('9 thermidor an 2')[0], '1794-07-27');
  assert.equal(b('11 nivôse an XIV')[0], '1806-01-01');
  assert.equal(b('5 jour complémentaire an III')[0], '1795-09-21');
  assert.equal(afficherDate('18 brumaire an VIII'), '9 novembre 1799 (18 brumaire an VIII)');
});
test('GEDCOM', () => {
  assert.deepEqual(dateGedcom('vers 1850'), { date: 'ABT 1850' });
  assert.deepEqual(dateGedcom('entre 1840 et 1845'), { date: 'BET 1840 AND 1845' });
  assert.equal(dateGedcom('brumaire an VIII').date, 'BET 23 OCT 1799 AND 21 NOV 1799');
});
test('noms', () => {
  assert.equal(plat('Lefèvre-Dœuf'), 'lefevre doeuf'); assert.equal(plat('Wrzołek, MICHAŁ'), 'wrzolek michal'); assert.equal(phonetique('Wrzołek'), phonetique('Wrzolek'));
  for (const g of [['Lefèvre', 'Lefebvre', 'Lefaivre', 'LEFEVRE'], ['Bagot', 'Bagault', 'Baggot', 'Bagots'], ['Dupont', 'Dupond'], ['Philippe', 'Filipe']])
    assert.equal(new Set(g.map(phonetique)).size, 1, g.map((n) => `${n}=${phonetique(n)}`).join(' '));
  assert.notEqual(phonetique('Martin'), phonetique('Morin'));
});
test('double nom d\'un enfant reconnu', () => {
  const i = { nom: 'Bagot', prenoms: 'Pierre Louis', sexe: 'M', faits: [{ type: 'NOM_NAISSANCE', valeur: 'Nodel' }] };
  assert.equal(nomAffiche(i), 'Pierre Louis Bagot (né Nodel)'); assert.deepEqual(nomsDe(i), ['Bagot', 'Nodel']);
  assert.equal(nomAffiche({ nom: 'Bagot', prenoms: 'Anne', sexe: 'F', ne: 'Nodel' }), 'Anne Bagot (née Nodel)');
  assert.equal(nomAffiche({ ...i, nom: 'NODEL' }), 'Pierre Louis NODEL', 'même nom : rien à préciser'); assert.equal(nomAffiche({}), '');
});
test('arbres d’un dossier : ceux qui ont une base, sans rien créer ; un dépôt par arbre', () => {
  const d = mkdtempSync(join(tmpdir(), 'arb-')); ouvrirArbre('zoe', d); ouvrirArbre('anne', d); mkdirSync(join(d, 'vide')); mkdirSync(join(d, '.sites'));
  assert.deepEqual(listerArbres(d), ['anne', 'zoe']); assert.deepEqual(readdirSync(d).sort(), ['.sites', 'anne', 'vide', 'zoe']);
  assert.equal(dossierDepot({ nom: 'anne' }, { arbre: 'anne' }), join(PROJET, 'depot')); assert.equal(dossierDepot({ nom: 'zoe' }, { arbre: 'anne' }), join(PROJET, 'depot', 'zoe')); assert.equal(dossierDepot({ nom: 'zoe' }, {}), join(PROJET, 'depot', 'zoe'));
  assert.deepEqual(listerArbres(join(d, 'absent')), []); assert.deepEqual(lireReglages(d), {}); regler({ arbre: 'anne' }, d); assert.deepEqual(regler({ utilisateur: 'Anne' }, d), { arbre: 'anne', utilisateur: 'Anne' });
});
