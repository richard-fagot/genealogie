import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ouvrirArbre, PROJET } from '../../../commun/base.js';
import * as M from '../../memoire/contrat.js';
import * as V from '../../validation/contrat.js';
import { lister } from '../../audit/contrat.js';
import * as C from '../contrat.js';
import { OUVERTS, ouvrirSites } from './sites-essai.js';

const ICI = dirname(fileURLToPath(import.meta.url)), neuf = () => { const p = mkdtempSync(join(tmpdir(), 'col-')); return ouvrirSites(Object.assign(ouvrirArbre('essai', p), { parent: p }), [OUVERTS, ['AD59', 'AD80', 'Agatha']], [SITES, ['AD59']]); };
const SITES = '| Nord (AD59), nord.fr | x | ASSISTÉ | 3 vues par jour |\n| Aveyron (AD12), aveyron.fr | x | MANUEL | |';
/** Un mariage auquel rien ne manque. */
const marier = (x) => ({ type: 'mariage', lieu: 'Fictimude', ...x, donnees: [0, 1].map((de) => ({ de, nature: 'MARIAGE', date: x.date, passage: x.texte.split(' ')[0] })) });
const page = (x = {}) => ({ registre: { site: 'AD59', commune: 'Fictimude', cote: 'C', type: 'mariages' }, vue: { numero: 4 }, actes: [marier({ date: '1729', texte: 'Pierre et Marie', zone: [0, 0, 50, 20], mentions: [{ role: 'epoux', nom: 'Verdagh', prenoms: 'Pierre' }, { role: 'epouse', prenoms: 'Marie' }] })], ...x });
const fini = (p) => new Promise((r) => p.on('exit', (code, signal) => r(signal ?? code)));

