import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parLaPorte } from '../../../commun/porte.js';
import { ouvrirArbre } from '../../../commun/base.js';
import { jouer } from '../../../commun/regles.js';
import { eprouver, toutesEprouvees } from '../../../commun/tests/eprouver.js';
import { enregistrerActe as poserBrut, lireActe } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { lister } from '../../audit/contrat.js';
import { REGLES } from '../interne/regles.js';
import * as L from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'lec-')));
const TEXTE = 'Le trois mai mil neuf cent cinquante est née,\navenue Hoche, Zoé, de Jean Roux et de Marie Tavel. Dressé le quatre mai mil neuf cent cinquante.';
const naissance = (a, plus = {}) => lireActe(a, enregistrerActe(a, { type: 'naissance', date: '4 mai 1950', lieu: 'Valfictif', texte: TEXTE, lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Zoé' }, { role: 'pere', nom: 'Roux', prenoms: 'Jean', metier: 'maçon' }, { role: 'mere', nom: 'Tavel', prenoms: 'Marie' }], ...plus }).id);

test('grille : selon le type et l’époque ; ni table, ni type inconnu', () => {
  const acte = (type, date, ...roles) => L.attendues({ type, date, mentions: roles.map((role, i) => ({ id: i + 1, role })) }).map((x) => `${x.mention} ${x.natures.join('|')} ${x.niveau}`);
  assert.deepEqual(acte('naissance', '1850', 'enfant', 'pere'), ['1 NAISSANCE|BAPTEME E', '1 PERE E', '1 MERE E']); assert.deepEqual(acte('naissance', '1750', 'enfant'), ['1 NAISSANCE|BAPTEME E', '1 PERE H', '1 MERE H']);
  assert.equal(acte('mariage', '1850', 'epoux', 'epouse', "pere de l'epoux").length, 8, 'les deux époux, pas leurs parents'); assert.deepEqual(acte('deces', '1850', 'défunte'), ['1 DECES E', '1 NAISSANCE|AGE E']); assert.equal(acte('deces', undefined, 'defunt').length, 2);
  assert.deepEqual([acte('table_naissance', '1850', 'enfant'), acte('registre_page', '1850', 'enfant'), acte('constructor', '1850', 'enfant')], [[], [], []]);
});
test('L1 et L2 : muettes si tout est juste, et chacune réagit à son erreur', () => {
  const sain = () => { const a = neuf(), x = naissance(a); L.enregistrerDonnee(a, { acte: x.id, mention: x.mentions[0].id, nature: 'NAISSANCE', date: '3 mai 1950', passage: 'trois mai mil neuf cent cinquante est née, avenue' }); return { acte: x, attendues: L.attendues(x), donnees: L.donneesLues(a, x) }; };
  const erreurs = {
    'la naissance n’a pas été relevée': { abimer: (c) => { c.donnees = c.donnees.filter((d) => d.nature !== 'NAISSANCE'); }, attendues: ['L1'] },
    'le passage n’est pas dans l’acte': { abimer: (c) => { c.donnees.find((d) => d.id).passage = 'trois juin'; }, attendues: ['L2'] },
    'dite absente, alors que le texte écrit « née »': { abimer: (c) => { Object.assign(c.donnees.find((d) => d.id), { statut: 'absente', date: null, passage: null, motif: null }); }, attendues: ['L3'] },
  };
  eprouver({ controler: (c) => jouer(REGLES, c), sain, erreurs, limites: {
    'dite absente, avec un motif': (c) => { Object.assign(c.donnees.find((d) => d.id), { statut: 'absente', date: null, passage: null, motif: 'Page coupée' }); },
    'dite absente en latin : non contrôlé': (c) => { c.acte.langue = 'latin'; Object.assign(c.donnees.find((d) => d.id), { statut: 'absente', date: null, passage: null }); },
    'exigée, mais le texte n’en dit rien': (c) => { c.donnees = c.donnees.filter((d) => d.nature !== 'MERE'); c.attendues.find((y) => y.natures.includes('MERE')).indice = false; },
    'une donnée habituelle manque': (c) => { c.attendues.push({ mention: c.acte.mentions[0].id, natures: ['METIER'], niveau: 'H', indice: true }); },
  } });
  toutesEprouvees(REGLES, erreurs);
});
test('une réponse exige son passage ou son motif ; la suivante la remplace, l’audit garde la trace', () => {
  const a = neuf(), x = naissance(a), [enfant] = x.mentions, d = { acte: x.id, mention: enfant.id, nature: 'NAISSANCE' }, ecrites = () => L.donneesLues(a, x).filter((y) => y.id);
  assert.throws(() => L.enregistrerDonnee(a, { ...d, date: '3 mai 1950', passage: 'le trois juin' }), /passage/); assert.throws(() => L.enregistrerDonnee(a, { ...d, passage: 'trois mai' }), /valeur/); assert.throws(() => L.enregistrerDonnee(a, { ...d, statut: 'absente', motif: ' ' }), /pourquoi/); assert.throws(() => L.enregistrerDonnee(a, { ...d, mention: 999, date: '1950', passage: 'trois' }), /n’est pas dans/);
  assert.deepEqual(L.controlerLecture(a, x).map((y) => [y.regle, y.natures]), [['L1', ['NAISSANCE', 'BAPTEME']]]);
  L.enregistrerDonnee(a, { ...d, statut: 'absente', motif: 'Marge coupée' }, 'Utilisateur'); assert.deepEqual(L.controlerLecture(a, x), []);
  L.enregistrerDonnee(a, { ...d, date: '3 mai 1950', passage: 'trois mai mil neuf cent cinquante' }, 'Utilisateur'); assert.deepEqual(ecrites().map((y) => [y.statut, y.date]), [['lue', '3 mai 1950']]); assert.ok(lister([a], { acte: x.id }).lignes.length >= 3);
  L.retirerDonnee(a, ecrites()[0].id); assert.equal(L.controlerLecture(a, x).length, 1); assert.throws(() => L.retirerDonnee(a, 99), /n’existe plus/);
  assert.deepEqual(L.donneesLues(a, x).map((y) => y.nature).sort(), ['MERE', 'METIER', 'PERE'], 'ce que portent les mentions, sans copie');
});
const ACTE = { type: 'naissance', date: '4 mai 1950', lieu: 'Valfictif', texte: TEXTE, lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' }, { role: 'pere', nom: 'Roux', prenoms: 'Jean' }, { role: 'mere', nom: 'Tavel', prenoms: 'Marie' }] };
const NEE = { de: 0, nature: 'NAISSANCE', date: '3 mai 1950' }, PARENTS = { 1: ['NAISSANCE'], 2: ['NAISSANCE'] }, muets = [1, 2].map((de) => ({ de, nature: 'NAISSANCE', statut: 'absente', motif: 'Seule la naissance de l’enfant est dite' }));
const nombre = (a) => a.db.prepare(`SELECT count(*) n FROM ${'actes'}`).get().n;
test('la porte : une réponse manquante est refusée à Claude, et rien n’entre ; complète, l’acte entre avec ses données', () => {
  const a = neuf(), non = (o, m, plus) => assert.throws(() => L.enregistrer(a, { ...ACTE, ...o }, plus), m);
  non({}, (e) => { assert.deepEqual(e.manques, ['Zoé Roux : naissance', 'Jean Roux : naissance', 'Jean Roux : lieu de naissance', 'Marie Tavel : naissance', 'Marie Tavel : lieu de naissance']); return true; });
  const bien = { donnees: [NEE, ...muets], absentes: { 1: ['LIEU_NAISSANCE'], 2: ['LIEU_NAISSANCE'] } };
  non({ donnees: [NEE], absentes: PARENTS }, /Jean Roux, naissance : dit absent, mais le texte écrit « nee »/); non({ ...bien, donnees: [{ ...NEE, statut: 'illisible' }, ...muets] }, /motif/); non({ ...bien, donnees: [{ ...NEE, passage: 'le trois juin' }, ...muets] }, /passage/); non({ ...bien, donnees: [{ ...NEE, de: 9 }, ...muets] }, /pas de personne de rang 9/);
  non({ ...bien, lieu: undefined }, /lieu de l’acte/); non({ ...bien, mentions: ACTE.mentions.slice(1) }, /rôle « enfant »/); non(bien, /mentions marginales/, { famille: true }); assert.equal(nombre(a), 0, 'refusé : rien n’est écrit');
  const r = L.enregistrer(a, { ...ACTE, ...bien }), x = lireActe(a, r.id); assert.deepEqual(r.manques, []); assert.match(L.donneesLues(a, x).find((d) => d.id).passage, /trois mai mil neuf cent cinquante/, 'passage retrouvé seul');
});
test('la porte ne bloque jamais l’utilisateur, ni un dépôt après deux renvois : ce qui manque est dit', () => {
  for (const o of [{ auteur: 'Utilisateur' }, { tolerer: true }]) { const a = neuf(), r = L.enregistrer(a, ACTE, o); assert.equal(nombre(a), 1); assert.ok(r.manques.includes('Zoé Roux : naissance')); }
  const a = neuf(), r = L.enregistrer(a, { type: 'registre_page', date: '1850', lieu: 'Valfictif', texte: 'Roux Zoé, 12', lecture: 'complete', mentions: [{ role: 'table', nom: 'Roux', prenoms: 'Zoé' }] }); assert.deepEqual(r.manques, [], 'une table ne demande rien');
});
test('grille complète : selon l’époque, la famille et la langue', () => {
  const n = (type, date, plus, o) => L.controlerEntree({ type, date, lieu: 'Valfictif', texte: 't', lecture: 'complete', mentions: [{ role: 'enfant', prenoms: 'Zoé' }], ...plus }, o).length;
  assert.deepEqual([n('bapteme', '1650'), n('bapteme', '1650', {}, { famille: true }), n('bapteme', '1700'), n('naissance', '1850'), n('bapteme', '1700', { langue: 'latin' })], [1, 6, 6, 4, 3]);
  const epoux = (date) => L.controlerEntree({ type: 'mariage', date, lieu: 'Valfictif', texte: 't', lecture: 'complete', mentions: [{ role: 'epoux', prenoms: 'Luc' }, { role: 'epouse', prenoms: 'Eve' }] }); assert.ok(epoux('1850').includes('Luc : âge ou naissance')); assert.ok(epoux('1930').includes('Luc : naissance'));
});
test('un lien écrit entre deux personnes remplace celui que les rôles laissaient croire', () => {
  const a = neuf(), x = naissance(a, { mentions: [{ role: 'enfant', prenoms: 'Zoé' }, { role: 'pere', prenoms: 'Jean' }, { role: 'mere', prenoms: 'Marie' }, { role: 'témoin', prenoms: 'Paul' }] }), [e, , , paul] = x.mentions, pere = () => L.donneesLues(a, x).filter((d) => d.mention === e.id && d.nature === 'PERE').map((d) => d.parent);
  assert.deepEqual(pere(), [x.mentions[1].id]); L.enregistrerDonnee(a, { acte: x.id, mention: e.id, nature: 'PERE', vers: paul.id }); assert.deepEqual(pere(), [paul.id]); assert.throws(() => L.enregistrerDonnee(a, { acte: x.id, mention: e.id, nature: 'PERE', vers: e.id }), /propre parent/); assert.match(JSON.stringify(lister([a], { acte: x.id }).lignes), /lien/i);
});
test('L8 : hors de la porte, la base refuse toute écriture, d’un autre programme aussi ; la lecture reste libre', () => {
  const a = neuf(), x = naissance(a), refus = /Écriture directe refusée/, essais = (db, m) => { for (const q of [`INSERT INTO ${'actes'}(type) VALUES('naissance')`, `UPDATE ${'actes'} SET texte='x'`, `UPDATE ${'actes'} SET date='1900'`, `DELETE FROM ${'actes'}`, `INSERT INTO ${'mentions'}(acte_id,nom) VALUES(${x.id},'x')`, `UPDATE ${'mentions'} SET nom='x'`, `DELETE FROM ${'mentions'}`, `INSERT INTO donnees_lues(acte_id,mention_id,nature,statut,auteur) VALUES(${x.id},1,'AGE','absente','Claude')`, `INSERT INTO liens_lus(acte_id,mention_id,nature,vers_id,auteur) VALUES(${x.id},1,'PERE',2,'Claude')`]) assert.throws(() => db.exec(q), m, q); };
  L.enregistrerDonnee(a, { acte: x.id, mention: x.mentions[0].id, nature: 'NAISSANCE', date: '3 mai 1950' }); essais(a.db, refus); for (const q of [`UPDATE donnees_lues SET date='1900'`, 'DELETE FROM donnees_lues']) assert.throws(() => a.db.exec(q), refus); assert.throws(() => poserBrut(a, ACTE), refus);
  const autre = new DatabaseSync(join(a.dossier, 'base.sqlite')); essais(autre, /porte_ouverte|refusée/); assert.equal(autre.prepare(`SELECT count(*) n FROM ${'actes'}`).get().n, 1); autre.close();
  assert.throws(() => L.enregistrer(a, { ...ACTE, mentions: [] })); assert.throws(() => a.db.exec(`DELETE FROM ${'actes'}`), refus, 'la porte se referme après un échec');
  assert.throws(() => parLaPorte(a, async () => {}), /en attente/);
});

const COUPLE = [{ role: 'epoux', nom: 'Nodel', prenoms: 'Jean Louis', sexe: 'M' }, { role: 'epouse', nom: 'Vidal', prenoms: 'Anne', sexe: 'F' }, { role: "pere de l'epoux", nom: 'Nodel', prenoms: 'Jean', sexe: 'M' }];
test('compléter un acte ne cite jamais deux fois la même personne : refusé à Claude, rien n’est écrit', () => {
  const a = neuf(), { id, mentions: [jean, anne, pere] } = L.enregistrer(a, { type: 'mariage', date: '3 juin 1866', lieu: 'Valfictif', texte: 't', lecture: 'complete', mentions: COUPLE }, { auteur: 'Utilisateur' }), cites = () => lireActe(a, id).mentions.length;
  const non = (mentions, m) => assert.throws(() => L.enregistrer(a, { id, lieu: 'Ailleurs', mentions }), m);
  non(COUPLE, (e) => { assert.equal(e.code, 'deja_citee'); assert.match(e.message, new RegExp(`Jean Louis Nodel, epoux : déjà M${jean} .*Anne Vidal, epouse : déjà M${anne} .*Jean Nodel, pere de l'epoux : déjà M${pere} `)); return true; });
  non([{ role: 'marié', nom: 'Nodell', prenoms: 'Louis' }], new RegExp(`déjà M${jean} `)); non([{ role: 'epouse', prenoms: 'Anne' }], new RegExp(`déjà M${anne} `));
  assert.equal(cites(), 3); assert.equal(lireActe(a, id).lieu, 'Valfictif', 'refusé : rien n’est écrit');
  L.enregistrer(a, { id, mentions: [{ id: jean, age: '26 ans' }, { id: anne }, { id: pere }] }); assert.equal(cites(), 3); assert.equal(lireActe(a, id).mentions[0].age, '26 ans');
  L.enregistrer(a, { id, mentions: [{ role: 'temoin', nom: 'Roux', prenoms: 'Paul' }] }); assert.equal(cites(), 4, 'une personne oubliée s’ajoute');
  L.enregistrer(a, { id, mentions: [{ id: jean }, { id: pere }, { role: 'temoin', nom: 'Nodel', prenoms: 'Jean' }] }); assert.equal(cites(), 5, 'un vrai homonyme, les autres étant cités');
  L.enregistrer(a, { id, mentions: [COUPLE[1]] }, { auteur: 'Utilisateur' }); assert.equal(cites(), 6, 'l’utilisateur n’est jamais bloqué');
});
