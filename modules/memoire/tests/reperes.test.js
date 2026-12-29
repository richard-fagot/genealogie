import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut, enregistrerReperes, enregistrerVue, lireReperes, situer } from '../contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';

const enregistrerActe = sansPorte(poserBrut);

test('un passage se place par sa ligne, et se coupe en fin de ligne', () => {
  const t = 'aaaaaaaaaa bbbbbbbbb cccccccccc', blocs = [{ vue: 1, zone: [10, 20, 50, 30], lignes: ['aaaa', 'bbbb', ['cccc', 0, 50]] }];
  assert.deepEqual(situer(t, blocs, 0, 5), [{ vue: 1, zone: [10, 20, 25, 10] }]);
  const deux = situer(t, blocs, 5, 15); assert.deepEqual(deux.map((z) => z.zone[1]), [20, 30]); assert.equal(deux[1].zone[0], 10);
  assert.deepEqual(situer(t, blocs, 21, 31), [{ vue: 1, zone: [10, 40, 25, 10] }]); assert.deepEqual(situer(t, [], 0, 5), []);
  assert.equal(situer(t, [{ ...blocs[0], lignes: ['aaaa', 'disparu', 'cccc'] }], 11, 20)[0].zone[1], 30, 'une ligne corrigée garde sa place');
});
test('repères refusés s\'ils ne tiennent ni au texte ni à l\'image', async () => {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'rep-'))), v = (await enregistrerVue(a, { url: 'https://exemple.org/1' })).id, { id } = enregistrerActe(a, { type: 'naissance', sans_localisation: 'essai', texte: 'Un acte', vues: [v], mentions: [] }), b = { vue: v, zone: [0, 0, 10, 10], lignes: ['Un'] };
  assert.deepEqual(enregistrerReperes(a, { acte: id, blocs: [b] }), { lignes: 1 }); enregistrerReperes(a, { acte: id, passages: { 'acte/date': ['acte'] } }); assert.equal(lireReperes(a, id).blocs.length, 1);
  assert.throws(() => enregistrerReperes(a, { acte: id, blocs: [{ ...b, lignes: ['Deux'] }] }), /absent de la transcription/); assert.throws(() => enregistrerReperes(a, { acte: id, blocs: [{ ...b, zone: [95, 0, 10, 10] }] }), /hors de l'image/); assert.throws(() => enregistrerReperes(a, { acte: id, blocs: [{ ...b, vue: 99 }] }), /pas une vue/);
});
