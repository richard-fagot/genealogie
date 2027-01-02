import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ouvrirArbre } from '../../../commun/base.js';
import * as Brut from '../contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { direZone, englober } from '../interne/localisation.js';

const M = { ...Brut, enregistrerActe: sansPorte(Brut.enregistrerActe) };

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'loc-')));
const registre = (a, x = {}) => M.enregistrerRegistre(a, { site: 'Agatha', commune: 'Fictidorp', type: 'mariages', debut: 1720, fin: 1774, cote: 'C1', ...x });

test('un acte se retrouve sans adresse web ni image', async () => {
  const a = neuf(), v = (await M.enregistrerVue(a, { registre: registre(a), numero: 35, url: 'https://agatha.arch.be/fr/data/images/513/513_1/0_0632_r' })).id;
  const { id } = M.enregistrerActe(a, { type: 'mariage', texte: 'x', vues: [v], zones: { [v]: [2, 77, 37, 13] } });
  assert.equal(M.localiser(M.lireActe(a, id).vues[0]), 'Agatha › Fictidorp › mariages 1720-1774 › cote C1 › vue 35 (image 0_0632_r) › en bas à gauche'); assert.deepEqual(M.nonLocalises(a), []);
  assert.match(M.commandes.chercher.faire(a, { lieu: 'fictidorp' })[1], /cote C1 › vue 35/);
});
test('nouvel acte refusé sans zone, sans cote ou sans numéro ; une raison écrite l\'excuse', async () => {
  const a = neuf(), v = (await M.enregistrerVue(a, { registre: registre(a), numero: 1 })).id, nu = (await M.enregistrerVue(a, { url: 'https://exemple.org' })).id;
  assert.throws(() => M.enregistrerActe(a, { type: 'deces', vues: [v] }), /il manque zone/); assert.throws(() => M.enregistrerActe(a, { type: 'deces', vues: [nu], zones: { [nu]: [0, 0, 100, 100] } }), /site, cote, numéro de vue/);
  assert.throws(() => M.enregistrerActe(a, { type: 'deces', vues: [v], zones: { [v]: [50, 0, 60, 10] } }), /Zone attendue/);
  const { id } = M.enregistrerActe(a, { type: 'tombe', vues: [nu], sans_localisation: 'photographie de l’utilisateur' }); assert.deepEqual(M.nonLocalises(a), []); assert.equal(M.lireActe(a, id).sans_localisation, 'photographie de l’utilisateur');
  M.enregistrerActe(a, { id, sans_localisation: '' }); assert.deepEqual(M.nonLocalises(a)[0].manque, ['site', 'cote', 'numéro de vue', 'zone']);
  assert.equal(M.compter(a).actes, 1, 'un refus n\'écrit rien');
});
test('sans zone donnée, celle des lignes placées', async () => {
  const a = neuf(), v = (await M.enregistrerVue(a, { registre: registre(a), numero: 1 })).id, { id } = M.enregistrerActe(a, { type: 'deces', texte: 'un deux', vues: [v], sans_localisation: 'ancien' });
  M.enregistrerReperes(a, { acte: id, blocs: [{ vue: v, zone: [10, 10, 20, 5], lignes: ['un'] }, { vue: v, zone: [40, 30, 20, 5], lignes: ['deux'] }] }); assert.deepEqual(M.lireActe(a, id).vues[0].zone, [10, 10, 50, 25]);
  assert.equal(englober([]), null); assert.deepEqual([[0, 0, 100, 100], [60, 5, 30, 10], [40, 45, 20, 10], [0, 80, 100, 10]].map(direZone), ['page entière', 'en haut à droite', 'au milieu', 'en bas']);
});
test('une vue survolée se retrouve par sa note', async () => {
  const a = neuf(); await M.enregistrerVue(a, { registre: registre(a), numero: 7, note: 'Nalbert, Tormelle, Ghoorde' });
  const r = M.chercher(a, { nom: 'tormelle' }); assert.equal(r.total, 0); assert.match(r.vues[0].lieu, /vue 7/); assert.equal(M.chercher(a, { nom: 'tormelle', lieu: 'Fictikerke' }).vues.length, 0); assert.equal(M.chercher(a, { nom: 'ormelle' }).vues.length, 0);
});
test('retirer une image garde le texte, et le fichier s\'il sert encore', async () => {
  const a = neuf(), f = join(a.dossier, 'p.png'); await sharp({ create: { width: 60, height: 60, channels: 3, background: 'white' } }).png().toFile(f);
  const r = registre(a), [v, w] = [(await M.enregistrerVue(a, { registre: r, numero: 1, fichier: f })).id, (await M.enregistrerVue(a, { registre: r, numero: 2, fichier: f })).id], { id } = M.enregistrerActe(a, { type: 'deces', texte: 'Jean', vues: [v], zones: { [v]: [0, 0, 50, 50] } });
  await M.decouperActe(a, id, v, [0, 0, 50, 50]); const image = join(a.dossier, M.lireVue(a, v).image), coupe = join(a.dossier, M.lireActe(a, id).vues[0].recadrage);
  assert.ok(M.retirerImage(a, v) > 0); assert.ok(existsSync(image)); assert.ok(!existsSync(coupe)); assert.equal(M.lireActe(a, id).texte, 'Jean'); assert.deepEqual(M.lireActe(a, id).vues[0].zone, [0, 0, 50, 50]);
  M.retirerImage(a, w); assert.ok(!existsSync(image)); assert.equal(M.retirerImage(a, w), 0); assert.equal(M.vuesAvecImage(a).length, 0);
});
