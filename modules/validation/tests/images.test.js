import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ouvrirArbre } from '../../../commun/base.js';
import * as Brut from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../contrat.js';

const M = { ...Brut, enregistrerActe: sansPorte(Brut.enregistrerActe) };

let n = 0;
async function jeu() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'img-'))), depot = join(a.dossier, 'depot'); mkdirSync(join(depot, 'recherches'), { recursive: true });
  const registre = M.enregistrerRegistre(a, { site: 'AD59', commune: 'Fictiflers', type: 'naissances', cote: 'C', debut: 1870, fin: 1880 });
  const page = async (numero, nom, x = {}) => {
    const f = join(a.dossier, `${numero}.png`); await sharp({ create: { width: 20 + ++n, height: 20, channels: 3, background: 'white' } }).png().toFile(f);
    const v = (await M.enregistrerVue(a, { registre, numero, fichier: f, releve: 'complet', ...x })).id, acte = M.enregistrerActe(a, { type: 'naissance', texte: `Pierre ${nom}`, lecture: 'complete', vues: [v], zones: { [v]: [0, 0, 100, 50] }, mentions: [{ role: 'enfant', nom, prenoms: 'Pierre' }] });
    return { v, f, acte };
  };
  return { a, depot, page };
}
const proposer = (a, x, nom, plus = {}) => V.proposer(a, { nom, prenoms: 'Pierre', sexe: 'M', mentions: [{ id: x.acte.mentions[0], confiance: 'prouve' }], ...plus });

test('l\'image d\'un candidat reste ; une page étrangère et complète part, avec son double du dépôt', async () => {
  const { a, depot, page } = await jeu(), sien = await page(1, 'Bagot'), autre = await page(2, 'Roux'), inacheve = await page(3, 'Tavel', { releve: 'partiel' }); proposer(a, sien, 'Bagot');
  copyFileSync(autre.f, join(depot, 'b.png')); copyFileSync(autre.f, join(depot, 'recherches', 'b.png'));
  const vue = join(a.dossier, M.lireVue(a, autre.v).image), e = V.etatImages(a); assert.deepEqual(e.map((x) => [x.famille, x.manque.length]), [[true, 0], [false, 0], [false, 1]]);
  const liste = await V.purgerImages(a, { depot }); assert.deepEqual(liste.images.map((x) => x.id), [autre.v]); assert.ok(liste.images[0].double); assert.ok(existsSync(vue), 'sans confirmer, rien ne bouge');
  const fait = await V.purgerImages(a, { depot, confirmer: true, archives: join(a.dossier, '..', 'archives') }); assert.ok(existsSync(fait.archive)); assert.ok(fait.octets > 0);
  assert.ok(!existsSync(vue)); assert.ok(!existsSync(join(depot, 'b.png'))); assert.ok(existsSync(join(depot, 'recherches', 'b.png')), 'le dépôt de l’utilisateur reste intact');
  assert.equal(M.lireActe(a, autre.acte.id).texte, 'Pierre Roux'); assert.match(M.localiser(M.lireActe(a, autre.acte.id).vues[0]), /AD59 › Fictiflers › naissances 1870-1880 › cote C › vue 2 › en haut/); assert.equal(V.etatImages(a).length, 2);
  for (const [v, m] of [[sien.v, /personne de l'arbre/], [inacheve.v, /tous les actes/]]) await assert.rejects(V.purgerImages(a, { vues: [v], confirmer: true, depot }), m);
});
test('patronyme de l\'arbre, ou nom de naissance : la page attend qu\'on revérifie le lien', async () => {
  const { a, page, depot } = await jeu(), sien = await page(1, 'Bagot'), doute = await page(2, 'Noddel');
  proposer(a, sien, 'Bagot', { faits: [{ type: 'NOM_NAISSANCE', valeur: 'Nodel', confiance: 'prouve', sources: [sien.acte.id] }] });
  assert.deepEqual(V.etatImages(a)[1].noms, ['Nodel']);
  const { a: b, page: p } = await jeu(); proposer(b, await p(1, 'Verdagh'), 'Verdagh'); await p(2, 'Vertach'); await p(3, 'Vertdach'); await p(4, 'Vissiaen'); assert.deepEqual(V.etatImages(b).slice(1).map((e) => e.noms), [['Verdagh'], ['Verdagh'], []], 'graphies flamandes');
  proposer(b, await p(5, 'Ravelaere'), 'Ravelaere'); await p(6, 'Rabelaere'); assert.deepEqual(V.etatImages(b).at(-1).noms, ['Ravelaere']); assert.equal((await V.purgerImages(a, { depot })).images.length, 0); assert.equal((await V.purgerImages(a, { depot, vues: [doute.v] })).images.length, 1);
});
