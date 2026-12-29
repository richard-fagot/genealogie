import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { declarer } from '../../validation/contrat.js';
import * as I from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => { const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'ind-'))); return { a, zoe: declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' }), luc: declarer(a, { origine: 'famille:2', nom: 'Roux', prenoms: 'Luc', sexe: 'M' }) }; };
test('noter, corriger, effacer et remettre un indice, sur la bonne personne', () => {
  const { a, zoe, luc } = neuf(), id = I.inscrire(a, { individu: zoe, texte: ' Décédée en 1926 ? ', temoin: 'tante Odile' });
  assert.deepEqual(I.lister(a, zoe).map((x) => [x.texte, x.temoin, x.issue]), [['Décédée en 1926 ?', 'tante Odile', null]]); assert.deepEqual(I.lister(a, luc), []);
  assert.match(I.commandes.bilan.faire(a), /n° 1 Zoé ROUX \(\w{8}\) : « Décédée en 1926 \? », d’après tante Odile/);
  assert.throws(() => I.inscrire(a, { id, individu: luc, texte: 'x' }), /inconnu/); assert.throws(() => I.effacer(a, id, { individu: luc }), /inconnu/);
  I.effacer(a, id); assert.deepEqual(I.lister(a), []); assert.match(I.commandes.bilan.faire(a), /Aucun/); I.effacer(a, id, { efface: false }); assert.equal(I.lister(a).length, 1);
  assert.throws(() => I.inscrire(a, { individu: zoe, texte: '  ' }), /Écris/); assert.throws(() => I.inscrire(a, { individu: zoe, texte: 'x'.repeat(4001) }), /4000/); assert.throws(() => I.inscrire(a, { individu: 'ffff', texte: 'x' }), /Aucun individu/);
});
test('confirmer ou démentir demande un acte ; un texte changé redevient à exploiter, pas un témoin changé', () => {
  const { a, zoe } = neuf(), n = enregistrerActe(a, { type: 'deces', date: '1926', texte: 'x' }).id, id = I.inscrire(a, { individu: zoe, texte: 'Décédée en 1926' }), lu = () => I.lister(a, zoe)[0];
  assert.throws(() => I.suivre(a, id, { issue: 'confirme', suite: 'Oui' }), /acte/); assert.throws(() => I.suivre(a, id, { issue: 'confirme', suite: 'Oui', actes: [99] }), /A99/); assert.throws(() => I.suivre(a, id, { issue: 'peut-être', suite: 'x' }), /Issue/); assert.throws(() => I.suivre(a, id, { issue: 'introuvable' }), /Explique/);
  I.suivre(a, id, { issue: 'confirme', suite: 'Décès du 3 mai.', actes: [n] }); assert.deepEqual([lu().issue, lu().suite, lu().actes], ['confirme', 'Décès du 3 mai.', [n]]); assert.match(I.commandes.bilan.faire(a), /Aucun/);
  I.inscrire(a, { id, individu: zoe, texte: 'Décédée en 1926', temoin: 'Odile' }); assert.equal(lu().issue, 'confirme');
  I.inscrire(a, { id, individu: zoe, texte: 'Décédée en 1927', temoin: 'Odile' }); assert.deepEqual([lu().issue, lu().suite, lu().actes], [null, null, []]);
});
