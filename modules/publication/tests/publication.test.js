import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preparer, renouvelerMotDePasse, verifierDepot } from '../contrat.js';
import { controlerCommit, controlerEnvoi, controlerMessage, testsDe } from '../interne/controles.js';
import { execFileSync } from 'node:child_process';
import { filtrer, controler } from '../interne/filtre.js';
import * as K from '../interne/cle.js';
import { completer, etatDonnee } from '../../validation/contrat.js';
import { nomsDesArbres } from '../interne/depot.js';
import { ouvrirArbre } from '../../../commun/base.js';
import { preparer as preparerSite } from '../../site/contrat.js';

const JOUR = Date.UTC(2026, 11, 23) / 864e5, src = (n) => [{ acte: String(n) }];
const f = (type, date, n, x = {}) => ({ type, date, lieu: 'Fictikerque', confiance: 'prouve', statut: 'valide', sources: n ? src(n) : [{ libelle: 'famille' }], ...x });
const p = (id, prenoms, nom, sexe, faits) => ({ id, prenoms, nom, sexe, statut: 'valide', faits, mentions: [] });
const l = (enfant, parent, role) => ({ enfant, parent, role, nature: 'biologique', confiance: 'prouve', statut: 'valide', sources: src(3) });
const dossier = mkdtempSync(join(tmpdir(), 'pub-')), img = join(dossier, 'Fictibrechies.jpg'); writeFileSync(img, 'pixels de Fictibrechies');
const vue = (site, x) => ({ site, image: img, recadrage: null, depot: 'Dépôt', cote: 'C', numero: 1, ...x });
const acte = (id, date, vues, texte = 'Texte') => [String(id), { id: String(id), type: 'naissance', date, lieu: 'Fictikerque', texte, vues }];
const jeu = () => ({
  nom: 'essai', individus: [
    p('viv', 'Zoé', 'Quaghebeur', 'F', [f('NAISSANCE', '1er mai 1960', 3)]), p('recent', 'Ulysse', 'Vandamme', 'M', [f('NAISSANCE', '1er mai 1930')]), p('sans', 'Xavier', 'Inconnudate', 'M', []),
    p('mort', 'Gaspard', 'Quaghebeur', 'M', [f('NAISSANCE', '1er mai 1890', 1), f('DECES', '1er mai 1970', 2, { note: 'Déclaré par sa petite-fille Zoé Quaghebeur' })]),
    p('vieux', 'Barnabé', 'Quaghebeur', 'M', [f('NAISSANCE', '1er mai 1850', 4)]),
  ], unions: [{ id: 'u', a: 'mort', b: 'recent', confiance: 'prouve', statut: 'valide', sources: [], faits: [f('MARIAGE', '1er mai 1950')] }],
  filiations: [l('viv', 'mort', 'pere'), l('mort', 'vieux', 'pere')],
  actes: new Map([acte(1, '1er mai 1890', [vue('LIBRE')]), acte(2, '1er mai 1970', [vue('LIBRE')]), acte(3, '1er mai 1960', [vue('LIBRE')]), acte(4, '1er mai 1850', [vue('INTERDIT')]), acte(5, '1er mai 1850', [vue('LIBRE', { reserve: 1 })])]),
  dossiers: new Map([['mort', { doutes: 'RAS' }]]), recits: new Map([['viv', 'secret']]), lieux: {}, comptes: { actes: 5, vues: 5 }, alias: {},
});
const o = { jour: JOUR, images: ['LIBRE'] };

