import test from 'node:test';
import assert from 'node:assert/strict';
import { datesDe } from '../passages.js';

test('dates complètes d’un texte : en lettres, en chiffres, avec leur place', () => {
  const lire = (t) => datesDe(t).map((x) => x.date);
  assert.deepEqual(lire('Le trois septembre mil neuf cent soixante-dix-neuf à dix-neuf heures. Dressé le quatre septembre mil neuf cent soixante dix neuf à dix heures'), ['3 septembre 1979', '4 septembre 1979']);
  assert.deepEqual(lire('décédée le vingt octobre mil neuf cent dix-sept, d’autre part'), ['20 octobre 1917']);
  assert.deepEqual(lire('né le quatre janvier mil huit cent quatre-vingt seize'), ['4 janvier 1896']);
  assert.deepEqual(lire('le vingt et un mars mil huit cent quatre-vingts ; le trente et unième jour'), ['21 mars 1880']);
  assert.deepEqual(lire('Le vingt-quatrième jour du mois de 9bre de l’an 1712, le premier mai 1701 et le 1er juin 1702'), ['24 novembre 1712', '1 mai 1701', '1 juin 1702']);
  assert.deepEqual(lire('le dix sept mai mille sept cens douze'), ['17 mai 1712']); assert.deepEqual(lire('Loi du quinze décembre mil neuf vingt trois'), [], 'un mot manque : aucune date plutôt qu’une fausse');
  assert.deepEqual(lire('le 03/09/1979'), ['3 septembre 1979']);
  assert.deepEqual(lire('le douze février à midi, le vingt-huit janvier dernier, en mars 1850, âgé de vingt ans'), [], 'une date incomplète ne se devine pas');
  const t = 'Né, le trois mai  mil huit cent un.', [x] = datesDe(t); assert.equal(t.slice(x.debut, x.fin), 'trois mai  mil huit cent un');
});
