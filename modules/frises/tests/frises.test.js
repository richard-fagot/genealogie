import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { lireFrises, frisesDe, regimesDe, scriptFrise } from '../contrat.js';

test('fichiers livrés : complets, datés, sciences hors des fiches', () => {
  const f = lireFrises();
  assert.deepEqual(f.map((x) => x.id), ['belgique', 'france', 'italie', 'pologne', 'sciences']);
  for (const { regimes } of f) regimes.forEach((r, i) => { assert.ok(r.source && (r.min != null || r.max != null)); if (i) assert.ok(r.min >= regimes[i - 1].max - 366, `${r.nom} commence après ${regimes[i - 1].nom}`); });
  assert.ok(f.every((x) => x.evenements.every((e) => Number.isFinite(e.min) && [1, 2, 3].includes(e.importance))));
  assert.deepEqual(f.filter((x) => x.generale).map((x) => x.id), ['sciences']);
});
test('un ancêtre ayant vécu en Italie a la France et l\'Italie', () => {
  const f = lireFrises();
  assert.deepEqual(frisesDe(f, ['Turin (Italie)', 'Nice']), ['france', 'italie']);
  assert.deepEqual(frisesDe(f, ['Fictiflers (Somme)']), ['france']);
  assert.deepEqual(frisesDe(f, ['Fictidorp (Furnes, Belgique)']), ['france', 'belgique']);
});
test('ajouter un pays = ajouter un fichier ; un événement sans source est refusé', () => {
  const d = mkdtempSync(join(tmpdir(), 'fr-')), e = { date: 'vers 1845', titre: 'T', categorie: 'c', importance: 1, source: 's' };
  writeFileSync(join(d, 'suisse.json'), JSON.stringify({ nom: 'Suisse', reperes: ['suisse'], evenements: [e] }));
  assert.equal(lireFrises(d)[0].evenements[0].approx, true);
  writeFileSync(join(d, 'suisse.json'), JSON.stringify({ nom: 'Suisse', evenements: [{ ...e, source: '' }] }));
  assert.throws(() => lireFrises(d), /sans source/);
});
test('régimes : les pays où l’on a vécu, la France seulement si un lieu n’est pas ailleurs', () => {
  const f = lireFrises(); assert.deepEqual([['Fictidorp (Furnes, Belgique)'], ['Fictidorp (Furnes, Belgique)', 'Dunkerque'], ['Imielno (Pologne)'], []].map((l) => regimesDe(f, l)), [['belgique'], ['belgique', 'france'], ['pologne'], ['france']]);
  const d = mkdtempSync(join(tmpdir(), 'fr-')); writeFileSync(join(d, 'x.json'), JSON.stringify({ nom: 'X', reperes: ['x'], regimes: [{ debut: '1800', nom: 'R' }], evenements: [] })); assert.throws(() => lireFrises(d), /sans source/);
});
test('frise : deux étiquettes ne se touchent jamais, rien ne sort du cadre', () => {
  const window = {}; vm.runInNewContext(scriptFrise(), { window }); let graine = 7; const hasard = () => (graine = graine * 16807 % 2147483647) / 2147483647, AN = 365.2425, periode = { min: -40000, max: -40000 + 90 * AN };
  const un = () => { const min = periode.min + hasard() * 88 * AN; return { min, max: min + (hasard() < .3 ? hasard() * 8 * AN : 0), approx: hasard() < .2, titre: ['Mariage', 'Première Guerre mondiale', 'École laïque et obligatoire', 'Ordonnance de Villers-Cotterêts'][Math.floor(hasard() * 4)] }; };
  for (let k = 0; k < 40; k++) {
    const { hauteur, elements } = window.rangerFrise({ periode, regimes: [[{ min: null, max: periode.min + 9000, titre: 'Royaume' }, { min: periode.min + 9000, max: null, titre: 'République' }]], histoire: Array.from({ length: 12 }, un), vie: { min: periode.min + 10 * AN, max: periode.min + 80 * AN, titre: 'Jean, 70 ans' }, faits: Array.from({ length: 8 }, un), enfants: Array.from({ length: 9 }, un), lieux: Array.from({ length: 5 }, un) });
    const l = elements.filter((e) => e.genre !== 'annee'); assert.ok(l.every((e) => e.x >= 0 && e.x + e.l <= 960.01 && e.y + e.h <= hauteur));
    for (const [i, a] of l.entries()) for (const b of l.slice(i + 1)) assert.ok(a.x + a.l <= b.x + .01 || b.x + b.l <= a.x + .01 || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.lignes} touche ${b.lignes}`);
  }
});