test('vivants, naissances récentes et dates inconnues retirés ; le lien reste anonyme', () => {
  const { lot, bilan } = filtrer(jeu(), o), t = JSON.stringify([lot.individus, lot.unions, lot.filiations, [...lot.actes], [...lot.recits]]);
  assert.equal(bilan.proteges, 3); assert.equal(bilan.publies, 2);
  for (const n of ['Zoé', 'Ulysse', 'Xavier', 'Vandamme', '1960', '1930', '1950', 'secret']) assert.ok(!t.includes(n), n);
  assert.deepEqual(lot.individus.map((i) => i.id), ['viv', 'mort', 'vieux']); assert.equal(lot.individus[0].masque, true);
});
test('fratrie : un défunt est publié avec sa fiche, un vivant disparaît sans laisser de case', () => {
  const j = jeu(); j.individus.push(p('oncle', 'Théodule', 'Quaghebeur', 'M', [f('NAISSANCE', '1er mai 1880', 1), f('DECES', '1er mai 1950')]), p('tante', 'Yvonne', 'Quaghebeur', 'F', [f('NAISSANCE', '1er mai 1990')])); j.filiations.push(l('oncle', 'vieux', 'pere'), l('tante', 'vieux', 'pere')); j.fratrie = new Set(['oncle', 'tante']);
  const r = filtrer(j, o), { paquets } = preparerSite(r.lot, { racine: 'viv' }), I = paquets.get('index'); assert.deepEqual(I.personnes.map((x) => [x.id, x.f, x.masque]), [['viv', undefined, 1], ['mort', undefined, undefined], ['vieux', undefined, undefined], ['oncle', 1, undefined]]);
  assert.equal(r.bilan.publies, 3); assert.ok(!JSON.stringify([...paquets]).includes('Yvonne')); assert.ok(!JSON.stringify([...paquets]).includes('tante')); assert.equal(I.stats.tout.total, 2, 'les chiffres ne comptent ni la fratrie ni le vivant masqué');
});
test('homonyme partiel : le nom complet d’une personne publiée passe, toute autre mention arrête encore', () => {
  const j = jeu(); j.individus.push(p('tante', 'Anne Zoé', 'Quaghebeur', 'F', [f('NAISSANCE', '1er mai 1880'), f('DECES', '1er mai 1950')])); const { interdits, noms } = filtrer(j, o), essai = (t) => () => controler(new Map([['x', { t }]]), interdits, noms);
  assert.doesNotThrow(essai('Anne Zoé Quaghebeur')); for (const t of ['Zoé Quaghebeur', 'Anne Zoé Quaghebeur et sa nièce Zoé', 'Fille d’Anne Zoé Quaghebeur']) assert.throws(essai(t), /nom protégé/, t);
});
test('une donnée prouvée par un acte non publié reste prouvée, sans dire lequel ; un lien anonyme aussi', () => {
  const j = jeu(), juste = (x) => { x.sources = x.sources.map((s) => ({ ...s, verif: 'valide' })); }; juste(j.individus[3].faits[1]); j.filiations.forEach(juste); j.filiations[0].sources.push({ libelle: 'Récit de Zoé' }); j.individus[3].identite = { nom: [{ acte: '2', verif: 'valide' }] };
  const { lot } = filtrer(j, o), mort = lot.individus.find((i) => i.id === 'mort'); assert.deepEqual([mort.faits[0], mort.faits[1], { sources: mort.identite.nom }, ...lot.filiations].map((x) => etatDonnee(x.sources)), ['candidat', 'prouve', 'prouve', 'prouve', 'prouve']);
  assert.deepEqual(mort.faits[1].sources.map((s) => s.acte), [undefined]); assert.ok(!JSON.stringify(lot.filiations).includes('Zoé'));
});
test('actes récents, liés à un vivant ou réservés retirés ; images seulement si le site est autorisé', () => {
  const { lot } = filtrer(jeu(), o); assert.deepEqual([...lot.actes.keys()], ['1', '4']);
  assert.equal(lot.actes.get('1').vues[0].image, img); assert.equal(lot.actes.get('4').vues[0].image, null); assert.equal(lot.actes.get('4').imagesRetirees, true);
  const j = jeu(); j.actes.get('1').vues[0].site = 'AD80'; assert.equal(filtrer(j, { jour: JOUR, images: ['AD80'] }).lot.actes.get('1').vues[0].image, null);
  assert.equal(filtrer(jeu(), { jour: JOUR }).lot.actes.get('1').vues[0].image, null);
});
test('signatures : seulement acceptées et d\'un site autorisé, jusque dans le dossier publié', async () => {
  const jeuSigne = () => {
    const j = jeu(), signer = (n, statut) => { const f = join(dossier, `${n}.jpg`); writeFileSync(f, `pixels ${n}`); return { id: n, image: f, lu: n, role: 'père', raison: 'Lisible', confiance: 'prouve', mention_id: 7, statut }; };
    for (const [i, [n, site]] of [['libre', 'LIBRE'], ['somme', 'AD80'], ['agatha', 'Agatha'], ['mairie', null]].entries()) { const id = String(20 + i), [, x] = acte(id, '1er mai 1850', [vue(site, { signatures: [signer(`${n}-oui`, 'valide'), signer(`${n}-propose`, 'propose'), signer(`${n}-ecarte`, 'ecarte')] })]); j.actes.set(id, x); j.individus[4].mentions.push({ id: 7, acte: id, role: 'pere', confiance: 'prouve', statut: 'valide' }); }
    return j;
  };
  const regle = { jour: JOUR, images: ['LIBRE', 'AD80', 'Agatha'] }, { lot } = filtrer(jeuSigne(), regle), restent = [...lot.actes.values()].flatMap((x) => x.vues.flatMap((v) => v.signatures.map((y) => y.lu)));
  assert.deepEqual(restent, ['libre-oui']);
  const s = join(dossier, 's2'), k = join(dossier, 'k2'); await preparer(jeuSigne(), { ...regle, sortie: s, secret: k });
  const { preparer: paquets } = await import('../../site/contrat.js'), p = paquets(lot), t = JSON.stringify([...p.paquets, ...p.images]);
  assert.match(t, /libre-oui/); for (const n of ['somme', 'agatha', 'mairie']) assert.ok(!t.includes(`${n}-`), n); assert.doesNotMatch(t, /-propose|-ecarte/);
});
test('contrôle final : un nom protégé arrête tout', () => assert.throws(() => controler(new Map([['x', { a: ['Mme Quaghebeur, Zoé'] }]]), [['zoe', 'quaghebeur']]), /arrêtée/));

