import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { request } from 'node:http';
import { ouvrirArbre } from '../../../commun/base.js';
import sharp from 'sharp';
import { enregistrerActe as poserBrut, enregistrerSignature, enregistrerVue } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { completer, declarer, informations, proposer } from '../../validation/contrat.js';
import { ajouter } from '../../actions/contrat.js';
import { declarer as proposerElement } from '../../avancement/contrat.js';
import { suivre } from '../../indices/contrat.js';
import { lister as journal, oublis } from '../../audit/contrat.js';
import { surveiller as lireDepots } from '../../televersement/contrat.js';
import { lireLot, preparer, servir } from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

async function ouvrir() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'srv-'))), n = enregistrerActe(a, { type: 'naissance', date: '1950', texte: 'x', lecture: 'complete', mentions: [{ nom: 'Roux', role: 'enfant' }] });
  const moi = declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' });
  const p = proposer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', enfants: [{ id: moi, confiance: 'prouve', sources: [n.id] }], faits: [{ type: 'NAISSANCE', date: '1920', confiance: 'prouve', sources: [n.id] }] });
  const s = await servir(a, { port: 0 }), page = await (await fetch(s.adresse)).text(), jeton = page.match(/name="jeton" content="([^"]+)"/)[1];
  const poster = (quoi, x, entetes = {}) => fetch(`${s.adresse}/essai/${quoi}`, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton, ...entetes }, body: JSON.stringify(x) });
  return { a, s, p, moi, acte: n.id, page, poster, lire: async (u) => (await fetch(`${s.adresse}/essai/${u}`)).json() };
}

