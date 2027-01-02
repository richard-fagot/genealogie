import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, truncateSync, statSync, readdirSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import * as Brut from '../contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { parLaPorte } from '../../../commun/porte.js';

const M = { ...Brut, enregistrerActe: sansPorte(Brut.enregistrerActe) };

const neuf = () => { const d = mkdtempSync(join(tmpdir(), 'gen-')); return { d, a: ouvrirArbre('essai', d) }; };
const image = (f, w = 40, h = 30, c = '#a00') => sharp({ create: { width: w, height: h, channels: 3, background: c } }).jpeg().toFile(f);

test('un acte lu partiellement est retrouvé sans accent, par le son et par le texte', () => {
  const { a } = neuf();
  M.enregistrerActe(a, { type: 'naissance', date: '12 mai 1843', lieu: 'Valfictif', lecture: 'partielle', texte: 'par devant nous… Lefèvre, cultivateur', doutes: 'prénom illisible', mentions: [{ role: 'enfant', nom: 'Lefèvre' }] });
  M.enregistrerActe(a, { type: 'deces', date: '1850', lieu: 'Valfictif', texte: 'Témoin : Hélène Bœuf' });
  for (const q of [{ nom: 'lefevre' }, { nom: 'Lefebvre' }, { texte: 'cultivateur' }, { nom: 'lefevre', de: 1840, a: 1845, lieu: 'valfictif' }]) assert.equal(M.chercher(a, q).total, 1, JSON.stringify(q));
  assert.equal(M.chercher(a, { nom: 'boeuf', prenom: 'helene' }).total, 1);
  assert.equal(M.chercher(a, { nom: 'lefevre', de: 1844 }).total, 0);
  assert.equal(M.lireActe(a, 1).doutes, 'prénom illisible');
});
test('compléter un acte garde ses mentions ; le relever deux fois est signalé', async () => {
  const { a } = neuf();
  const r = M.enregistrerRegistre(a, { commune: 'Valfictif', cote: '1E3', url: 'https://x/1' });
  assert.equal(M.enregistrerRegistre(a, { commune: 'Valfictif', cote: '1E3', url: 'https://x/1' }), r);
  const v = (await M.enregistrerVue(a, { registre: r, numero: 5, date_debut: 'mai 1843' })).id;
  const acte = { type: 'naissance', sans_localisation: 'essai', vues: [v], mentions: [{ nom: 'Roux', prenoms: 'Jean' }] };
  const { id, mentions } = M.enregistrerActe(a, acte);
  assert.throws(() => M.enregistrerActe(a, acte), /déjà relevé/);
  M.enregistrerActe(a, { id, texte: 'suite', lecture: 'complete', mentions: [{ id: mentions[0], metier: 'meunier' }, { nom: 'Tavel' }] });
  assert.equal(M.lireActe(a, id).mentions.length, 2);
  assert.equal(M.chercher(a, { texte: 'meunier' }).total, 1);
  assert.equal(M.etatRegistre(a, r).vues[0].releve, 'partiel');
});
test('une recherche déjà faite est signalée', () => {
  const { a } = neuf();
  M.noterRecherche(a, { nom: 'Lefèvre', lieu: 'Valfictif', type: 'mariage', de: 1840, a: 1850, ou: 'AD31', trouve: false, resultat: 'rien' });
  assert.equal(M.dejaCherche(a, { nom: 'lefebvre', lieu: 'valfictif', de: 1842, a: 1845 })[0].couverte, true);
  assert.equal(M.dejaCherche(a, { nom: 'lefevre', de: 1845, a: 1860 })[0].couverte, false);
  assert.equal(M.dejaCherche(a, { nom: 'lefevre', de: 1851, a: 1860 }).length, 0);
  assert.equal(M.dejaCherche(a, { nom: 'lefevre', lieu: 'Toulouse' }).length, 0);
});
test('tuiles : image entière, tuile manquante refusée ; recadrage', async () => {
  const { a, d } = neuf(), t = join(d, 't'); mkdirSync(t);
  for (const [n, w, h] of [['0_0', 40, 30], ['1_0', 25, 30], ['0_1', 40, 10]]) await image(join(t, `${n}.jpg`), w, h);
  await assert.rejects(M.enregistrerVue(a, { tuiles: t, colonnes: 2, lignes: 2 }), /Tuiles manquantes \(1\) : 1_1/);
  await image(join(t, '1_1.jpg'), 25, 10);
  const { id } = await M.enregistrerVue(a, { tuiles: t, colonnes: 2, lignes: 2 });
  assert.deepEqual([M.lireVue(a, id).largeur, M.lireVue(a, id).hauteur], [65, 40]);
  const ac = M.enregistrerActe(a, { type: 'deces', sans_localisation: 'essai', vues: [id] }).id;
  await M.decouperActe(a, ac, id, [50, 0, 50, 100]);
  assert.match(M.lireActe(a, ac).vues[0].recadrage, /^images\//);
});
test('dépôt : référence, réserve, sans doublon ; image tronquée refusée', async () => {
  const { a, d } = neuf(), dep = join(d, 'depot'); mkdirSync(dep);
  await image(join(dep, 'ad31_valfictif_mariages_1843-1852_v112_reserve.jpg'));
  writeFileSync(join(dep, 'note.txt'), 'Le grand-père Amédée était forgeron');
  await sharp({ create: { width: 300, height: 300, channels: 3, background: '#0a0', noise: { type: 'gaussian', mean: 120, sigma: 50 } } }).jpeg().toFile(join(dep, 'casse.jpg'));
  truncateSync(join(dep, 'casse.jpg'), Math.floor(statSync(join(dep, 'casse.jpg')).size / 2));
  const r = await M.integrerDepot(a, dep);
  assert.equal(r.ajoutes.length, 2); assert.match(r.refuses[0], /casse/);
  assert.equal(M.lireVue(a, 1).reserve, 1);
  assert.equal(M.etatRegistre(a, 1).registre.debut, 1843);
  assert.equal(M.chercher(a, { texte: 'amedee forgeron' }).total, 1);
  assert.equal((await M.integrerDepot(a, dep)).connus, 2);
  assert.equal(M.lireActe(a, M.enregistrerActe(a, { type: 'mariage', sans_localisation: 'essai', vues: [1] }).id).reserve, 1);
});
test('sauvegarde et restauration identiques ; archive abîmée refusée', async () => {
  const { a, d } = neuf(); await image(join(d, 'i.jpg'));
  await M.enregistrerVue(a, { fichier: join(d, 'i.jpg') });
  M.enregistrerActe(a, { type: 'deces', sans_localisation: 'essai', texte: 'Été', vues: [1] });
  const { archive } = await M.sauvegarder(a, join(d, 's')), ailleurs = mkdtempSync(join(tmpdir(), 'gen-'));
  await M.restaurer(archive, ailleurs);
  const b = ouvrirArbre('essai', ailleurs);
  assert.deepEqual(M.lireActe(b, 1), M.lireActe(a, 1));
  const img = M.lireVue(b, 1).image;
  assert.deepEqual(readFileSync(join(b.dossier, img)), readFileSync(join(a.dossier, img)));
  await assert.rejects(M.restaurer(archive, ailleurs), /existe déjà/);
  const octets = readFileSync(archive), i = octets.indexOf(readFileSync(join(a.dossier, img))); octets[i + 50] ^= 255; writeFileSync(archive, octets);
  await assert.rejects(M.restaurer(archive, mkdtempSync(join(tmpdir(), 'gen-'))), /abîmée/);
});
test('issue d\'une recherche : incomplète jamais « déjà faite », remplacement par id, vues non notées signalées', async () => {
  const { a } = neuf(), r = M.enregistrerRegistre(a, { commune: 'Valfictif', type: 'mariages' }), q = { nom: 'Roux', lieu: 'Valfictif', de: 1840, a: 1850 };
  await M.enregistrerVue(a, { registre: r, numero: 1 });
  const id = M.noterRecherche(a, { ...q, issue: 'incomplet', resultat: 'vue 1', registres: [r] });
  assert.equal(M.dejaCherche(a, q)[0].couverte, false); assert.deepEqual(M.registresNonNotes(a), []);
  await M.enregistrerVue(a, { registre: r, numero: 2 });
  assert.equal(M.registresNonNotes(a)[0].nouvelles, 1);
  assert.equal(M.noterRecherche(a, { ...q, id, issue: 'lacune', resultat: 'perdu', registres: [r] }), id);
  assert.deepEqual([M.dejaCherche(a, q)[0].couverte, M.lireRecherches(a).length, M.lireRecherche(a, id).issue, M.registresNonNotes(a).length], [true, 1, 'lacune', 0]);
  assert.throws(() => M.noterRecherche(a, { ...q, resultat: '' }), /Indique issue/);
});
test('signature : recadrée, rattachée à la mention, à décider de nouveau si elle change', async () => {
  const { d, a } = neuf(); await image(join(d, 'v.jpg'), 400, 300);
  const v = (await M.enregistrerVue(a, { fichier: join(d, 'v.jpg') })).id, { id, mentions: [m] } = M.enregistrerActe(a, { type: 'naissance', sans_localisation: 'essai', vues: [v], mentions: [{ nom: 'Roux', role: 'pere' }] }), autre = M.enregistrerActe(a, { type: 'deces', mentions: [{ nom: 'Tavel' }] });
  const s = { acte: id, vue: v, zone: [10, 50, 20, 10], lu: 'Roux', role: 'père', mention: m, confiance: 'prouve', raison: 'Nom lisible.' }, n = await M.enregistrerSignature(a, s), lue = () => M.lireActe(a, id).vues[0].signatures;
  assert.equal(lue().length, 1); assert.equal(lue()[0].mention_id, m); const i = await sharp(join(a.dossier, lue()[0].image)).metadata(); assert.deepEqual([i.width, i.height], [79, 29]);
  M.statuerSignature(a, n, 'valide'); assert.equal(await M.enregistrerSignature(a, s), n); assert.equal(lue()[0].statut, 'valide', 'même contenu : la décision reste');
  await M.enregistrerSignature(a, { id: n, confiance: 'possible' }); assert.equal(lue()[0].statut, 'propose'); assert.equal(lue()[0].lu, 'Roux');
  for (const [x, r] of [[{ mention: autre.mentions[0] }, /autre acte/], [{ raison: '' }, /raison/], [{ zone: [90, 0, 20, 10] }, /Zone/], [{ acte: autre.id }, /pas une vue/]]) await assert.rejects(M.enregistrerSignature(a, { ...s, zone: [1, 1, 5, 5], ...x }), r);
});
test('sauvegarde du jour : une par arbre, seulement s’il a changé ; garde les trois dernières et ce qui est fait à la main', async () => {
  const d = mkdtempSync(join(tmpdir(), 'gen-')), s = join(d, 's'), arbres = join(d, 'arbres'), a = ouvrirArbre('essai', arbres), faire = (jour) => M.sauvegardeDuJour(arbres, s, jour);
  await M.sauvegarder(a, s); const main = readdirSync(s); assert.equal((await faire('2026-01-01')).length, 1); assert.deepEqual(await faire('2026-01-01'), []); assert.deepEqual(await faire('2026-01-02'), [], 'rien de changé');
  for (const j of ['2026-01-03', '2026-01-04', '2026-01-05']) { const f = join(a.dossier, 'note.md'); writeFileSync(f, j); const dans = new Date(Date.now() + 60000); utimesSync(f, dans, dans); assert.equal((await faire(j)).length, 1, j); }
  assert.deepEqual(readdirSync(s).sort(), [...main, 'essai-auto-2026-01-03.tar', 'essai-auto-2026-01-04.tar', 'essai-auto-2026-01-05.tar'].sort());
});
test('reindexer : un nom polonais écrit avec l’ancienne règle se retrouve, et rien de lu ne change', () => {
  const { a } = neuf(), { id } = M.enregistrerActe(a, { type: 'naissance', sans_localisation: 'essai', date: '1890', texte: 'Michał Wrzołek', mentions: [{ role: 'enfant', nom: 'Wrzołek', prenoms: 'Michał' }] }), avant = JSON.stringify(M.lireActe(a, id)), n = (nom) => M.chercher(a, { nom }).total, refaire = () => parLaPorte(a, () => M.reindexer(a));
  assert.deepEqual(['Wrzolek', 'Wrzołek'].map(n), [1, 1]); parLaPorte(a, () => a.db.exec("UPDATE mentions SET nom_plat='wrzo ek',nom_phon='vrso',prenoms_plat='micha'")); a.db.exec('DELETE FROM actes_fts'); assert.equal(n('Wrzolek'), 0);
  assert.equal(refaire(), 3); assert.deepEqual(['Wrzolek', 'Wrzołek'].map(n), [1, 1]); assert.equal(refaire(), 0);
  const plats = (t) => t.replace(/"(nom|prenoms|lieu)_(plat|phon)":[^,}]*/g, ''); assert.equal(plats(JSON.stringify(M.lireActe(a, id))), plats(avant));
});