test('dossier publié : aucun nom, ni dans les fichiers ni dans leurs noms ; déchiffrable avec le bon mot de passe seulement', async () => {
  const s = join(dossier, 's'), k = join(dossier, 'k'), r = await preparer(jeu(), { ...o, sortie: s, secret: k });
  const fichiers = readdirSync(s, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name));
  const secret = K.lireSecret(k), mots = ['Quaghebeur', 'Gaspard', 'Barnabé', 'Barnab', 'Zoé', 'Fictikerque', 'Fictibrechies', 'QUAGHEBEUR', secret.motDePasse, K.normaliser(secret.motDePasse)];
  for (const c of fichiers) { const t = c.slice(s.length) + readFileSync(c, 'utf8') + readFileSync(c, 'latin1'); for (const m of mots) assert.ok(!t.includes(m), `${m === secret.motDePasse ? 'mot de passe' : m} dans ${c}`); }
  assert.equal(statSync(join(k, 'mot-de-passe.json')).mode & 0o77, 0);
  const bon = await K.deriver(secret), nom = await K.nomOpaque(bon, 'index'), b = readFileSync(join(s, 'd', nom));
  assert.match((await K.dechiffrer(bon, 'index', b)).toString(), /Gaspard/);
  await assert.rejects(K.dechiffrer(bon, 'frises', b));
  const faux = await K.deriver({ ...secret, motDePasse: 'aaaa' }); await assert.rejects(K.dechiffrer(faux, 'index', b)); assert.ok(!readdirSync(join(s, 'd')).includes(await K.nomOpaque(faux, 'index')));

  // Rien de neuf : rien à renvoyer. Un changement : peu de fichiers. Nouveau mot de passe : tout.
  assert.equal((await preparer(jeu(), { ...o, sortie: s, secret: k })).modifies, 0);
  const j2 = jeu(); j2.individus[4].faits[0].note = 'Précision'; assert.equal((await preparer(j2, { ...o, sortie: s, secret: k })).modifies, 1);
  const avant = new Set(readdirSync(join(s, 'd'))); renouvelerMotDePasse('essai', k); await preparer(j2, { ...o, sortie: s, secret: k });
  assert.ok(readdirSync(join(s, 'd')).every((x) => !avant.has(x))); assert.equal(readdirSync(join(s, 'd')).length, r.fichiers);
});
test('mot de passe : 120 bits, tolérant à la saisie', () => { const m = K.nouveauMotDePasse(); assert.match(m, /^([a-z2-9]{4}-){5}[a-z2-9]{4}$/); assert.equal(K.normaliser(` ${m.toUpperCase()} `), m.replace(/-/g, '')); });
test('une personne protégée est caviardée sous ses deux noms', () => {
  const j = jeu(); j.individus.find((i) => i.id === 'viv').faits.push(f('NOM_NAISSANCE', null, null, { valeur: 'Lestrade' })); j.dossiers.set('mort', { doutes: 'Voir Zoé Lestrade', preuves: 'Zoé Quaghebeur' });
  const { lot, interdits } = filtrer(j, o); assert.doesNotMatch(JSON.stringify([...lot.dossiers]), /Zoé/); assert.throws(() => controler(new Map([['x', { t: 'Zoé Lestrade' }]]), interdits), /nom protégé/);
  // Homonyme publié sous son nom de naissance : il ne bloque pas la publication.
  const k = jeu(); k.individus.find((i) => i.id === 'mort').faits.push(f('NOM_NAISSANCE', null, 1, { valeur: 'Vandamme' })); k.individus.find((i) => i.id === 'mort').prenoms = 'Ulysse'; assert.ok(!filtrer(k, o).interdits.some((c) => c.join(' ') === 'ulysse vandamme'));
});

