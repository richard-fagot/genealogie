import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as M from '../contrat.js';

async function monde() {
  const parent = mkdtempSync(join(tmpdir(), 'dep-')), a = ouvrirArbre('essai', parent), g = { site: 'X', commune: 'Valfictif', type: 'état civil', cote: '1E3' };
  const r = M.enregistrerRegistre(a, { ...g, debut: 1840, fin: 1840 }), s = M.enregistrerRegistre(a, { ...g, debut: 1841, fin: 1841, distinct_de: [r] }), v = [];
  for (const registre of [r, s]) for (const numero of [6, 7]) v.push((await M.enregistrerVue(a, { registre, numero })).id);
  const acte = (nom, vues) => sansPorte(M.enregistrerActe)(a, { type: 'naissance', date: '3 mai 1841', texte: nom, vues, zones: Object.fromEntries(vues.map((n) => [n, [1, 2, 30, n]])), mentions: [{ role: 'enfant', nom, prenoms: 'Luc' }] }).id;
  const etat = () => JSON.stringify(['actes_vues', 'actes_zones'].map((t) => a.db.prepare(`SELECT * FROM ${t} ORDER BY acte_id,vue_id`).all()));
  return { a, v, x: acte('Bagot', [v[0], v[1]]), y: acte('Lemel', [v[0]]), etat, dossier: join(parent, 's') };
}
const vues = (a, id) => a.db.prepare('SELECT v.vue_id v,z.zone z FROM actes_vues v LEFT JOIN actes_zones z ON z.acte_id=v.acte_id AND z.vue_id=v.vue_id WHERE v.acte_id=? ORDER BY 1').all(id).map((l) => [l.v, l.z]);

test('l’acte change de page avec sa zone, les autres actes et pages restent, une archive est faite avant', async () => {
  const { a, v, x, y, dossier } = await monde(), avantY = vues(a, y), r = await M.deplacerActes(a, [{ acte: x, de: v[0], vers: v[2] }, { acte: x, de: v[1], vers: v[3] }], dossier);
  assert.equal(r.deplaces, 2); assert.ok(existsSync(r.archive));
  assert.deepEqual(vues(a, x), [[v[2], `[1,2,30,${v[0]}]`], [v[3], `[1,2,30,${v[1]}]`]]); assert.deepEqual(vues(a, y), avantY);
  assert.equal(M.lireActe(a, x).texte, 'Bagot'); assert.equal(M.compter(a).actes, 2);
});
test('une ligne refusée : rien n’est écrit, pas même les lignes justes', async () => {
  const { a, v, x, y, etat, dossier } = await monde(), avant = etat(), bon = { acte: y, de: v[0], vers: v[2] };
  for (const [faux, dit] of [[{ acte: x, de: v[2], vers: v[3] }, /n'est pas sur/], [{ acte: x, de: v[0], vers: 99 }, /inconnue/], [{ acte: x, de: v[0], vers: v[1] }, /déjà sur/], [bon, /deux fois/]]) {
    await assert.rejects(M.deplacerActes(a, [bon, faux], dossier), dit); assert.equal(etat(), avant);
  }
  await assert.rejects(M.deplacerActes(a, [], dossier), /Attendu/);
});
test('recadrage, signature ou repères pris dans l’ancienne image : refusé', async () => {
  const pose = { recadrage: (a, x, v) => a.db.prepare('UPDATE actes_vues SET recadrage=? WHERE acte_id=? AND vue_id=?').run('images/r.jpg', x, v),
    signature: (a, x, v) => a.db.prepare("INSERT INTO signatures(acte_id,vue_id,zone,image,confiance,raison) VALUES(?,?,'[1,1,2,2]','images/s.jpg','possible','essai')").run(x, v),
    repères: (a, x, v) => a.db.prepare('INSERT INTO actes_reperes(acte_id,blocs,passages) VALUES(?,?,?)').run(x, JSON.stringify([{ vue: v, zone: [1, 1, 2, 2], lignes: ['Bagot'] }]), '{}') };
  for (const [mot, poser] of Object.entries(pose)) {
    const { a, v, x, etat, dossier } = await monde(); poser(a, x, v[0]); const avant = etat();
    await assert.rejects(M.deplacerActes(a, [{ acte: x, de: v[0], vers: v[2] }], dossier), new RegExp(mot)); assert.equal(etat(), avant);
  }
});