test('témoigner pour une personne, puis annuler, depuis le site : base, GEDCOM et pages suivent', async () => {
  const { a, s, p, poster, lire, page } = await ouvrir();
  try {
    assert.match(page, /validation\.js/); assert.deepEqual(await lire('file'), [], 'un acte la cite : elle se valide avec lui');
    const c = await lire(`carnet/${p.id}`); assert.equal((await poster('decision', { id: p.id, decision: 'valide', version: c.version })).status, 400, 'il faut dire comment on la connaît');
    const r = await poster('decision', { id: p.id, decision: 'valide', commentaire: 'Mon grand-père.', version: c.version }), x = await r.json();
    assert.equal(r.status, 200); assert.equal(x.carnet.statut, 'valide'); assert.deepEqual(x.file, []);
    assert.match(readFileSync(join(a.dossier, 'arbre.ged'), 'utf8'), /Jean/); assert.equal((await lire('donnees/index')).personnes.find((q) => q.id === p.id).st, 'valide');
    assert.equal((await (await poster('annulation', { id: p.id })).json()).carnet.statut, 'a_valider'); assert.doesNotMatch(readFileSync(join(a.dossier, 'arbre.ged'), 'utf8'), /Jean/);
    const vieux = await poster('decision', { id: p.id, decision: 'valide', version: 'ancienne' }); assert.equal(vieux.status, 409); assert.match((await vieux.json()).erreur, /ont changé/);
  } finally { await s.fermer(); }
});
test('un candidat est dans l\'arbre ; sans acte, il attend un témoignage ; « à revoir » s\'en distingue', async () => {
  const { a, s, p, acte, poster, lire } = await ouvrir();
  try {
    // Comme ./gen : une autre connexion, pour que le site voie le changement.
    const c = proposer(ouvrirArbre('essai', dirname(a.dossier)), { nom: 'Roux', prenoms: 'Luc', sexe: 'M', enfants: [{ id: p.id, confiance: 'possible', sources: ['indice'] }] }), st = async (id) => (await lire('donnees/index')).personnes.find((q) => q.id === id).st;
    assert.equal(await st(c.id), 'sans_acte', 'un indice n’est pas un acte');
    const avec = proposer(ouvrirArbre('essai', dirname(a.dossier)), { nom: 'Tavel', prenoms: 'Eve', sexe: 'F', enfants: [{ id: p.id, confiance: 'possible', sources: [acte] }] });
    assert.equal(await st(avec.id), 'en_cours', 'un acte source du lien suffit'); assert.equal(await st(c.id), 'sans_acte'); assert.deepEqual((await lire('file')).map((x) => [x.id, x.nature]), [[c.id, 'sans_acte']]);
    const r = await (await poster('decision', { id: p.id, decision: 'a_revoir', commentaire: 'chercher', version: (await lire(`carnet/${p.id}`)).version })).json();
    assert.deepEqual(r.file.map((x) => x.id), [c.id]); assert.equal(await st(p.id), 'a_revoir'); assert.equal(await st(c.id), 'sans_acte');
  } finally { await s.fermer(); }
});
test('à faire : liste, réponse, retour en arrière ; jamais dans la version à partager', async () => {
  const { a, s, page, poster, lire } = await ouvrir();
  try {
    assert.match(page, /a-faire\.js/); const id = ajouter(a, { genre: 'repondre', titre: 'Secret de famille ?', lien: 'https://exemple.org/' });
    assert.deepEqual((await lire('a-faire')).map((x) => [x.id, x.etat]), [[id, 'a_faire']]); assert.equal((await poster('action', { id, issue: 'fait' })).status, 400, 'une question demande une réponse');
    assert.equal((await (await poster('action', { id, issue: 'fait', reponse: 'oui' })).json())[0].etat, 'signalee'); assert.equal((await (await poster('action', { id, reprendre: true })).json())[0].etat, 'a_faire');
    assert.equal((await poster('action', { id, issue: 'fait', reponse: 'x' }, { 'x-jeton': 'faux' })).status, 403);
    const { paquets, statiques } = preparer(lireLot(a)); assert.doesNotMatch(JSON.stringify([...paquets]), /Secret de famille/); assert.ok(!statiques.has('a-faire.js')); assert.doesNotMatch(statiques.get('index.html'), /a-faire/);
  } finally { await s.fermer(); }
});
test('une autre page web ne peut ni lire ni décider', async () => {
  const { a, s, p, poster } = await ouvrir();
  try {
    assert.equal((await poster('decision', { id: p.id, decision: 'valide' }, { origin: 'http://ailleurs.example' })).status, 403);
    assert.equal((await poster('decision', { id: p.id, decision: 'valide' }, { 'x-jeton': 'faux' })).status, 403);
    const statut = await new Promise((ok) => request(s.adresse, { headers: { host: 'ailleurs.example' } }, (r) => { r.resume(); ok(r.statusCode); }).end()); assert.equal(statut, 403);
    for (const u of ['images/../../base.sqlite', 'images/%2e%2e%2f%2e%2e%2fbase.sqlite', 'base.sqlite', 'donnees/x']) assert.equal((await fetch(`${s.adresse}/essai/${u}`)).status, 404, u);
    assert.ok(!existsSync(join(a.dossier, 'arbre.ged')));
  } finally { await s.fermer(); }
});
test('signature : sur la fiche de son auteur, acceptée ou écartée depuis le site', async () => {
  const { a, s, poster, lire } = await ouvrir();
  try {
    const b = ouvrirArbre('essai', dirname(a.dossier)), photo = join(a.dossier, 'v.jpg'); await sharp({ create: { width: 400, height: 300, channels: 3, background: '#a00' } }).jpeg().toFile(photo);
    const v = (await enregistrerVue(b, { fichier: photo })).id, x = enregistrerActe(b, { type: 'mariage', sans_localisation: 'essai', date: '1945', texte: 'x', lecture: 'complete', vues: [v], mentions: [{ nom: 'Tavel', role: 'epoux' }] }), nu = enregistrerActe(b, { type: 'deces', date: '1950', texte: 'x', lecture: 'complete' });
    const p = proposer(b, { nom: 'Tavel', prenoms: 'Paul', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', mentions: [{ id: x.mentions[0], confiance: 'prouve' }], faits: [{ type: 'DECES', date: '1950', confiance: 'prouve', sources: [nu.id] }] });
    const base = { acte: x.id, vue: v, lu: 'Tavel', raison: 'Lisible.' }, n = await enregistrerSignature(b, { ...base, zone: [0, 0, 10, 10], mention: x.mentions[0], confiance: 'possible' }); await enregistrerSignature(b, { ...base, zone: [20, 0, 10, 10], lu: 'Maire', confiance: 'probable' });
    const trouver = async (genre, id) => { for (let i = 0; i < 256; i++) { const r = await fetch(`${s.adresse}/essai/donnees/${genre}/${i.toString(16).padStart(2, '0')}`); if (r.ok) { const y = (await r.json())[id]; if (y) return y; } } };
    const fiche = await trouver('fiches', p.id), [q] = fiche.signatures; assert.equal(fiche.signatures.length, 1); assert.deepEqual(fiche.neSigne, null); assert.equal((await fetch(`${s.adresse}/essai/images/${q.image}`)).status, 200);
    assert.deepEqual((await trouver('actes', String(x.id))).signatures.map((y) => y.lu), ['Maire']);
    const l = await lire('signatures'); assert.equal(l.length, 2); assert.equal((await fetch(`${s.adresse}/essai/${l[0].image}`)).status, 200); for (const faux of ['999', 'x']) assert.equal((await fetch(`${s.adresse}/essai/signature/${faux}`)).status, 404); assert.equal(l[0].version, q.version);
    assert.equal((await poster('signature', { id: n, decision: 'valide', version: 'x' })).status, 409); assert.equal((await poster('signature', { id: n, decision: 'valide', version: q.version }, { 'x-jeton': 'faux' })).status, 403);
    assert.equal((await (await poster('signature', { id: n, decision: 'ecarte', version: q.version })).json()).statut, 'ecarte'); assert.deepEqual((await trouver('fiches', p.id)).signatures, []); assert.equal((await lire('signatures')).length, 2);
  } finally { await s.fermer(); }
});
test('vérifier un acte depuis le site : l\'état suit sur la fiche et dans le GEDCOM ; rien ne passe sans le jeton', async () => {
  const { a, s, p, poster, lire, page } = await ouvrir();
  try {
    assert.match(page, /acte\.js/); const [{ id: n }] = await lire('actes'), x = await lire(`acte/${n}`), d = x.groupes.flatMap((g) => g.donnees).find((y) => y.cle.startsWith(`fait/${p.id}`)), corps = { id: n, decisions: [{ cle: d.cle, valeur: d.valeur, decision: 'valide' }] };
    const trouver = async (id) => { for (let i = 0; i < 256; i++) { const r = await fetch(`${s.adresse}/essai/donnees/fiches/${i.toString(16).padStart(2, '0')}`); if (r.ok) { const y = (await r.json())[id]; if (y) return y; } } }, ged = () => readFileSync(join(a.dossier, 'arbre.ged'), 'utf8');
    await poster('decision', { id: p.id, decision: 'valide', commentaire: 'Mon grand-père.', version: (await lire(`carnet/${p.id}`)).version }); assert.match(ged(), /2 DATE 1920[\s\S]*?Non vérifié sur l’acte/); assert.equal((await trouver(p.id)).faits[0].preuve, 'candidat', 'témoigner ne prouve pas');
    assert.equal((await poster('verification', corps, { 'x-jeton': 'faux' })).status, 403); assert.equal((await (await poster('verification', corps)).json()).valides, 1); assert.equal((await trouver(p.id)).faits[0].preuve, 'prouve'); assert.match(ged(), /2 DATE 1920[\s\S]*?3 QUAY 3/);
    corps.decisions[0].decision = 'conteste'; await poster('verification', corps); assert.doesNotMatch(ged(), /1920/, 'une donnée contestée ne sort pas');
    corps.decisions[0].valeur = 'autre'; assert.equal((await poster('verification', corps)).status, 409);
    const c = await (await poster('commentaire', { id: n, texte: 'À relire', debut: 0, extrait: 'x' })).json(); assert.equal(c.commentaires[0].messages[0].transmis, 0); assert.equal((await (await poster('transmission', { id: n })).json()).commentaires[0].messages[0].transmis, 1);
    assert.equal((await fetch(`${s.adresse}/essai/acte/abc`)).status, 400); assert.equal((await fetch(`${s.adresse}/essai/acte/9999`)).status, 400);
  } finally { await s.fermer(); }
});
test('sans validation de l’utilisateur, rien n’est « prouvé » ; l’acte porte la confiance de Claude jusqu’à sa validation', async () => {
  const { a, s, acte, poster, lire } = await ouvrir();
  try {
    const mur = async () => (await lire('donnees/index')).mur.find((x) => x.id === String(acte)), tout = async () => JSON.stringify([...preparer(lireLot(a)).paquets]) + JSON.stringify(await lire(`acte/${acte}`)) + JSON.stringify(await lire('actes')) + readdirSync(join(a.dossier, 'fiches'), { recursive: true }).filter((f) => f.endsWith('.md')).map((f) => readFileSync(join(a.dossier, 'fiches', f), 'utf8')).join('');
    assert.doesNotMatch(await tout(), /"prouve"(?!:)|prouvé/i); assert.deepEqual((await mur()).confiance, { niveau: 'moyenne', motifs: ['image absente'] }); assert.deepEqual((await lire(`acte/${acte}`)).confiance, (await mur()).confiance);
    const x = await lire(`acte/${acte}`); await poster('verification', { id: acte, decisions: x.groupes.flatMap((g) => g.donnees).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' })) });
    const y = await mur(); assert.deepEqual([y.valide, y.confiance], [true, undefined]); assert.match(await tout(), /"preuve":"prouve"/); assert.match(await tout(), /\(prouvé\)/);
  } finally { await s.fermer(); }
});
test('valider un acte depuis le site : la personne entre dans l’arbre, le GEDCOM et les pages ; annuler l’en retire', async () => {
  const { a, s, p, acte, poster, lire } = await ouvrir();
  try {
    const x = await lire(`acte/${acte}`), juger = async (decision) => (await poster('verification', { id: acte, decisions: x.groupes.flatMap((g) => g.donnees).map(({ cle, valeur }) => ({ cle, valeur, decision })) })).json(), st = async () => (await lire('donnees/index')).personnes.find((q) => q.id === p.id).st, ged = () => readFileSync(join(a.dossier, 'arbre.ged'), 'utf8');
    assert.deepEqual(x.portee.place.map((y) => y.id), [p.id]); const r = await juger('valide'); assert.deepEqual(r.change.validees.map((y) => y.id), [p.id]); assert.deepEqual([r.portee.place, r.portee.validees.map((y) => y.id)], [[], [p.id]]);
    assert.equal(await st(), 'valide'); assert.match(ged(), /Jean/); assert.deepEqual((await lire(`carnet/${p.id}`)).parActes, [acte]);
    assert.deepEqual((await juger(null)).change.retirees.map((y) => y.id), [p.id]); assert.equal(await st(), 'a_valider'); assert.doesNotMatch(ged(), /Jean/);
  } finally { await s.fermer(); }
});
test('une fratrie a sa fiche et se cherche, mais ne compte ni dans les chiffres ni sur la carte ; la seconde épouse compte', async () => {
  const { a, s, p, poster } = await ouvrir();
  try {
    const n = enregistrerActe(a, { type: 'naissance', date: '1951', lieu: 'Trifouillis', texte: 'y', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Odilon', role: 'enfant' }] }), base = { avis: 'Sûr.', preuves: 'Acte.' }, m = enregistrerActe(a, { type: 'mariage', date: '1975', texte: 'z', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Odilon', role: 'epoux' }] });
    const frere = proposer(a, { nom: 'Roux', prenoms: 'Odilon', sexe: 'M', ...base, parents: [{ id: p.id, confiance: 'prouve', sources: [n.id] }], faits: [{ type: 'NAISSANCE', date: '1951', lieu: 'Trifouillis', confiance: 'prouve', sources: [n.id] }], mentions: [{ id: n.mentions[0], confiance: 'prouve' }, { id: m.mentions[0], confiance: 'prouve' }] }).id;
    const nora = proposer(a, { nom: 'Brun', prenoms: 'Nora', sexe: 'F', ...base, unions: [{ conjoint: p.id, confiance: 'probable', sources: ['récit'] }] }).id;
    const x = informations(a, n.id); await poster('verification', { id: n.id, decisions: x.groupes.flatMap((g) => g.donnees).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' })) });
    assert.match(readFileSync(join(a.dossier, 'arbre.ged'), 'utf8'), /Odilon/); const lot = lireLot(a), { paquets } = preparer(lot), { personnes, mur, stats } = paquets.get('index'), fiche = (id) => [...paquets].filter(([k]) => k.startsWith('fiches/')).map(([, v]) => v[id]).find(Boolean);
    assert.equal(personnes.find((q) => q.id === frere).f, 1); assert.equal(personnes.find((q) => q.id === nora).f, undefined); assert.ok(fiche(frere)); assert.ok(fiche(p.id).enfants.some((q) => q.id === frere && q.ne.date === '1951'));
    assert.equal(stats.tout.total, personnes.length - 1); assert.doesNotMatch(JSON.stringify([stats, paquets.get('carte')]), new RegExp(`Odilon|Trifouillis|${frere}`)); assert.equal(mur.find((q) => q.id === String(m.id)).f, 1, 'un acte qui ne cite que lui est marqué aussi');
    assert.ok(lot.individus.some((i) => i.id === frere), 'gardé dans le lot, pour la fusion'); assert.equal(preparer(lot, { racine: frere }).paquets.get('index').personnes.find((q) => q.id === frere).f, undefined, 'vu depuis lui, il est direct');
  } finally { await s.fermer(); }
});
test('transmettre un commentaire réveille la relecture ; le site dit où elle en est et se met à jour', async () => {
  const { a, s: premier } = await ouvrir(); await premier.fermer(); const appels = []; let etat = null, rappel, ferme = false;
  const s = await servir(a, { port: 0, relire: ({ fini }) => { rappel = fini; return { prevenir: (n) => { appels.push(n); etat = { etat: 'en_cours' }; }, rattraper: () => appels.push('rattrape'), etat: () => etat, fermer: () => { ferme = true; } }; } });
  try {
    const jeton = (await (await fetch(s.adresse)).text()).match(/name="jeton" content="([^"]+)"/)[1], poster = async (quoi, x) => (await fetch(`${s.adresse}/essai/${quoi}`, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton }, body: JSON.stringify(x) })).json();
    assert.deepEqual(appels, ['rattrape']); assert.equal((await poster('commentaire', { id: 1, texte: 'Relis' })).relecture.etat, 'libre'); assert.deepEqual(appels, ['rattrape'], 'un brouillon ne réveille personne');
    assert.equal((await poster('transmission', { id: 1 })).relecture.etat, 'en_cours'); assert.deepEqual(appels, ['rattrape', 1]);
    enregistrerActe(a, { id: 1, lieu: 'Fictidouai' }); rappel(1); etat = { etat: 'echec', raison: 'panne' }; const y = await (await fetch(`${s.adresse}/essai/acte/1`)).json(); assert.equal(y.acte.lieu, 'Fictidouai'); assert.equal(y.relecture.raison, 'panne');
    await poster('relance', { id: 1 }); assert.equal(appels.length, 3);
  } finally { await s.fermer(); } assert.ok(ferme);
});
test('un acte sans personne de l’arbre montre quand même son image gardée, en local seulement', async () => {
  const { a, s, lire } = await ouvrir();
  try {
    const photo = join(a.dossier, 'page.jpg'); await sharp({ create: { width: 40, height: 30, channels: 3, background: '#987' } }).jpeg().toFile(photo);
    const v = (await enregistrerVue(a, { fichier: photo })).id, n = enregistrerActe(a, { type: 'mariage', sans_localisation: 'essai', date: '1919', texte: 'x', lecture: 'complete', vues: [v], mentions: [{ nom: 'Autre', role: 'epoux' }] }).id;
    const [im] = (await lire(`acte/${n}`)).images; assert.ok(im?.vue); assert.equal((await fetch(`${s.adresse}/essai/images/${im.vue}`)).status, 200);
    assert.ok(![...preparer(lireLot(a)).images.keys()].includes(im.vue), 'jamais dans les images à partager');
  } finally { await s.fermer(); }
});
test('un TIFF nommé « .jpg » s’affiche : copie JPEG de même taille, original intact ; un vrai JPEG part tel quel', async () => {
  const { a, s: autre } = await ouvrir(); await autre.fermer(); const image = (format) => sharp({ create: { width: 90, height: 60, channels: 3, background: '#a00' } }).toFormat(format).toBuffer();
  const poser = async (nom, pixels, date) => { const f = join(a.dossier, nom); writeFileSync(f, pixels); const v = await enregistrerVue(a, { fichier: f }); return enregistrerActe(a, { type: 'mariage', sans_localisation: 'essai', date, texte: date, lecture: 'complete', vues: [v.id], mentions: [{ nom: 'Tavel', role: 'epoux' }] }).id; };
  const tiff = await image('tiff'), jpeg = await image('jpeg'), l = [await poser('t.jpg', tiff, '1801'), await poser('j.jpg', jpeg, '1802')], s = await servir(a, { port: 0 });
  try {
    const prendre = async (n) => { const x = await (await fetch(`${s.adresse}/essai/acte/${n}`)).json(); return Buffer.from(await (await fetch(`${s.adresse}/essai/images/${x.images[0].vue}`)).arrayBuffer()); }, [t, j] = [await prendre(l[0]), await prendre(l[1])], m = await sharp(t).metadata();
    assert.deepEqual([m.format, m.width, m.height], ['jpeg', 90, 60]); assert.ok(j.equals(jpeg));
    const gardes = readdirSync(join(a.dossier, 'images'), { recursive: true }).filter((f) => f.endsWith('.jpg')).map((f) => readFileSync(join(a.dossier, 'images', f))); assert.ok(gardes.some((b) => b.equals(tiff)), 'original intact');
  } finally { await s.fermer(); }
});
test('le mur charge des vignettes, fabriquées une fois et gardées hors des sauvegardes ; l\'image entière reste intacte', async () => {
  const { a, s, moi, lire } = await ouvrir();
  try {
    const b = ouvrirArbre('essai', dirname(a.dossier)), photo = join(a.dossier, 'grand.jpg'); await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#987' } }).jpeg().toFile(photo);
    const v = (await enregistrerVue(b, { fichier: photo })).id, x = enregistrerActe(b, { type: 'mariage', sans_localisation: 'essai', date: '1948', texte: 'x', lecture: 'complete', vues: [v], mentions: [{ nom: 'Roux', prenoms: 'Zoé', role: 'epouse' }] });
    completer(b, { id: moi, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] });
    const image = (await lire('donnees/index')).mur.find((y) => y.id === String(x.id)).image, prendre = async (u) => { const r = await fetch(`${s.adresse}/essai/${u}/${image}`); return { type: r.headers.get('content-type'), ...await sharp(Buffer.from(await r.arrayBuffer())).metadata() }; };
    const [p, q] = await Promise.all([prendre('vignettes'), prendre('vignettes')]); assert.deepEqual([p.type, p.width, q.width], ['image/webp', 608, 608]); assert.equal((await prendre('images')).width, 3000);
    const l = readdirSync(join(a.dossier, 'cache')); assert.equal(l.length, 1, 'ni double, ni reste d’écriture'); assert.match(l[0], /^[0-9a-f]{16}-vignette\.webp$/);
    assert.equal((await fetch(`${s.adresse}/essai/vignettes/inconnue.jpg`)).status, 404);
  } finally { await s.fermer(); }
});
test('indices : notés sur la fiche, corrigés, effacés et remis ; jamais dans les pages à partager', async () => {
  const { a, s, p, acte, page, poster, lire } = await ouvrir(), noter = async (o) => (await poster('indice', { id: p.id, ...o })).json();
  try {
    assert.match(page, /indices\.js/); assert.equal((await fetch(`${s.adresse}/essai/indices.js`)).status, 200); assert.deepEqual(await lire(`indices/${p.id}`), []);
    const [x] = await noter({ texte: 'Décédé à Trifouillis', temoin: 'tante Odile' }); assert.deepEqual([x.texte, x.temoin, x.issue], ['Décédé à Trifouillis', 'tante Odile', null]);
    suivre(a, x.id, { issue: 'confirme', suite: 'Lu.', actes: [acte] }); assert.equal((await lire(`indices/${p.id}`))[0].issue, 'confirme');
    assert.equal((await noter({ indice: x.id, texte: 'Décédé à Trifouillis en 1926', temoin: 'tante Odile' }))[0].issue, null);
    assert.equal((await poster('indice', { id: p.id, texte: ' ' })).status, 400); assert.equal((await poster('indice', { id: p.id, texte: 'x' }, { 'x-jeton': 'faux' })).status, 403); assert.equal((await poster('indice', { id: p.id, indice: 99, texte: 'x' })).status, 400);
    const { statiques, paquets } = preparer(lireLot(a)); assert.ok(!statiques.has('indices.js')); assert.doesNotMatch([...statiques.values()].join() + JSON.stringify([...paquets]), /Trifouillis|Odile|indices\.js/);
    assert.deepEqual(await noter({ indice: x.id, efface: true }), []); assert.equal((await noter({ indice: x.id, efface: false })).length, 1);
  } finally { await s.fermer(); }
});
test('dossiers de recherche : sur la fiche des personnes nommées, dans leur arbre seulement ; jamais dans les pages à partager', async () => {
  const { a, s: seul, p, moi } = await ouvrir(); await seul.fermer();
  const demandes = join(a.dossier, 'recherche/demandes'), ailleurs = join(dirname(a.dossier), 'autre/recherche/demandes'); for (const d of [demandes, ailleurs]) mkdirSync(d, { recursive: true });
  const ecrire = (id, qui, dossier = demandes) => writeFileSync(join(dossier, `${id}-essai.md`), `---\nid: ${id}\npersonnes: [${qui}]   # note\nstatut: en_cours   # note\n---\n\n# Où est parti ${id} ?\n\nSecret de dossier.\n\n![Carte](${id}-carte.svg)\n`);
  ecrire('R001', `${p.id.slice(0, 8)}, 00000000`); ecrire('R002', p.id.slice(0, 8), ailleurs); ecrire('R004', p.id.slice(0, 3));
  for (const f of ['R001-carte.svg', 'R002-carte.svg', 'R001-autre.svg']) writeFileSync(join(/2/.test(f) ? ailleurs : demandes, f), '<svg xmlns="http://www.w3.org/2000/svg"/>'); writeFileSync(join(demandes, 'MODELE.md'), '---\nid: R000\n---\n# x\n');
  const s = await servir(a, { port: 0 }), voir = (u) => fetch(`${s.adresse}/essai/${u}`);
  try {
    assert.match(await (await voir('')).text(), /dossiers\.js/); assert.equal((await voir('dossiers.js')).status, 200);
    assert.deepEqual(await (await voir(`dossiers/${p.id}`)).json(), [{ id: 'R001', statut: 'en_cours', titre: 'Où est parti R001 ?' }], 'ni un autre arbre, ni un identifiant trop court'); assert.deepEqual(await (await voir(`dossiers/${moi}`)).json(), []);
    const x = await (await voir('dossier/R001')).json(); assert.match(x.texte, /Secret de dossier/); assert.deepEqual(x.personnes, [{ id: p.id, nom: 'Jean Roux' }]);
    for (const u of ['dossier/R002', 'dossier/R000', 'dossier/..%2FR001']) assert.equal((await voir(u)).status, 404, u);
    const im = await voir('dossier-image/R001-carte.svg'); assert.equal(im.status, 200); assert.match(im.headers.get('content-type'), /svg/);
    for (const u of ['R002-carte.svg', 'R001-autre.svg', 'R001-essai.md', '..%2Fdemandes%2FR001-carte.svg', '..%2F..%2Fpackage.json']) assert.equal((await voir(`dossier-image/${u}`)).status, 404, u);
    const { statiques, paquets } = preparer(lireLot(a)); assert.ok(!statiques.has('dossiers.js')); assert.doesNotMatch([...statiques.values()].join() + JSON.stringify([...paquets]), /Secret de dossier|dossiers\.js/);
  } finally { await s.fermer(); }
});
test('avancement : l’utilisateur confirme, refuse, déclare et annule depuis la fiche ; jeton exigé ; jamais dans les pages à partager', async () => {
  const { a, s, p, moi, acte, poster, lire, page } = await ouvrir();
  try {
    assert.match(page, /avancement\.js/); const fiche = () => lire(`avancement/${p.id}`), carre = (x, cle) => [...x.classiques, ...x.approfondis].find((c) => c.cle === cle), autre = ouvrirArbre('essai', dirname(a.dossier)), motif = 'Registre secret détruit.';
    let x = await fiche(); assert.deepEqual([carre(x, 'naissance').etat, x.aValider], ['a_chercher', [acte]], 'un acte cité pour la filiation n’est pas le sien'); assert.equal(x.actes[acte].type, 'naissance'); assert.equal(await lire(`avancement/${proposer(autre, { nom: 'Roux', prenoms: 'Frère', parents: [{ id: p.id, role: 'pere', confiance: 'probable', sources: ['x'] }] }).id}`), null, 'fratrie non suivie');
    proposerElement(autre, { individu: p.id, element: 'bapteme', etat: 'introuvable', motif }, 'Claude'); let court = await lire('avancement'); assert.deepEqual([court.propositions.length, court.propositions[0].motif, court.personnes[moi].etat], [1, motif, 'a_valider']);
    const geste = (o, e) => poster('element', { id: p.id, ...o }, e), n = court.propositions[0].id; assert.equal((await geste({ confirmer: n }, { 'x-jeton': 'faux' })).status, 403); assert.equal((await poster('element', { id: moi, confirmer: n })).status, 400, 'la ligne est à quelqu’un d’autre');
    x = await (await geste({ confirmer: n })).json(); assert.deepEqual([carre(x, 'bapteme').etat, carre(x, 'bapteme').couleur], ['introuvable', 'barre']); assert.deepEqual((await lire('avancement')).propositions, []);
    x = await (await geste({ retirer: n })).json(); assert.equal(carre(x, 'bapteme').etat, 'a_chercher'); assert.equal((await geste({ retirer: n })).status, 400);
    assert.equal((await geste({ element: 'deces', etat: 'sans_objet', motif: ' ' })).status, 400); assert.equal((await geste({ element: 'deces', etat: 'attendu', motif: 'x', libelle: 'x' })).status, 400); x = await (await geste({ element: 'sepulture', etat: 'introuvable', motif })).json(); assert.deepEqual([carre(x, 'sepulture').etat, carre(x, 'sepulture').dite.auteur], ['introuvable', 'Utilisateur']);
    const v = await lire('version'); x = await (await geste({ element: 'sepulture', etat: 'a_chercher' })).json(); assert.equal(carre(x, 'sepulture').etat, 'a_chercher'); assert.notEqual(await lire('version'), v, 'l’arbre se relit');
    const i = informations(a, acte); await poster('verification', { id: acte, decisions: i.groupes.flatMap((g) => g.donnees).map((d) => ({ cle: d.cle, valeur: d.valeur, decision: 'valide' })) }); assert.equal(carre(await lire(`avancement/${moi}`), 'naissance').couleur, 'vert', 'le carré suit sans redémarrer');
    const { statiques, paquets } = preparer(lireLot(a)); assert.ok(!statiques.has('avancement.js')); assert.doesNotMatch([...statiques.values()].join() + JSON.stringify([...paquets]), /Registre secret|avancement\.js/);
  } finally { await s.fermer(); }
});
test('entourage : témoins et pistes servis en local, relus après une écriture, absents des pages publiées', async () => {
  const { a, s, p, moi, lire, page } = await ouvrir();
  try {
    assert.match(page, /entourage\.js/); assert.deepEqual((await lire(`entourage/${p.id}`)).autour, []);
    const x = enregistrerActe(a, { type: 'mariage', date: '1945', texte: 'Guy Secretin, frère de l’époux', lecture: 'complete', mentions: [{ role: 'epoux', nom: 'Roux', prenoms: 'Jean' }, { role: 'temoin', nom: 'Roux', prenoms: 'Guy Secretin', note: 'frère de l’époux' }] }); completer(a, { id: p.id, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }); await (await fetch(s.adresse)).text();
    const autre = ouvrirArbre('essai', dirname(a.dossier)); completer(autre, { id: moi, faits: [{ type: 'METIER', valeur: 'couturière', confiance: 'probable', sources: ['x'] }] });
    const r = await lire(`entourage/${p.id}`); assert.deepEqual([r.autour[0].nom, r.autour[0].parente.bref, r.autour[0].mene[0]?.id, r.pistes.pistes[0].force], ['Guy Secretin Roux', 'frère de l’époux', p.id, 'forte']);
    const { statiques, paquets } = preparer(lireLot(a)); assert.ok(!statiques.has('entourage.js')); assert.doesNotMatch([...statiques.values()].join(), /entourage\.js|Peut mener aux parents/); assert.doesNotMatch(JSON.stringify([...paquets]), /"mene"/);
  } finally { await s.fermer(); }
});
test('plusieurs arbres : chacun son adresse, ses décisions et sa relecture ; un inconnu n’est pas créé', async () => {
  const { a, s: seul, p, moi } = await ouvrir(), parent = dirname(a.dossier), b = ouvrirArbre('zz-belle-famille', parent), vus = []; await seul.fermer();
  const luc = proposer(b, { nom: 'Tavel', prenoms: 'Luc', sexe: 'M', avis: 'Sûr.', preuves: 'Récit.' }), n = enregistrerActe(b, { type: 'deces', date: '1930', texte: 'y', lecture: 'complete' }).id, deposes = [ajouter(a, { genre: 'repondre', titre: 'Ici ?' }), ajouter(b, { genre: 'repondre', titre: 'Là ?' })];
  const s = await servir(a, { port: 0, titre: 'Essai', relire: (_o, x) => ({ prevenir: (k) => vus.push(`${x.nom} ${k}`), rattraper: () => vus.push(x.nom), etat: () => null, fermer: () => {} }) });
  try {
    const aller = (u, o) => fetch(`${s.adresse}/${u}`, { redirect: 'manual', ...o }), lire = async (u) => (await aller(u)).json();
    for (const [u, ou] of [['', '/essai/'], ['zz-belle-famille', '/zz-belle-famille/']]) { const r = await aller(u); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), ou); }
    const page = await (await aller('zz-belle-famille/')).text(), jeton = page.match(/name="jeton" content="([^"]+)"/)[1], poster = (u, x) => aller(u, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton }, body: JSON.stringify(x) });
    assert.match(page, /name="arbres" content="essai zz-belle-famille"/); assert.match(page, /arbres\.js/); assert.deepEqual(vus, ['essai', 'zz-belle-famille'], 'les commentaires en attente sont repris dans tous les arbres');
    assert.equal((await lire('essai/donnees/index')).titre, 'Essai'); assert.equal((await lire('zz-belle-famille/donnees/index')).titre, 'Généalogie', 'titre et racine ne valent que pour l’arbre donné');
    assert.deepEqual((await lire('essai/actes')).map((x) => x.personnes), [[moi, p.id]]); assert.deepEqual((await lire('zz-belle-famille/file')).map((x) => x.id), [luc.id]); assert.deepEqual((await lire('zz-belle-famille/a-faire')).map((x) => x.titre), ['Là ?']);
    const version = (await lire(`zz-belle-famille/carnet/${luc.id}`)).version;
    assert.equal((await poster(`essai/decision`, { id: luc.id, decision: 'valide', commentaire: 'Connu.', version })).ok, false, 'une personne d’un autre arbre est inconnue ici');
    assert.equal((await poster('zz-belle-famille/decision', { id: luc.id, decision: 'valide', commentaire: 'Connu.', version })).status, 200); assert.deepEqual(await lire('zz-belle-famille/file'), []); assert.deepEqual(await lire('essai/file'), []);
    assert.ok(existsSync(join(b.dossier, 'arbre.ged'))); assert.ok(!existsSync(join(a.dossier, 'arbre.ged')), 'le GEDCOM de l’autre arbre n’a pas bougé');
    await poster('zz-belle-famille/commentaire', { id: n, texte: 'Relis' }); await poster('zz-belle-famille/transmission', { id: n }); assert.equal(vus.at(-1), `zz-belle-famille ${n}`);
    await poster('zz-belle-famille/action', { id: deposes[1], issue: 'fait', reponse: 'oui' }); assert.equal((await lire('essai/a-faire'))[0].etat, 'a_faire');
    const avant = readdirSync(parent).sort(); for (const u of ['inconnu', 'inconnu/', 'inconnu/file', '..%2fzz-belle-famille/file', 'file']) assert.equal((await aller(u)).status, 404, u);
    assert.equal((await poster('inconnu/decision', { id: p.id, decision: 'valide' })).status, 404); assert.deepEqual(readdirSync(parent).sort(), avant);
    const { statiques, paquets } = preparer(lireLot(a)); assert.ok(!statiques.has('arbres.js')); assert.doesNotMatch([...statiques.values()].join() + JSON.stringify([...paquets]), /name="arbres"|arbres\.js|zz-belle-famille/, 'la version à partager ne cite pas les autres arbres');
  } finally { await s.fermer(); }
});
test('déposer un document : envoyé tel quel, lu à côté, montré sur la fiche ; rien n\'en sort du site local', async () => {
  const { a, s: autre, p } = await ouvrir(); await autre.fermer(); const appels = []; let rappel;
  const s = await servir(a, { port: 0, televerser: ({ fini }) => { rappel = fini; return { reveiller: () => appels.push('reveil'), relancer: (n) => appels.push(`relance ${n}`), etat: () => 'en_cours', fermer: () => appels.push('fermé') }; } });
  try {
    const page = await (await fetch(s.adresse)).text(), jeton = page.match(/name="jeton" content="([^"]+)"/)[1], photo = await sharp({ create: { width: 60, height: 40, channels: 3, background: '#a51' } }).jpeg().toBuffer(); assert.match(page, /televersement\.js/);
    const envoyer = (quoi, body, entetes = {}) => fetch(`${s.adresse}/essai/${quoi}`, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton, ...entetes }, body }), lire = async (u) => (await fetch(`${s.adresse}/essai/${u}`)).json();
    assert.equal((await envoyer('fichier', photo, { 'x-jeton': 'faux' })).status, 403); assert.equal((await envoyer('fichier', photo, { origin: 'http://ailleurs' })).status, 403);
    const faux = await envoyer('fichier', Buffer.from('<svg/>'), { 'x-nom': 'a.jpg' }); assert.equal(faux.status, 400); assert.match((await faux.json()).erreur, /pas une image/);
    const f = await (await envoyer('fichier', photo, { 'x-nom': encodeURIComponent('Décès é.jpg') })).json(); assert.equal(f.nom, 'Décès é.jpg');
    const r = await (await envoyer('depot', JSON.stringify({ id: p.id, element: 'deces', provenance: 'mairie', fichiers: [f] }))).json(); assert.deepEqual(r.connus, []); assert.deepEqual(r.depots.map((d) => [d.etat, d.element, d.images]), [['en_cours', 'deces', ['depot-1-1']]]);
    const i = await fetch(`${s.adresse}/essai/images/depot-1-1`); assert.equal(i.headers.get('content-type'), 'image/jpeg'); assert.equal((await fetch(`${s.adresse}/essai/images/depot-1-2`)).status, 400);
    assert.deepEqual(appels, ['reveil', 'reveil'], 'à l’ouverture, puis au dépôt'); await envoyer('geste-depot', JSON.stringify({ id: 1, geste: 'relancer' })); assert.equal(appels.at(-1), 'relance 1'); assert.equal((await envoyer('geste-depot', JSON.stringify({ id: 1, geste: 'toString' }))).status, 400);
    rappel(); assert.equal((await lire(`depots/${p.id}`)).length, 1); assert.deepEqual(await (await envoyer('geste-depot', JSON.stringify({ id: 1, geste: 'retirer' }))).json(), []);
    const { statiques } = preparer(lireLot(a)); assert.ok(!statiques.has('televersement.js')); assert.doesNotMatch(statiques.get('index.html'), /televersement/);
  } finally { await s.fermer(); }
  assert.equal(appels.at(-1), 'fermé');
});
test('du nouveau chez une personne : version et pastille changent, puis la pastille part quand l’utilisateur ouvre sa fiche ou l\'acte', async () => {
  const { a, s, p, moi, poster, lire } = await ouvrir(), b = ouvrirArbre('essai', dirname(a.dossier)), neufs = async () => Object.fromEntries(Object.entries((await lire('avancement')).personnes).filter(([, x]) => x.neuf).map(([id, x]) => [id, x.neuf]));
  try {
    assert.deepEqual(await neufs(), {}); const avant = await lire('version'); assert.equal(await lire('version'), avant);
    const x = enregistrerActe(b, { type: 'deces', date: '1990', texte: 'y', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Jean', role: 'defunt' }, { nom: 'Roux', prenoms: 'Zoé', role: 'declarante' }] }); completer(b, { id: p.id, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }); completer(b, { id: moi, mentions: [{ id: x.mentions[1], confiance: 'prouve' }] });
    assert.notEqual(await lire('version'), avant, 'une page ouverte apprend que sa fiche est périmée'); const mot = [`acte A${x.id} (décès)`]; assert.deepEqual(await neufs(), { [p.id]: mot, [moi]: mot });
    assert.equal((await poster('vu', { id: p.id }, { 'x-jeton': 'faux' })).status, 403); assert.equal((await poster('vu', { id: p.id })).status, 200); assert.deepEqual(await neufs(), { [moi]: mot }); await poster('vu', { acte: x.id }); assert.deepEqual(await neufs(), {});
    const { statiques, paquets } = preparer(lireLot(a)); assert.doesNotMatch(JSON.stringify([...paquets]), /neuf/); assert.ok(statiques.size);
  } finally { await s.fermer(); b.db.close(); }
});
test('audit : chaque adresse d’écriture laisse une ligne signée l’utilisateur, sauf les exclusions listées ici', async () => {
  const { a, s: autre, p, moi, acte } = await ouvrir(); await autre.fermer(); const photo = join(a.dossier, 'v.jpg'), pixels = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#a00' } }).jpeg().toBuffer(); writeFileSync(photo, pixels);
  const v = (await enregistrerVue(a, { fichier: photo })).id, x = enregistrerActe(a, { type: 'mariage', sans_localisation: 'essai', date: '1945', texte: 'x', lecture: 'complete', vues: [v], mentions: [{ nom: 'Tavel', role: 'epoux' }] }); await enregistrerSignature(a, { acte: x.id, vue: v, lu: 'Tavel', raison: 'Lisible.', zone: [0, 0, 10, 10], mention: x.mentions[0], confiance: 'possible' });
  let echouer; const aFaire = ajouter(a, { genre: 'repondre', titre: 'Laquelle ?' }), s = await servir(a, { port: 0, televerser: (o) => lireDepots(a, { ...o, executer: () => ({ fin: new Promise((_ok, non) => { echouer = non; }), arreter() {} }) }), relire: () => ({ prevenir() {}, rattraper() {}, etat: () => null, fermer() {} }) });
  try {
    const jeton = (await (await fetch(s.adresse)).text()).match(/name="jeton" content="([^"]+)"/)[1], lire = async (u) => (await fetch(`${s.adresse}/essai/${u}`)).json();
    const poster = async (quoi, corps, plus = {}) => { const r = await fetch(`${s.adresse}/essai/${quoi}`, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton, ...plus }, body: Buffer.isBuffer(corps) ? corps : JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, 200, `${quoi} : ${j.erreur}`); return j; };
    const n = () => journal([a], { limite: 1e4 }).lignes.length, faites = new Set();
    /** Une ligne et une seule, signée ; et rien d'écrit à côté de la trace. */
    const trace = async (quoi, corps, dit) => { faites.add(quoi); const avant = n(), r = await poster(quoi, corps); assert.equal(n(), avant + 1, `${quoi} doit laisser une ligne`); assert.equal(oublis(a), null, quoi); const [l] = (await lire('audit')).lignes; assert.deepEqual([l.auteur, l.contexte], ['Utilisateur', 'site'], quoi); assert.match(l.action, dit, quoi); return r; };
    const muet = async (quoi, corps, plus) => { faites.add(quoi); const avant = n(), r = await poster(quoi, corps, plus); assert.equal(n(), avant, `${quoi} est exclu`); return r; };

    await trace('decision', { id: p.id, decision: 'valide', commentaire: 'Mon grand-père.', version: (await lire(`carnet/${p.id}`)).version }, /^Décision : à sa place/); await trace('annulation', { id: p.id }, /^Décision annulée/);
    const juger = async (decision) => ({ id: acte, decisions: (await lire(`acte/${acte}`)).groupes.flatMap((g) => g.donnees).map(({ cle, valeur }) => ({ cle, valeur, decision })) }); await trace('verification', await juger('valide'), /jugées justes/); await trace('verification', await juger(null), /annulés?/);
    const c = (await trace('commentaire', { id: acte, texte: 'À relire', debut: 0, extrait: 'x' }, /^Commentaire ajouté/)).commentaires[0].id; await trace('transmission', { id: acte }, /transmis/); await trace('reglement', { id: acte, commentaire: c, regle: true }, /réglée/);
    const naissance = `${p.id}/naissance`; await trace('arbitrage', { id: p.id, sujet: naissance, geste: 'douter', texte: 'Un cousin du même nom' }, /doute posé/i); await trace('arbitrage', { id: p.id, sujet: naissance, geste: 'saisir', date: '1921', texte: 'Dit au repas' }, /valeur retenue/i); await trace('arbitrage', { id: p.id, sujet: naissance, geste: 'justifier', texte: 'Le livret aussi' }, /justification/i); await trace('arbitrage', { id: p.id, sujet: naissance, geste: 'annuler', nature: 'doute' }, /doute levé/i); await trace('arbitrage', { id: p.id, sujet: naissance, geste: 'douter', texte: 'Un cousin du même nom' }, /doute posé/i);
    const d = (await poster('commentaire', { id: acte, texte: 'Erreur' })).commentaires.at(-1).id; await trace('effacement', { id: acte, commentaire: d }, /effacé/);
    const [q] = await lire('signatures'); await trace('signature', { id: q.id, decision: 'valide', version: q.version }, /ignature/);
    await trace('action', { id: aFaire, issue: 'fait', reponse: 'La bleue' }, /^Réponse à une action/); await trace('action', { id: aFaire, reprendre: true }, /reprise/);
    const i = (await trace('indice', { id: p.id, texte: 'Un récit' }, /^Indice noté/))[0].id; await trace('indice', { id: p.id, indice: i, texte: 'Un autre récit' }, /modifié/); await trace('indice', { id: p.id, indice: i, efface: true }, /effacé/); await trace('indice', { id: p.id, indice: i, efface: false }, /remis/);
    await trace('element', { id: p.id, element: 'sepulture', etat: 'introuvable', motif: 'Registre brûlé.' }, /introuvable/); await trace('element', { id: p.id, element: 'sepulture', etat: 'a_chercher' }, /retiré|chercher/);
    const { id: propose } = proposerElement(a, { individu: p.id, element: 'bapteme', etat: 'introuvable', motif: 'x' }, 'Claude') ?? {}, k = (await lire('avancement')).propositions[0]?.id ?? propose; await trace('element', { id: p.id, confirmer: k }, /^Confirmé/); await trace('element', { id: p.id, retirer: k }, /^Retiré/);
    // Un acte de Jean dit sa naissance, que sa fiche ne sait que par ouï-dire.
    const z = enregistrerActe(a, { type: 'naissance', sans_localisation: 'essai', date: '3 mai 1925', texte: 'Le deux mai mil neuf cent vingt-cinq est né Luc Roux', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Luc', role: 'enfant' }] }), luc = declarer(a, { origine: 'famille:9', nom: 'Roux', prenoms: 'Luc', sexe: 'M', faits: [{ type: 'NAISSANCE', date: '2 mai 1925', confiance: 'declare', sources: ['Déclaration'] }] }); completer(a, { id: luc, mentions: [{ id: z.mentions[0], confiance: 'prouve' }] });
    const oubli = { id: luc, acte: z.id, mention: z.mentions[0], nature: 'NAISSANCE', date: '2 mai 1925' }; assert.deepEqual((await lire(`report/${luc}`)).alertes.map((y) => [y.regle, y.passage]), [['L5', 'deux mai mil neuf cent vingt-cinq']]); assert.equal((await lire('actes')).find((y) => y.id === z.id).alertes, 1); assert.deepEqual((await lire(`report/acte/${z.id}`)).alertes.map((y) => y.nom), ['Luc ROUX']);
    const e = await trace('report', { ...oubli, geste: 'ecarter', motif: 'Motif privé' }, /écartée/); assert.deepEqual(e.alertes, []); await trace('report', { id: luc, geste: 'retablir', ecart: e.ecartees[0].ecart }, /remise/); assert.deepEqual((await trace('report', { ...oubli, geste: 'reprendre' }, /lue dans l’acte/)).alertes, []);
    // Corriger un acte depuis sa page : chaque geste revérifie ce que la page montrait, et la page revient à jour.
    const y = enregistrerActe(a, { type: 'naissance', sans_localisation: 'essai', date: '3 mai 1850', texte: 'Urodziła się Zofia Kowal, córka Jana, tkacza.', langue: 'polonais', traduction: 'Est née Zofia.', lecture: 'complete', mentions: [{ nom: 'Kowal', prenoms: 'Zofia', role: 'enfant' }, { prenoms: 'Jana', metier: 'tkacza', role: 'pere' }] }), [zofia, jan] = y.mentions, donnee = (r, cle) => r.groupes.flatMap((g) => g.donnees).find((q) => q.cle === cle), corriger = (geste, o, dit) => trace('correction', { id: y.id, geste, ...o }, dit);
    await poster('verification', { id: y.id, decisions: [{ cle: `mention/${jan}/metier`, valeur: 'tkacza', decision: 'valide' }] });
    let r = await corriger('texte', { texte: 'Urodziła się Zofia Kowal, córka Jana, szewca.', avant: { texte: 'Urodziła się Zofia Kowal, córka Jana, tkacza.' } }, /transcription corrigée/i); assert.deepEqual(r.revoir.map((q) => [q.cle, q.avant]), [[`mention/${jan}/metier`, 'tkacza']]); r = await corriger('revu', { cle: `mention/${jan}/metier` }, /revérifiée/); assert.deepEqual(r.revoir, []);
    r = await corriger('texte', { traduction: 'Est née Zofia, fille de Jan.' }, /traduction/i); r = await corriger('donnee', { cle: `mention/${jan}/metier`, valeur: 'tkacza', texte: 'szewca' }, /corrigée/); assert.equal(donnee(r, `mention/${jan}/metier`).etat, 'valide');
    r = await corriger('ajout', { mention: jan, nature: 'DECES', statut: 'illisible', motif: 'Tache' }, /./); const dite = r.lues.find((q) => q.mention === jan); assert.equal(dite.motif, 'Tache'); r = await corriger('retrait', { cle: dite.cle }, /./); r = await corriger('affectation', { mention: zofia, individu: luc }, /./); assert.equal(donnee(r, `mention/${zofia}/personne`).etat, 'valide'); await corriger('affectation', { mention: zofia, individu: null }, /./);
    const refuser = async (o) => { const t = await fetch(`${s.adresse}/essai/correction`, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton }, body: JSON.stringify({ id: y.id, ...o }) }); return [t.status, (await t.json()).erreur]; };
    assert.equal((await refuser({ geste: 'constructor' }))[0], 400); assert.equal((await refuser({ geste: 'donnee', cle: `mention/${jan}/metier`, valeur: 'vieux', texte: 'x' }))[0], 409); assert.equal((await refuser({ geste: 'texte', texte: 'x', avant: { texte: 'autre' } }))[0], 409); assert.deepEqual(await refuser({ geste: 'texte', texte: ' ' }), [400, 'La transcription ne peut pas être vide.']);
    // Un avis se demande sans décision, et ne change rien ; rendu ailleurs, il se discute ici. Une décision qui en appelle un ne laisse qu'une ligne.
    const nom = informations(a, acte).groupes.flatMap((g) => g.donnees).find((q) => q.cle.endsWith('/identite')), av = (await trace('avis', { id: acte, geste: 'demander', cle: nom.cle, valeur: nom.valeur }, /^Avis demandé/)).avis; assert.deepEqual([av.avis[0].etat, av.actif], ['pret', false]);
    assert.ok((await trace('avis-fiche', { id: p.id, geste: 'demander', sujet: `${p.id}/naissance` }, /^Avis demandé/)).avis.some((q) => q.cle === `${p.id}/naissance`)); assert.equal((await fetch(`${s.adresse}/essai/avis`, { method: 'POST', headers: { origin: s.adresse, 'x-jeton': jeton }, body: JSON.stringify({ id: acte, geste: 'constructor' }) })).status, 400);
    const muets = enregistrerActe(a, { type: 'deces', sans_localisation: 'essai', date: '1951', texte: 'est comparu Zofia Roux, fils de Luc Roux', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Luc', role: 'pere' }] }); completer(a, { id: luc, mentions: [{ id: muets.mentions[0], confiance: 'prouve' }] });
    // Un acte déjà lu nomme peut-être Luc : écarté, la proposition ne revient pas ; « C'est lui » passe par la correction.
    const mur = enregistrerActe(a, { type: 'mariage', sans_localisation: 'essai', date: '3 juin 1950', texte: 'Luc Roux, 25 ans', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Luc', role: 'temoin', age: '25 ans' }] }), rep = { id: luc, mention: mur.mentions[0] }; assert.deepEqual((await lire(`reperage/${luc}`)).propositions.map((q) => [q.acte, q.raisons]), [[mur.id, ['âge concordant']]]);
    assert.equal((await trace('reperage', { ...rep, geste: 'ecarter' }, /^Rapprochement écarté/)).ecartes.length, 1); assert.equal((await trace('reperage', { ...rep, geste: 'retablir' }, /remis/)).propositions.length, 1); await trace('correction', { id: mur.id, geste: 'affectation', mention: mur.mentions[0], individu: luc }, /./); assert.deepEqual((await lire(`reperage/${luc}`)).propositions, []);
    // Un nom de l'arbre écrit dans le texte et oublié de la liste : signalé seul, sans commande.
    const compte = async () => (await lire('actes')).find((q) => q.id === muets.id)?.alertes;
    const nombre = await compte(); assert.deepEqual((await lire(`reperage/acte/${muets.id}`)).map((q) => [q.prenoms, q.famille, q.ecarte]), [['Zofia', 'Roux', false]]); await trace('oubli', { id: muets.id, geste: 'ecarter', nom: 'Zofia Roux' }, /pas un oubli/); assert.equal(await compte(), nombre - 1); await trace('oubli', { id: muets.id, geste: 'retablir', nom: 'Zofia Roux' }, /remis/); await trace('correction', { id: muets.id, geste: 'ajout', nom: 'Roux', prenoms: 'Zofia', role: 'defunt' }, /./); assert.deepEqual(await lire(`reperage/acte/${muets.id}`), []);
    // Exclu : le fichier reçu n'est qu'un envoi, le geste est « depot ».
    const f = await muet('fichier', pixels, { 'x-nom': 'a.jpg' }); await trace('depot', { id: p.id, element: 'deces', provenance: 'mairie', fichiers: [f] }, /^Document déposé/); const depot = (await lire(`depots/${p.id}`))[0].id;
    // La lecture que ce dépôt a réveillée travaille en tâche de fond : elle signe Claude, pas l’utilisateur.
    const avant = n(); while (!echouer) await new Promise((ok) => setTimeout(ok, 5)); echouer(new Error('panne')); while (n() === avant) await new Promise((ok) => setTimeout(ok, 5)); const [fond] = (await lire('audit')).lignes; assert.deepEqual([fond.auteur, fond.contexte], ['Claude', 'lecture d’un dépôt']); assert.match(fond.action, /en échec/);
    // Exclues : simples consultations.
    await muet('vu', { acte }); await muet('vu', { id: moi }); await muet('geste-depot', { id: depot, geste: 'vu' });
    // Exclue : la relance ne change rien elle-même ; la relecture qu'elle réveille laisse sa ligne, signée Claude.
    await muet('relance', { id: acte });
    await trace('geste-depot', { id: depot, geste: 'relancer' }, /relancée/); await trace('geste-depot', { id: depot, geste: 'retirer' }, /retiré/);

    const code = readFileSync(new URL('../interne/serveur.js', import.meta.url), 'utf8'), ecriture = code.slice(code.indexOf('const SUR_ACTE'), code.indexOf('function lire(')), surActe = [...ecriture.match(/SUR_ACTE = \{(.*)\};/)[1].matchAll(/(?:^|, )\s*(\w+): \(/g)].map((y) => y[1]);
    assert.deepEqual([...new Set([...surActe, ...[...ecriture.matchAll(/p1 [!=]== '([\w-]+)'/g)].map((y) => y[1])])].sort(), [...faites].sort(), 'une adresse d’écriture ajoutée doit être essayée ici');

    const l = await lire(`audit?acte=${acte}`); assert.ok(l.lignes.length > 5); assert.ok((await lire(`audit?individu=${p.id}`)).lignes.some((y) => /jugées/.test(y.action)), 'les gestes sur ses actes aussi');
    assert.equal((await lire('audit?texte=recit%20autre')).lignes.length, 1); const detail = await lire(`audit-detail/essai/${l.lignes[0].id}`); assert.ok(detail.cibles.length);
    for (const u of ['audit?apres=x', 'audit?acte=x', 'audit-detail/essai/99999', 'audit-detail/inconnu/1']) assert.ok([400, 404].includes((await fetch(`${s.adresse}/essai/${u}`)).status), u);
    // Désaccord entre un acte et la fiche : elle garde une seule date, la sienne avec un doute ou celle de l'acte.
    const noces = enregistrerActe(a, { type: 'mariage', date: '9 juin 1950', lieu: 'Valfictif', texte: 'Le neuf juin mil neuf cent cinquante, mariage de Luc Roux, né le trois mai mil neuf cent vingt-cinq', lecture: 'complete', mentions: [{ role: 'epoux', prenoms: 'Luc', nom: 'Roux' }] }); completer(a, { id: luc, mentions: [{ id: noces.mentions[0], confiance: 'prouve' }] });
    const avis = { id: luc, acte: noces.id, mention: noces.mentions[0], nature: 'NAISSANCE', date: '3 mai 1925' }, dates = () => [...preparer(lireLot(a)).paquets].flatMap(([, y]) => y[luc]?.faits ?? []).filter((f) => f.type === 'Naissance').map((f) => f.date);
    assert.equal((await lire(`report/${luc}`)).alertes.find((y) => y.acte === noces.id && y.nature === 'NAISSANCE').desaccord, true); await assert.rejects(poster('report', { ...avis, geste: 'garder', motif: '' }), /Dis pourquoi/);
    await poster('report', { ...avis, geste: 'garder', motif: 'Motif privé', doute: true }); assert.deepEqual(dates(), ['2 mai 1925']); assert.ok([...preparer(lireLot(a)).paquets].flatMap(([, y]) => y[luc]?.faits ?? []).some((f) => f.incertaine === true), 'le lecteur sait que la date est incertaine, sans le motif'); assert.equal((await lire(`report/${luc}`)).alertes.some((y) => y.acte === noces.id && y.nature === 'NAISSANCE'), false);
    const { statiques, paquets } = preparer(lireLot(a)); assert.ok(!statiques.has('audit.js') && !statiques.has('audit.css')); assert.doesNotMatch([...statiques.values()].join() + JSON.stringify([...paquets]), /audit\.(js|css)|Registre brûlé|Un autre récit|jugées justes|Un cousin du même nom|Dit au repas|Le livret aussi|justif-|En doute|Motif privé|pas repris|valider\/a-resoudre/); assert.ok(!statiques.has('justification.js') && !statiques.has('reperage.js') && !statiques.has('reperage.css') && !statiques.has('justification.css') && !statiques.has('report.js') && !statiques.has('report.css'));
    assert.ok([...paquets].flatMap(([, y]) => y[p.id]?.faits ?? []).some((f) => f.date === '1921'), 'la valeur retenue se voit'); assert.doesNotMatch(JSON.stringify([...paquets].filter(([k]) => k.startsWith('fiches/'))), /"doute":/, 'le doute reste en local');
  } finally { await s.fermer(); rmSync(dirname(a.dossier), { recursive: true, force: true }); }
});