test('arbre d’un acte : ses personnes partent avec un texte qui cite une personne protégée', () => {
  const l = jeu(), m = (prenoms, nom) => [{ role: 'enfant', prenoms: 'Gaspard', nom: 'Quaghebeur' }, { role: 'conjoint', prenoms, nom }];
  l.actes.get('1').mentions = m('Zoé', 'Quaghebeur'); assert.deepEqual(filtrer(l, o).lot.actes.get('1').mentions, []);
  l.actes.get('1').mentions = m('Anne', 'Fabre'); assert.equal(filtrer(l, o).lot.actes.get('1').mentions.length, 2);
});
test('dépôt : noms de famille, adresses et chemins privés sont signalés ; mots courants et adresses de service, non', () => {
  const d = mkdtempSync(join(tmpdir(), 'dep-')), adresse = ['anne', 'poste.fr'].join('@'), chemin = ['', 'Users', 'anne'].join('/'); writeFileSync(join(d, 'a.md'), `Pierre ROUX, un mur roux, Rouxel\n${adresse} noreply@${'x.fr'}\n${chemin}/x /home/vscode\nBlanc`);
  const l = verifierDepot({ racine: d, fichiers: ['a.md'], noms: ['Roux', 'Tavel', 'Ey', null], ignorer: ['tavel'] }); assert.deepEqual(l.map((x) => [x.ligne, x.trouve]), [[1, 'ROUX'], [2, adresse], [3, chemin]]);
});
test('dépôt : le nom d’un candidat, que l’utilisateur n’a pas encore validé, est cherché aussi', () => {
  const d = mkdtempSync(join(tmpdir(), 'nom-')), a = ouvrirArbre('un', d); completer(a, { nom: 'Quaghebeur', prenoms: 'Zoé' }); a.db.close(); assert.deepEqual(nomsDesArbres(d), ['Quaghebeur']);
});
test('crochets de Git : le contenu de l’index, l’auteur, les fichiers personnels, le message, et chaque commit pas encore envoyé', (t) => {
  const garde = { ...process.env }; for (const c of Object.keys(process.env)) if (c.startsWith('GIT_')) delete process.env[c]; t.after(() => Object.assign(process.env, garde));
  const racine = mkdtempSync(join(tmpdir(), 'cro-')), git = (...a) => execFileSync('git', a, { cwd: racine, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), o = { racine, noms: ['Roux'] }, vus = (l) => l.map((x) => `${x.quoi} ${x.trouve}`), prive = ['anne', 'poste.fr'].join('@');
  git('init', '-q', '-b', 'main'); git('config', 'core.hooksPath', '/dev/null'); git('config', 'user.name', 'A'); git('config', 'user.email', '1+a@users.noreply.github.com');
  writeFileSync(join(racine, 'a.md'), 'Paul Roux'); git('add', 'a.md'); writeFileSync(join(racine, 'a.md'), 'Paul Tavel'); assert.deepEqual(vus(controlerCommit(o).signalements), ['nom de famille Roux'], 'l’index compte, pas le dossier');
  git('commit', '-qm', 'Un'); git('add', 'a.md'); assert.deepEqual(controlerCommit(o).signalements, []); git('commit', '-qm', 'Deux'); assert.deepEqual(vus(controlerEnvoi(o)), ['nom de famille Roux'], 'corrigé ensuite, mais resté dans l’historique'); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); assert.deepEqual(vus(controlerEnvoi(o)), [], 'déjà envoyé'); assert.deepEqual(vus(controlerEnvoi({ ...o, tout: true })), ['nom de famille Roux'], 'tout : même déjà envoyé'); git('update-ref', '-d', 'refs/remotes/origin/main');
  git('config', 'user.email', prive); writeFileSync(join(racine, 'CLAUDE.local.md'), 'x'); git('add', '-f', 'CLAUDE.local.md'); assert.deepEqual(vus(controlerCommit(o).signalements), ['fichier personnel CLAUDE.local.md', `adresse de l’auteur, visible de tous ${prive}`]);
  assert.equal(controlerCommit({ ...o, ignorer: [prive] }).signalements.length, 1); assert.deepEqual(vus(controlerMessage('Fiche de Paul Roux\n# Roux', o)), ['nom de famille Roux']);
  assert.deepEqual(testsDe(['modules/publication/contrat.js', 'README.md'], join(import.meta.dirname, '../../..')), ['modules/publication', 'commun']); assert.deepEqual(testsDe(['README.md'], racine), []); assert.deepEqual(testsDe(['gen'], racine), ['modules', 'commun']);
});
