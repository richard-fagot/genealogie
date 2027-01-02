import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import * as M from '../contrat.js';
import { controlerRegistres, situerRegistres } from '../interne/registres.js';

const neuf = () => { const d = mkdtempSync(join(tmpdir(), 'reg-')); return Object.assign(ouvrirArbre('essai', d), { parent: d }); };
const url = 'https://exemple.org/recherche', N = { site: 'Paris', commune: 'Paris 9e', type: 'naissances', cote: 'V4E 1', debut: 1880, fin: 1880, url }, T = { ...N, type: 'tables', cote: 'V11E 2', debut: 1873, fin: 1882 };
const lire = (a, id) => M.etatRegistre(a, id).registre;

test('la même adresse web pour deux cotes : deux registres, rien d’écrasé ni de mélangé', async () => {
  for (const completer of [undefined, true]) {
    const a = neuf(), n = M.enregistrerRegistre(a, { ...N, completer }), t = M.enregistrerRegistre(a, { ...T, completer }); assert.notEqual(n, t);
    assert.deepEqual([lire(a, n).cote, lire(a, n).type, lire(a, t).cote], ['V4E 1', 'naissances', 'V11E 2']);
    const [v, w] = [(await M.enregistrerVue(a, { registre: n, numero: 12 })).id, (await M.enregistrerVue(a, { registre: t, numero: 12 })).id]; assert.notEqual(v, w);
  }
});
test('même site et même cote, écrite autrement : complété, jamais remplacé ; avec son id : corrigé', () => {
  const a = neuf(), id = M.enregistrerRegistre(a, { ...N, note: 'page 3 abîmée' });
  assert.equal(M.enregistrerRegistre(a, { site: 'paris', commune: 'Paris 9e', type: 'naissance', cote: 'v4e1', url: 'https://exemple.org/autre', departement: 'Paris', note: 'relié à l’envers', reserve: 1 }), id);
  const g = lire(a, id); assert.deepEqual([g.cote, g.type, g.url, g.departement, g.note, g.reserve], ['V4E 1', 'naissances', url, 'Paris', 'page 3 abîmée ; relié à l’envers', 1]);
  assert.match([M.commandes.registre.faire(a, { ...N, url: 'https://exemple.org/x' })].flat().join(' '), /inchangé : url/);
  M.enregistrerRegistre(a, { id, type: 'naissances, copie', departement: 'Seine' }); assert.deepEqual([lire(a, id).type, lire(a, id).departement, lire(a, id).cote], ['naissances, copie', 'Seine', 'V4E 1']);
  assert.notEqual(M.enregistrerRegistre(a, { ...N, cote: 'V4E 1 2' }), M.enregistrerRegistre(a, { ...N, cote: 'V4E 12' }));
});
test('même cote et reste contradictoire : refusé sans rien écrire, puis tranché dans les deux sens', () => {
  for (const x of [{ type: 'mariages' }, { commune: 'Lille' }, { debut: 1901, fin: 1902 }]) {
    const a = neuf(), id = M.enregistrerRegistre(a, N), autre = { ...N, ...x }; assert.throws(() => M.enregistrerRegistre(a, autre), /à trancher : R1 .*distinct_de/); assert.equal(M.compter(a).registres, 1);
    assert.equal(M.enregistrerRegistre(a, { ...autre, id, completer: true }), id); assert.equal(lire(a, id).type, 'naissances');
    const deux = M.enregistrerRegistre(a, { ...autre, distinct_de: [id] }); assert.notEqual(deux, id);
    // Redit ou non, le second dépôt retrouve le même.
    assert.equal(M.enregistrerRegistre(a, { ...autre, distinct_de: [id] }), deux); assert.equal(M.enregistrerRegistre(a, autre), deux); assert.equal(M.enregistrerRegistre(a, N), id);
  }
  const a = neuf(); M.enregistrerRegistre(a, N); assert.equal(M.enregistrerRegistre(a, { ...N, type: 'mariages', si_doute: 'autre' }), 2);
});
test('sans cote : reconnu par site, commune, type et années ; l’un des deux sans cote : à trancher', () => {
  const a = neuf(), { cote, ...sans } = N, id = M.enregistrerRegistre(a, sans);
  assert.equal(M.enregistrerRegistre(a, { ...sans, url: 'https://exemple.org/x' }), id); assert.notEqual(M.enregistrerRegistre(a, { ...sans, debut: 1881, fin: 1881 }), id);
  assert.throws(() => M.enregistrerRegistre(a, N), /sans cote/); assert.equal(M.enregistrerRegistre(a, { ...N, id, completer: true }), id); assert.equal(lire(a, id).cote, cote);
});
test('une vue notée deux fois est complétée ; avec son id, corrigée', async () => {
  const a = neuf(), registre = M.enregistrerRegistre(a, N), { id } = await M.enregistrerVue(a, { registre, numero: 1, note: 'Roux en marge', releve: 'complet', date_debut: '1880' });
  await M.enregistrerVue(a, { registre, numero: 1, note: 'floue', releve: 'partiel', date_debut: '1879', reserve: 1 }); const v = M.lireVue(a, id);
  assert.deepEqual([v.note, v.releve, v.date_debut, v.reserve], ['Roux en marge ; floue', 'complet', '1880', 1]);
  await M.enregistrerVue(a, { id, date_debut: '1879' }); assert.equal(M.lireVue(a, id).date_debut, '1879');
});
test('migration : liste ce qui manque, sauvegarde, remplit le vide seulement, garde les numéros', async () => {
  const a = neuf(), P = (x) => a.db.prepare('INSERT INTO registres(site,commune,commune_plat,type,cote,debut,fin) VALUES(?,?,?,?,?,?,?)').run(x.site, x.commune, x.commune.toLowerCase(), x.type, x.cote ?? null, 1880, 1880);
  // Une base d'avant : même cote deux fois, une cote manquante, deux communes de même nom.
  for (const x of [{ ...N }, { ...N, type: 'mariages' }, { site: 'AD59', commune: 'Fictiflers', type: 'deces' }, { site: 'AD80', commune: 'Fictiflers', type: 'deces', cote: '2E' }]) P(x);
  const r = controlerRegistres(a); assert.deepEqual([r.total, r.sansCote.length, r.memeCote.length, r.lieux.map((x) => x.registres)], [4, 1, 1, [[1, 2], [3], [4]]]);
  const d = join(a.parent, 's'); await assert.rejects(situerRegistres(a, [{ commune: 'Lille', pays: 'France' }], d), /Aucun registre/); await assert.rejects(situerRegistres(a, [{ commune: 'Fictiflers', departement: 'Nord' }, { site: 'AD80', commune: 'Fictiflers', departement: 'Somme' }], d), /deux fois/); assert.ok(!existsSync(d));
  M.enregistrerRegistre(a, { id: 4, departement: 'Somme' });
  const fait = await situerRegistres(a, [{ site: 'Paris', commune: 'Paris 9e', pays: 'France', region: 'Île-de-France', departement: 'Paris' }, { site: 'AD80', commune: 'Fictiflers', pays: 'France', region: null, departement: 'Faux' }], d);
  assert.ok(existsSync(fait.archive)); assert.equal(fait.completes, 3); assert.deepEqual([1, 2, 4].map((n) => lire(a, n).departement), ['Paris', 'Paris', 'Somme']); assert.equal(lire(a, 4).region, null);
  assert.equal(M.compter(a).registres, 4); assert.equal((await situerRegistres(a, [{ site: 'Paris', commune: 'Paris 9e', pays: 'Autre' }], d)).archive, null);
});