test('un acte déjà relevé est reconnu malgré la graphie ; deux actes voisins restent deux', async () => {
  const { a } = neuf(), registre = M.enregistrerRegistre(a, { site: 'AD31', commune: 'Valfictif', cote: '1E3' }), { id: vue } = await M.enregistrerVue(a, { registre, numero: 5 });
  const bapteme = (prenoms, haut, plus = {}) => M.enregistrerActe(a, { type: 'bapteme', date: '3 juin 1766', vues: [vue], zones: { [vue]: [0, haut, 50, 20] }, mentions: [{ role: 'enfant', nom: 'Nodel', prenoms }], ...plus }), deja = (...x) => assert.throws(() => bapteme(...x), /^Error: Acte déjà relevé : A1\./);
  bapteme('Jean Louis', 10); deja('Jean Louis', 12); deja('Louis', 12); deja('Jean Louis', 12, { mentions: [{ role: 'enfant', nom: 'Nodell', prenoms: 'Jean Louis' }] }); deja('Jean Louis', 12, { date: '03/06/1766' });
  assert.ok(bapteme('Jean', 40).id, 'un jumeau, plus bas sur la page'); assert.ok(bapteme('Marie', 12).id, 'un autre enfant'); assert.ok(bapteme('Jean Louis', 70, { mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Paul' }, { role: 'parrain', nom: 'Nodel', prenoms: 'Jean Louis' }] }).id);
  assert.ok(bapteme('Jean Louis', 12, { mentions: [{ role: 'defunt', nom: 'Nodel', prenoms: 'Jean Louis' }] }).id, 'cité ici à un autre titre');
});
