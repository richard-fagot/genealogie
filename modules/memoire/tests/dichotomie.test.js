import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerRegistre, enregistrerVue, prochaineVue } from '../contrat.js';

const neuf = (x = {}) => { const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'dic-'))); return { a, r: enregistrerRegistre(a, { site: 'X', commune: 'Valfictif', type: 'naissances', debut: 1840, fin: 1849, cote: 'C', ...x }) }; };
const jour = (n) => new Date(Date.UTC(1840, 0, 1) + n * 864e5).toISOString().slice(0, 10), voir = (a, r, numero, d, x = {}) => enregistrerVue(a, { registre: r, numero, date_debut: d, ...x });

test('500 vues : la bonne vue est dans l’intervalle final, en onze ouvertures au plus, six si le registre est régulier, même si les actes sont mal répartis', async () => {
  for (const [nom, allure] of [['régulier', (t) => t], ['tassé au début', (t) => t ** 3], ['tassé à la fin', (t) => t ** (1 / 3)]]) for (const vraie of [2, 77, 250, 431, 499]) {
    const { a, r } = neuf(), date = (v) => Math.floor(3652 * allure((v - 1) / 499)), cible = jour(date(vraie)); let n = 0, p;
    while ((p = prochaineVue(a, r, cible, { de: 1, a: 500 })).etat === 'ouvrir') { assert.ok(++n <= (nom === 'régulier' ? 6 : 11), `${nom}, vue ${vraie} : ${n} ouvertures`); await voir(a, r, p.vue, jour(date(p.vue))); }
    assert.equal(p.etat, 'lire'); assert.ok(p.vues.includes(vraie), `${nom}, vue ${vraie} : ${p.vues}`); a.db.close();
  }
});
test('les vues déjà datées servent de bornes, comme celles que l’agent vient de lire', async () => {
  const { a, r } = neuf(); await voir(a, r, 100, '1843-01-01'); await voir(a, r, 200, '1846-01-01');
  const p = prochaineVue(a, r, '1844-06-01', { de: 1, a: 500 }); assert.deepEqual(p.entre, [100, 200]); assert.ok(p.vue > 135 && p.vue < 160, String(p.vue));
  assert.deepEqual(prochaineVue(a, r, '1844-06-01', { bornes: '150=3 mai 1844; 153=1 août 1844' }), { etat: 'lire', vues: [150, 151, 152, 153], lues: [] });
  assert.throws(() => prochaineVue(a, r, '1848', {}), /Dernière vue inconnue/); assert.throws(() => prochaineVue(a, r, '1844', { bornes: '150 mai' }), /Borne illisible/); assert.throws(() => prochaineVue(a, r, 'blé', { a: 9 }), /illisible/);
});
test('des dates qui reculent arrêtent la dichotomie, une partie donnée la relance', async () => {
  const { a, r } = neuf(); for (const [n, d] of [[10, '1841-01-01'], [90, '1849-01-01'], [110, '1840-03-01'], [190, '1848-01-01']]) await voir(a, r, n, d);
  assert.deepEqual(prochaineVue(a, r, '1845-05-05', { a: 200 }), { etat: 'rupture', parties: [[10, 90], [110, 190]] }); assert.deepEqual(prochaineVue(a, r, '1845-05-05', { de: 101, a: 200 }).entre, [110, 190]);
});
test('un volume relié à rebours se cherche à rebours', async () => {
  const { a, r } = neuf(); for (const [n, d] of [[10, '1849-01-01'], [200, '1845-01-01'], [400, '1841-01-01']]) await voir(a, r, n, d);
  const p = prochaineVue(a, r, '1843-06-01', { a: 500 }); assert.deepEqual(p.entre, [200, 400]); assert.ok(p.vue > 250 && p.vue < 320, String(p.vue)); assert.throws(() => prochaineVue(a, r, '1840-02-01'), /Dernière vue/);
  // Années à rebours, mais chacune dans l'ordre : c'est l'année entière qu'il faut lire.
  assert.deepEqual(prochaineVue(a, r, '1843-06-01', { bornes: '269=3 mars 1844;270=1 mai 1843;272=1 juillet 1843;273=5 mai 1842' }).vues, [269, 270, 271, 272, 273]);
});
test('« absent » seulement quand tout l’intervalle est relevé ; une table ne se cherche pas par date', async () => {
  const { a, r } = neuf(); await voir(a, r, 50, '1844-01-01', { releve: 'complet' }); await voir(a, r, 52, '1844-03-01', { releve: 'complet' });
  assert.deepEqual(prochaineVue(a, r, '1844-02-01').vues, [51]); await voir(a, r, 51, '1844-02-02', { releve: 'complet' }); assert.deepEqual(prochaineVue(a, r, '1844-02-01').vues, []);
  const t = neuf({ type: 'tables décennales' }); assert.throws(() => prochaineVue(t.a, t.r, '1844', { a: 40 }), /pas rangé par date/);
});
