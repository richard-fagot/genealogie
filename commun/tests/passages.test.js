import test from 'node:test';
import assert from 'node:assert/strict';
import { datesDe } from '../passages.js';

test('dates complètes d’un texte : en lettres, en chiffres, avec leur place', () => {
  const lire = (t) => datesDe(t).map((x) => x.date);
  assert.deepEqual(lire('Le six mars mil neuf cent soixante-dix-sept à dix-sept heures. Dressé le sept mars mil neuf cent soixante dix sept à dix heures'), ['6 mars 1977', '7 mars 1977']);
  assert.deepEqual(lire('décédée le vingt octobre mil neuf cent dix-sept, d’autre part'), ['20 octobre 1917']);
  assert.deepEqual(lire('né le quatre janvier mil huit cent quatre-vingt seize'), ['4 janvier 1896']);
  assert.deepEqual(lire('le vingt et un mars mil huit cent quatre-vingts ; le trente et unième jour'), ['21 mars 1880']);
  assert.deepEqual(lire('Le vingt-quatrième jour du mois de 9bre de l’an 1712, le premier mai 1701 et le 1er juin 1702'), ['24 novembre 1712', '1 mai 1701', '1 juin 1702']);
  assert.deepEqual(lire('le dix sept mai mille sept cens douze'), ['17 mai 1712']); assert.deepEqual(lire('Loi du quinze décembre mil neuf vingt trois'), [], 'un mot manque : aucune date plutôt qu’une fausse');
  assert.deepEqual(lire('le 06/03/1977'), ['6 mars 1977']);
  assert.deepEqual(lire('le douze février à midi, le vingt-huit janvier dernier, en mars 1850, âgé de vingt ans'), [], 'une date incomplète ne se devine pas');
  const t = 'Né, le trois mai  mil huit cent un.', [x] = datesDe(t); assert.equal(t.slice(x.debut, x.fin), 'trois mai  mil huit cent un');
});
