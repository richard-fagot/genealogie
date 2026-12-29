import test from 'node:test';
import assert from 'node:assert/strict';
import { suivre } from '../reflux.js';

const T = 'Le trois mai est née\nZoé, fille de Jean Roux, maçon, et de Marie Tavel.';
const voir = (neuf, passage, texte = T) => { const d = texte.indexOf(passage), r = suivre(texte, neuf)(d, d + passage.length); return r && [neuf.slice(r.debut, r.fin), r.change]; };
test('un passage corrigé est retrouvé et dit changé ; les autres suivent sans bouger', () => {
  const neuf = T.replace('trois mai', 'treize mai'); assert.deepEqual(voir(neuf, 'trois mai'), ['treize mai', true]); assert.deepEqual(voir(neuf, 'Jean Roux'), ['Jean Roux', false]); assert.deepEqual(voir(neuf, 'Marie Tavel'), ['Marie Tavel', false]);
});
test('accent, majuscule, ponctuation ou retour à la ligne : rien n’a changé', () => { const neuf = T.replace('maçon,', 'macon ;').replace('née\nZoé', 'Née Zoé').replace('Jean', 'jean'); for (const p of ['Jean Roux', 'maçon', 'née\nZoé']) assert.equal(voir(neuf, p)[1], false, p); });
test('mots ajoutés ailleurs, dans le passage, ou passage effacé', () => {
  assert.deepEqual(voir(`En marge : reconnue. ${T}`, 'Jean Roux'), ['Jean Roux', false]); assert.deepEqual(voir(T.replace('Jean Roux', 'Jean Marie Roux'), 'Jean Roux'), ['Jean Marie Roux', true]); assert.equal(voir(T.replace('maçon, ', ''), 'maçon'), null); assert.equal(suivre('', 'x')(0, 0), null);
});
