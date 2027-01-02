import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET } from '../base.js';
import { SEANCE, resumer } from '../seance.js';

const b = (module, ...lignes) => ({ arbre: 'un', module, lignes });
test('séance : chaque module annoncé a un bilan', async () => {
  for (const m of SEANCE) { const f = join(PROJET, 'modules', m, 'contrat.js'); assert.ok(existsSync(f), m); assert.equal(typeof (await import(f)).commandes.bilan?.faire, 'function', m); }
});
test('séance : un bilan vide se tait, un bilan court passe entier, un long est coupé et dit où lire la suite', () => {
  assert.equal(resumer(['un'], [b('avis', 'Aucun avis.'), b('report', 'Report : rien ne manque.'), b('entourage', 'Entourage : tout est relevé et exploité.')]), '== un : rien en attente');
  const t = resumer(['un'], [b('avis', 'Aucun avis.'), b('actions', 'RÉPONSE 3'), b('report', '1', '2', '3')], 2);
  assert.equal(t, '== un :\n[actions]\nRÉPONSE 3\n[report]\n1\n2\n… 1 de plus : ./gen --arbre un report bilan');
  assert.match(resumer(['un'], [b('actions', 'Aucune réponse.', 'À FAIRE 2')]), /À FAIRE 2/, 'une première ligne vide ne cache pas la suite');
});
test('séance : sans arbre, rien à faire ici', () => assert.match(resumer([], []), /^Aucun arbre ici/));
