import test from 'node:test';
import assert from 'node:assert/strict';
import { etapes, situer, lieuxInconnus, scriptsCarte } from '../contrat.js';

const A = [50, 2], B = [51, 3], C = [44, 3], S = [{ acte: '1' }], f = (type, date, lieu, x = {}) => ({ type, date, lieu, sources: S, ...x });
const lot = (individus, unions = [], filiations = []) => ({ individus: individus.map((i) => ({ faits: [], ...i })), unions, filiations, lieux: { fictiflers: A, fictidouai: B, 'ailleurs belgique': C, ailleurs: C, 'en mer': 'non situé : inconnu' } });
const suite = (e, id) => e.personnes[id].suite.map((x) => e.lieux[x.l].nom + (x.doute ? '?' : ''));

test('trajet calculé à la main : naissance, métier, mariage, enfant, décès', () => {
  const e = etapes(lot([
    { id: 'm', faits: [f('DECES', '1900', 'Fictiflers'), f('METIER', '1880', 'rue Haute, Fictidouai'), f('NAISSANCE', '1850', 'Fictiflers'), f('RESIDENCE', null, 'Ailleurs')] },
    { id: 'p', faits: [f('NAISSANCE', null, 'Ailleurs'), f('DECES', '1874', 'Fictiflers')] }, { id: 'e', faits: [f('NAISSANCE', '3 mai 1873', 'Ailleurs')] }, { id: 't', faits: [f('NAISSANCE', '1875', 'Fictidouai')] }],
  [{ a: 'p', b: 'm', faits: [f('MARIAGE', '1872', 'Fictidouai')] }],
  [{ enfant: 'e', parent: 'm', role: 'mere', nature: 'biologique' }, { enfant: 'e', parent: 'p', role: 'pere', nature: 'biologique' }, { enfant: 't', parent: 'p', role: 'pere', nature: 'biologique' }]));
  assert.deepEqual(suite(e, 'm'), ['Fictiflers', 'Fictidouai', 'Ailleurs', 'Fictidouai', 'Fictiflers']); assert.equal(e.personnes.m.epars.length, 1, 'sans date : un point, pas de lien');
  // Né sans date : premier quand même. Présence du père à la naissance : probable. Enfant posthume : le père n'y était pas.
  assert.deepEqual(suite(e, 'p'), ['Ailleurs', 'Fictidouai', 'Ailleurs?', 'Fictiflers?']); assert.equal(e.personnes.p.suite[2].f[0].probable, 1);
});
test('même lieu à la suite : une étape ; périodes qui se chevauchent : ordre incertain', () => {
  const e = etapes(lot([{ id: 'x', faits: [f('NAISSANCE', '1850', 'Fictiflers'), f('BAPTEME', '1850', 'Fictiflers'), f('METIER', 'entre 1870 et 1880', 'Fictidouai'), f('RESIDENCE', '1876', 'Fictiflers')] }]));
  assert.deepEqual(suite(e, 'x'), ['Fictiflers', 'Fictidouai', 'Fictiflers?']); assert.equal(e.personnes.x.suite[0].f.length, 2);
});
test('rien pour une personne masquée, un enfant masqué, un fait jugé faux', () => {
  const e = etapes(lot([{ id: 'v', masque: true }, { id: 'm', faits: [f('NAISSANCE', '1850', 'Fictiflers', { sources: [{ acte: '1', verif: 'conteste' }] })] }, { id: 'k', masque: true, faits: [f('NAISSANCE', '1980', 'Fictidouai')] }], [], [{ enfant: 'k', parent: 'm', role: 'mere', nature: 'biologique' }]));
  assert.deepEqual(e, { lieux: [], personnes: {} });
});
test('lieux : la commune après l\'adresse, l\'impossible déclaré, le reste signalé', () => {
  const l = lot([{ id: 'x', faits: [f('DECES', '1878', 'en mer'), f('METIER', '1870', 'Inconnu'), f('METIER', '1871', 'ferme X, Fictidouai')] }]);
  assert.deepEqual(situer(l.lieux, 'ferme X, Fictidouai'), B); assert.equal(situer(l.lieux, 'en mer'), null); assert.deepEqual(lieuxInconnus(l), ['Inconnu']);
});
test('aucun appel à un tiers dans les scripts, hors tuiles', () => {
  const s = scriptsCarte(); assert.deepEqual([...s.keys()], ['carte.js', 'leaflet.js', 'leaflet.css']);
  assert.deepEqual([...new Set([...s.get('carte.js').matchAll(/https?:\/\/[^/'"]+/g)].map((x) => x[0]))], ['https://tile.openstreetmap.org']); assert.doesNotMatch(s.get('carte.js'), /innerHTML/);
});