test('la limite de la mission est refusée par la commande, et ne se rallonge pas en reprenant le site', async () => {
  const a = neuf(), o = { source: SITES, pause: 0 }; assert.throws(() => C.prendre(a, 'AD59', 'x', SITES, 'dix'), /nombre/);
  assert.equal(C.prendre(a, 'AD59', 'x', SITES, 2).reste, 2); assert.equal(await C.ouvrirPage(a, 'AD59', 'x', 'p1', o), 1); assert.equal(await C.ouvrirPage(a, 'AD59', 'x', 'p2', o), 0);
  C.prendre(a, 'AD59', 'x', SITES, 9); await assert.rejects(C.ouvrirPage(a, 'AD59', 'x', 'p3', o), /mission atteinte/);
  C.rendre(a, 'AD59', 'x', SITES); assert.equal(C.prendre(a, 'AD59', 'y', SITES, 2).reste, 1, 'la limite du site l’emporte');
});
test('un dépôt dit de quelle page il parle, avant et après écriture', async () => {
  const a = neuf(); C.prendre(a, 'AD59', 'x', OUVERTS); const { nom } = await C.deposer(a, page(), 'x'), attendu = { agent: 'x', commune: 'Fictimude', cote: 'C', vue: 4, actes: 1 };
  assert.deepEqual(C.pageDeposee(a, nom), attendu); await C.vider(a); assert.deepEqual(C.pageDeposee(a, nom), attendu); const [l] = lister([a]).lignes; assert.deepEqual([l.auteur, l.contexte, l.agent], ['Claude', 'agent de recherche', 'x']); assert.match(l.action, /^Dépôt d’un agent écrit \(1 acte relevé\)/); assert.equal(C.pageDeposee(a, 'inconnu.json'), null);
});
test('un acte déjà transcrit, relu : son texte ne bouge pas, la seconde lecture est gardée une fois dans l’audit', async () => {
  const a = neuf(), autre = (texte) => { const p = page(); p.actes[0].texte = texte; return p; }; C.prendre(a, 'AD59', 'x', OUVERTS); await C.deposer(a, page(), 'x'); await C.vider(a);
  await C.deposer(a, autre('Pierre et Marianne'), 'x'); await C.vider(a); assert.equal(M.lireActe(a, 1).texte, 'Pierre et Marie');
  const l = lister([a], { texte: 'marianne' }).lignes; assert.equal(l.length, 1); assert.match(l[0].action, /seconde transcription gardée/); assert.deepEqual([l[0].auteur, l[0].agent], ['Claude', 'x']); assert.equal(lister([a]).lignes.length, 2, 'une ligne par dépôt');
});
test('un accord de l’utilisateur ajoute des pages à la réservation, et finit avec elle', async () => {
  const a = neuf(), o = { source: SITES, pause: 0 }; C.prendre(a, 'AD59', 'x', SITES);
  let n = 0; await assert.rejects(async () => { for (;;) { await C.ouvrirPage(a, 'AD59', 'x', `a${n}`, o); n++; } }, /limite atteinte/);
  C.rendre(a, 'AD59', 'x', SITES); assert.throws(() => C.prendre(a, 'AD59', 'x', SITES, undefined, 'oui'), /accord/);
  assert.equal(C.prendre(a, 'AD59', 'x', SITES, undefined, 1).reste, 1);
  await C.ouvrirPage(a, 'AD59', 'x', 'plus', o); await assert.rejects(C.ouvrirPage(a, 'AD59', 'x', 'trop', o), /limite atteinte/);
  C.rendre(a, 'AD59', 'x', SITES); assert.ok(C.prendre(a, 'AD59', 'x', SITES).reste <= 0);
});
test('un agent par site, dans le mode et la limite de docs/sites.md', async () => {
  const a = neuf(), o = { source: SITES, pause: 60 };
  assert.equal(C.prendre(a, 'AD59', 'x', SITES).reste, 3); assert.equal(C.prendre(a, 'nord.fr', 'x', SITES).code, 'AD59');
  assert.throws(() => C.prendre(a, 'AD59', 'y', SITES), /déjà pris par x/); assert.throws(() => C.prendre(a, 'AD12', 'y', SITES), /MANUEL/); assert.throws(() => C.prendre(a, 'Autre', 'y', SITES), /absent/); assert.throws(() => C.rendre(a, 'AD59', 'y', SITES), /tenu par x/);
  await assert.rejects(C.ouvrirPage(a, 'AD59', 'y', 'p1', o), /prends d'abord/);
  assert.equal(await C.ouvrirPage(a, 'AD59', 'x', 'p1', o), 2); const t = Date.now(); assert.equal(await C.ouvrirPage(a, 'AD59', 'x', 'p2', o), 1); assert.ok(Date.now() - t >= 45, 'pause respectée');
  await assert.rejects(C.ouvrirPage(a, 'AD59', 'x', 'p1', o), /déjà ouverte/); await C.ouvrirPage(a, 'AD59', 'x', 'p3', o);
  C.rendre(a, 'AD59', 'x', SITES); C.prendre(a, 'AD59', 'y', SITES); await assert.rejects(C.ouvrirPage(a, 'AD59', 'y', 'p4', o), /limite atteinte/, 'la limite suit le site, pas l\'agent');
});
test('deux arbres, un seul compteur : même réservation, même limite du jour', async () => {
  const a = neuf(), b = ouvrirArbre('voisin', a.parent), o = { source: SITES, pause: 0 };
  C.prendre(a, 'AD59', 'x', SITES); assert.throws(() => C.prendre(b, 'AD59', 'y', SITES), /déjà pris par x/, 'un agent par site, tous arbres confondus');
  await C.ouvrirPage(a, 'AD59', 'x', 'p1', o); await C.ouvrirPage(a, 'AD59', 'x', 'p2', o); assert.deepEqual(C.sitesPris(b).map((s) => s.agent), ['x']); C.rendre(a, 'AD59', 'x', SITES);
  assert.equal(C.prendre(b, 'AD59', 'y', SITES).reste, 1); await assert.rejects(C.ouvrirPage(b, 'AD59', 'y', 'p1', o), /déjà ouverte/); await C.ouvrirPage(b, 'AD59', 'y', 'p3', o); await assert.rejects(C.ouvrirPage(b, 'AD59', 'y', 'p4', o), /limite atteinte/);
  await C.deposer(b, page(), 'y', { source: SITES }); assert.deepEqual([C.etatFile(a).attente, C.etatFile(b).attente], [0, 1], 'la file, elle, reste propre à chaque arbre');
});
test('un dépôt fautif est refusé tout de suite, avec sa raison', async () => {
  const a = neuf(); C.prendre(a, 'AD59', 'x', OUVERTS); const non = (d, m) => assert.rejects(C.deposer(a, d, 'x'), m);
  await assert.rejects(C.deposer(a, page(), 'y'), /prends d'abord/); await non(page({ extra: 1 }), /Clés inconnues/); await non(page({ vue: { numero: 4 }, actes: [{ type: 'mariage', zone: [0, 0, 9, 9] }] }), /sans texte/);
  await non(page({ actes: [{ type: 'mariage', texte: 'x' }] }), /zone/); await non(page({ actes: [{ ...page().actes[0], zone: [90, 0, 20, 9] }] }), /Zone attendue/); await non(page({ registre: { site: 'AD59', commune: 'H' } }), /cote/); await non(page({ actes: [{ id: 99, zone: [0, 0, 9, 9] }] }), /inconnu/);
  assert.equal(C.etatFile(a).attente, 0); assert.equal(M.compter(a).actes, 0);
  await C.deposer(a, { site: 'AD59', recherche: { nom: 'Verdagh', lieu: 'Fictimude', issue: 'incomplet', sans_personne: 'essai' } }, 'x'); assert.equal((await C.vider(a)).faits, 1, 'une recherche sans registre se note');
});
test('une réponse oubliée est refusée à l’agent, qui a encore la page sous les yeux ; rien n’entre dans la file', async () => {
  const a = neuf(), p = page(); C.prendre(a, 'AD59', 'x', OUVERTS); p.actes[0].donnees.pop(); await assert.rejects(C.deposer(a, p, 'x'), /Lecture incomplète : Marie : mariage/); assert.equal(C.etatFile(a).attente, 0);
  await C.deposer(a, { ...p, actes: [{ ...p.actes[0], donnees: [...p.actes[0].donnees, { de: 1, nature: 'MARIAGE', statut: 'illisible', motif: 'Encre passée' }] }] }, 'x'); await C.vider(a); assert.equal(M.lireActe(a, 1).mentions.length, 2);
});
test('une recherche déposée peut dire quel acte de qui elle visait', async () => {
  const a = neuf(); C.prendre(a, 'AD59', 'x', OUVERTS); const { id } = V.proposer(a, { nom: 'Verdagh', prenoms: 'Pierre', sexe: 'M' }), r = { nom: 'Verdagh', lieu: 'Fictimude', issue: 'lacune' }, pour = (element, individu = id.slice(0, 8)) => ({ ...r, pour: [{ individu, element }] });
  await assert.rejects(C.deposer(a, page({ recherche: pour('bateme') }), 'x'), /Élément inconnu : « bateme »/); await assert.rejects(C.deposer(a, page({ recherche: pour('mariage', 'ffffffff') }), 'x'), /Aucun individu/);
  assert.equal(C.etatFile(a).attente, 0); await C.deposer(a, page({ recherche: pour('mariage') }), 'x'); assert.deepEqual(await C.vider(a), { faits: 1, dejaLus: 0, refuses: 0 });
  assert.deepEqual(V.recherchesDe(a, id).map((x) => x.elements), [['mariage']]);
});
test('rejouer une page ne double rien et n\'écrase rien ; l\'image suit', async () => {
  const a = neuf(), f = join(a.dossier, 'p.png'); await sharp({ create: { width: 30, height: 30, channels: 3, background: 'white' } }).png().toFile(f); C.prendre(a, 'AD59', 'x', OUVERTS);
  const r = M.enregistrerRegistre(a, { site: 'AD59', commune: 'Fictimude', cote: 'C', type: 'mariages, relus par l’utilisateur' }), v = (await M.enregistrerVue(a, { registre: r, numero: 4, releve: 'complet', note: 'ancienne' })).id;
  await C.deposer(a, page({ vue: { numero: 4, releve: 'partiel', note: 'neuve', fichier: f }, recherche: { nom: 'Verdagh', lieu: 'Fictimude', issue: 'trouve', sans_personne: 'essai' } }), 'x'); await C.deposer(a, page(), 'x'); await C.deposer(a, page(), 'x');
  const l = []; assert.deepEqual(await C.vider(a, (t) => l.push(t)), { faits: 2, dejaLus: 1, refuses: 0 }); assert.match(l[1], /déjà connus A1/);
  assert.equal(M.compter(a).actes, 1); const x = M.lireVue(a, v); assert.equal(x.releve, 'complet'); assert.equal(x.note, 'ancienne ; neuve'); assert.ok(existsSync(join(a.dossier, x.image))); assert.equal(readdirSync(join(a.dossier, 'file/images')).length, 0);
  assert.equal(M.lireActe(a, 1).vues[0].registre, 'mariages, relus par l’utilisateur');
  const acte = marier({ date: '1730', texte: 'Autre', zone: [50, 0, 50, 20], mentions: [{ role: 'epoux', nom: 'Tormelle', prenoms: 'Jean' }, { role: 'epouse', prenoms: 'Anne' }] }); await assert.rejects(C.deposer(a, { vue: { id: 99 }, actes: [acte] }, 'relecteur', { local: true }), /image est gardée/);
  await C.deposer(a, { vue: { id: v }, actes: [acte] }, 'relecteur', { local: true }); await C.vider(a); assert.deepEqual(M.lireActe(a, 2).vues.map((y) => y.id), [v]);
});
test('un fichier abîmé est mis à part, la file continue ; un seul écrivain', async () => {
  const a = neuf(); C.prendre(a, 'AD59', 'x', OUVERTS); await C.deposer(a, page(), 'x'); writeFileSync(join(a.dossier, 'file/attente/0-abime.json'), '{');
  const r = await C.vider(a); assert.deepEqual([r.faits, r.refuses], [1, 1]); assert.equal(C.etatFile(a).refuses.length, 1);
  const liberer = C.verrouiller(a); assert.throws(() => C.verrouiller(a), /tourne déjà/); liberer(); writeFileSync(join(a.dossier, 'file/ecrivain.lock'), '999999999'); C.verrouiller(a)();
});
test('trois agents, 300 pages, l\'écrivain tué deux fois : rien de perdu, rien en double', { timeout: 120000 }, async (t) => {
  const a = neuf(), gen = () => spawn(process.execPath, ['--input-type=module', '-e', `import {ouvrirArbre} from '${PROJET}/commun/base.js'; import {veiller} from '${PROJET}/modules/collecte/contrat.js'; await veiller(ouvrirArbre('essai','${a.parent}'),()=>{},{pas:20})`], { stdio: 'inherit' });
  const agents = Promise.all(['AD59', 'AD80', 'Agatha'].map((s) => fini(spawn(process.execPath, [join(ICI, 'agent.js'), a.parent, s, '100'], { stdio: 'inherit' }))));
  for (let k = 0; k < 2; k++) { const e = gen(); await new Promise((r) => setTimeout(r, 1500)); e.kill('SIGKILL'); assert.equal(await fini(e), 'SIGKILL'); }
  const e = gen(); t.after(() => e.kill('SIGKILL')); assert.deepEqual(await agents, [0, 0, 0]); while (C.etatFile(a).attente) await new Promise((r) => setTimeout(r, 50)); e.kill('SIGTERM'); assert.equal(await fini(e), 0);
  assert.equal(C.etatFile(a).refuses.length, 0); const c = M.compter(a); assert.deepEqual([c.actes, c.vues], [300, 300]);
});
test('un site n’est ouvert à Claude que par l’accord de l’utilisateur, qui se retire', () => {
  const p = mkdtempSync(join(tmpdir(), 'col-')), a = ouvrirArbre('essai', p), b = ouvrirArbre('autre', p);
  assert.throws(() => C.prendre(a, 'AD59', 'x', SITES), /pas ouvert à Claude/); C.accorder(a, 'AD59', true, SITES); assert.equal(C.prendre(b, 'AD59', 'x', SITES).code, 'AD59', 'l’accord vaut pour tous les arbres');
  C.rendre(a, 'AD59', 'x', SITES); C.accorder(a, 'AD59', false, SITES); assert.throws(() => C.prendre(a, 'AD59', 'x', SITES), /pas ouvert à Claude/);
});
test('autoriser : jamais hors d’un vrai terminal', async () => { await assert.rejects(C.commandes.autoriser.faire(neuf(), {}, ['AD31']), /propre terminal/); });
test('des vues ouvertes à la suite se comptent, et un saut remet à un', async () => {
  const a = neuf(), o = { source: OUVERTS, pause: 0 }; C.prendre(a, 'AD59', 'x', OUVERTS); const ouvrir = async (...l) => { for (const n of l) await C.ouvrirPage(a, 'AD59', 'x', `5 Mi 12, vue ${n}`, o); return C.vuesDeSuite(a, 'AD59', 'x', OUVERTS); };
  assert.equal(await ouvrir(10, 11, 12, 13, 14), 5); assert.equal(await ouvrir(80), 1); await C.ouvrirPage(a, 'AD59', 'x', '5 Mi 99, vue 81', o); assert.equal(C.vuesDeSuite(a, 'AD59', 'x', OUVERTS), 1);
});
test('même cote, autre registre : l’agent le sait dès le dépôt, puis tranche', async () => {
  const a = neuf(), R = page().registre; await C.prendre(a, 'AD59', 'x', SITES); const poser = async (registre) => { await C.deposer(a, page({ registre, actes: [], vue: { numero: 4, note: 'survolée' } }), 'x', { source: SITES }); return C.vider(a); };
  await poser(R); await assert.rejects(poser({ ...R, type: 'naissances' }), /à trancher : R1/); assert.equal(C.etatFile(a).attente, 0);
  assert.equal((await poser({ ...R, type: 'naissances', distinct_de: [1] })).refuses, 0); assert.deepEqual([M.compter(a).registres, M.compter(a).vues], [2, 2]);
  assert.equal((await poser({ ...R, type: 'actes divers', id: 1 })).refuses, 0); assert.equal(M.compter(a).registres, 2); assert.equal(M.etatRegistre(a, 1).registre.type, 'mariages');
});
