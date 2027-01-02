// La valeur finale d'une fiche : l’utilisateur, puis Claude, puis une règle fixe (décisions 029 et 031).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { naissance } from '../../../commun/vie.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

function victor() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'arb-'))), acte = (type, date, prenoms) => enregistrerActe(a, { type, date, lieu: 'Valfictif', texte: `${prenoms} Roux`, lecture: 'complete', mentions: [{ role: 'enfant', prenoms, nom: 'Roux' }] });
  const m = acte('mariage', '4 mai 1868', 'Victor'), n = acte('naissance', '3 mars 1845', 'Victor Louis'), s = (x) => ({ confiance: 'prouve', sources: [x.id] });
  const d = { nom: 'Roux', prenoms: 'Victor', sexe: 'M', avis: 'Sûr.', preuves: 'Actes.', faits: [{ type: 'NAISSANCE', date: 'vers 1838', ...s(m) }, { type: 'NAISSANCE', date: '3 mars 1845', lieu: 'Valfictif', ...s(n) }, { type: 'METIER', valeur: 'laboureur', ...s(m) }], mentions: [m, n].map((x) => ({ id: x.mentions[0], confiance: 'prouve' })) };
  const id = V.proposer(a, d).id; return { a, id, d, m: m.id, n: n.id };
}
const lui = ({ a, id }) => V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.find((i) => i.id === id), nes = (f) => lui(f).faits.filter((x) => x.type === 'NAISSANCE').map((x) => x.date);
const geste = (f, rubrique, o, auteur = 'Utilisateur') => V.arbitrer(f.a, f.id, { sujet: `${f.id}/${rubrique}`, ...o }, auteur), dit = (f, r) => V.arbitragesDe(f.a, f.id)[`${f.id}/${r}`];

test('sans choix, la règle retient l’acte de l’événement, le dit, et l’âge la suit', () => {
  const f = victor(); assert.deepEqual(nes(f), ['3 mars 1845', 'vers 1838']);
  assert.match(dit(f, 'naissance').regle, /^Règle automatique : l’acte de l’événement$/); const b = naissance(lui(f)); assert.equal(b.min, b.max);
  assert.match(V.commandes['a-justifier'].faire(f.a), /naissance : retenu 3 mars 1845/);
});
test('L’utilisateur passe avant Claude, qui passe avant la règle ; annuler rend l’état d’avant', () => {
  const f = victor(); geste(f, 'naissance', { geste: 'choisir', valeur: 'vers 1838||', texte: 'Âge dit deux fois.' }, 'Claude'); assert.equal(nes(f)[0], 'vers 1838'); assert.equal(dit(f, 'naissance').par, 'Claude');
  geste(f, 'naissance', { geste: 'choisir', valeur: '3 mars 1845|Valfictif|' }); assert.equal(nes(f)[0], '3 mars 1845'); assert.equal(dit(f, 'naissance').par, 'Utilisateur'); assert.equal(V.commandes['a-justifier'].faire(f.a), 'Rien à justifier.');
  geste(f, 'naissance', { geste: 'annuler', nature: 'choix' }); assert.equal(nes(f)[0], 'vers 1838');
  assert.throws(() => geste(f, 'naissance', { geste: 'choisir', valeur: '1900||' }), /plus dans les actes/);
});
test('une valeur saisie demande une phrase, reste « à prouver » et ne touche pas aux actes', () => {
  const f = victor(); assert.throws(() => geste(f, 'naissance', { geste: 'saisir', date: '1846' }), /d’où tu tiens/); assert.throws(() => geste(f, 'naissance', { geste: 'saisir', date: 'jadis', texte: 'x' }), /Date illisible/);
  geste(f, 'naissance', { geste: 'saisir', date: '1846', lieu: 'Fictirodez', texte: 'Livret de famille.' }); const [n] = lui(f).faits.filter((x) => x.type === 'NAISSANCE');
  assert.equal(n.date, '1846'); assert.equal(V.etatDonnee(n.sources), 'a_prouver'); assert.deepEqual(nes(f), ['1846', '3 mars 1845', 'vers 1838']);
  assert.throws(() => geste(f, 'deces', { geste: 'saisir', date: '1900', texte: 'x' }, 'Claude'), /réservé/);
  geste(f, 'deces', { geste: 'saisir', date: '1900', texte: 'Mon père le disait.' }); assert.ok(lui(f).faits.some((x) => x.type === 'DECES' && x.date === '1900'));
});
test('règle fixe : le baptême original l’emporte sur la naissance reconstituée ; lever un doute garde l’explication', () => {
  const f = victor(), A = (type, date, plus) => enregistrerActe(f.a, { type, date, texte: `${type} de Paul Roux, ${date}`, lecture: 'complete', mentions: [{ role: 'enfant', prenoms: 'Paul', nom: 'Roux' }], ...plus }), n = A('naissance', '5 mai 1850', { reference: 'État civil reconstitué' }), b = A('bapteme', '4 mai 1850'), sur = (x) => ({ confiance: 'prouve', sources: [x.id] });
  const { id } = V.proposer(f.a, { nom: 'Roux', prenoms: 'Paul', sexe: 'M', avis: 'Sûr.', preuves: 'Actes.', mentions: [n, b].map((x) => ({ id: x.mentions[0], confiance: 'prouve' })), faits: [{ type: 'NAISSANCE', date: '5 mai 1850', ...sur(n) }, { type: 'NAISSANCE', date: '4 mai 1850', ...sur(b) }] }), e = () => V.arbitragesDe(f.a, id)[`${id}/naissance`];
  assert.equal(e().valeurs.find((v) => v.retenu).texte, '4 mai 1850'); assert.match(e().regle, /original/);
  const poser = (o) => V.arbitrer(f.a, id, { sujet: `${id}/naissance`, ...o }, 'Utilisateur'); assert.throws(() => poser({ geste: 'choisir', valeur: '4 mai 1850||', doute: false }), /pourquoi/); poser({ geste: 'choisir', valeur: '4 mai 1850||', doute: true, texte: 'Pas sûr' }); assert.equal(e().doute, 'Pas sûr'); poser({ geste: 'annuler', nature: 'doute', texte: 'Original, donc sûr' }); assert.ok(!e().doute); assert.equal(e().fil[0].texte, 'Original, donc sûr');
});
test('un nom choisi par l’utilisateur s’affiche partout, et un dossier de Claude ne le change plus', () => {
  const f = victor(); geste(f, 'prenoms', { geste: 'choisir', valeur: 'Victor Louis' }); assert.equal(lui(f).prenoms, 'Victor Louis'); assert.equal(V.dossier(f.a, f.id).individu.prenoms, 'Victor Louis');
  V.proposer(f.a, { ...f.d, id: f.id }); assert.equal(lui(f).prenoms, 'Victor Louis'); assert.throws(() => V.proposer(f.a, { ...f.d, id: f.id, prenoms: 'Hector' }), /retenu sur la fiche/);
  geste(f, 'prenoms', { geste: 'annuler', nature: 'choix' }); assert.equal(lui(f).prenoms, 'Victor');
});
test('un doute demande une phrase, reste dans le fil une fois levé ; un métier ne se choisit pas', () => {
  const f = victor(), sujet = V.sujetDe(f.id, { type: 'METIER', valeur: 'laboureur' }), poser = (o, qui = 'Utilisateur') => V.arbitrer(f.a, f.id, { sujet, ...o }, qui), metier = () => V.arbitragesDe(f.a, f.id)[sujet];
  assert.throws(() => poser({ geste: 'douter' }), /doute/); poser({ geste: 'douter', texte: 'Un homonyme ?' }); assert.equal(metier().doute, 'Un homonyme ?'); assert.deepEqual(metier().fil.map((x) => [x.auteur, x.nature, x.texte]), [['Utilisateur', 'doute', null]]); assert.match(V.commandes.doutes.faire(f.a), /DOUTE .*Un homonyme/);
  assert.throws(() => poser({ geste: 'douter', texte: 'Encore' }), /déjà en cours/); assert.throws(() => poser({ geste: 'douter', texte: 'x' }, 'Claude'), /réservé/);
  poser({ geste: 'annuler', nature: 'doute' }); assert.equal(metier().doute, undefined); assert.deepEqual(metier().fil.map((x) => [x.nature, x.texte]), [['doute_leve', null], ['doute', 'Un homonyme ?']]);
  assert.throws(() => poser({ geste: 'annuler', nature: 'doute' }), /Aucun doute/); assert.throws(() => poser({ geste: 'choisir', valeur: 'x' }), /Plusieurs valeurs/); assert.equal(metier().valeurs, undefined);
  for (const s of ['autre/nom', `${f.id}/METIER/inconnu`]) assert.throws(() => V.arbitrer(f.a, f.id, { sujet: s, geste: 'justifier', texte: 'x' }, 'Utilisateur'), /pas sur la fiche/);
});
test('une justification s’ajoute, signée et datée, sans rien décider ; elle ne se modifie ni ne se supprime', () => {
  const f = victor(); geste(f, 'naissance', { geste: 'justifier', texte: 'Un.' }, 'Claude'); geste(f, 'naissance', { geste: 'justifier', texte: 'Deux.' }); const x = dit(f, 'naissance');
  assert.deepEqual(x.fil.map((y) => [y.auteur, y.texte]), [['Utilisateur', 'Deux.'], ['Claude', 'Un.']]); assert.ok(x.fil.every((y) => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(y.le))); assert.equal(x.par, undefined); assert.deepEqual(nes(f), ['3 mars 1845', 'vers 1838']);
  assert.throws(() => geste(f, 'naissance', { geste: 'justifier', texte: ' ' }), /nécessaire/); assert.throws(() => f.a.db.exec("UPDATE justifications SET texte='x'"), /ne se modifie pas/); assert.throws(() => f.a.db.exec('DELETE FROM justifications'), /ne se supprime pas/);
});
test('ce que Claude a écrit pour d’autres dates est caduc, et son choix tombe ; pas ce que dit l’utilisateur', () => {
  const f = victor(); geste(f, 'naissance', { geste: 'choisir', valeur: 'vers 1838||', texte: 'L’âge du mariage.' }, 'Claude'); geste(f, 'naissance', { geste: 'justifier', texte: 'Je le crois.' }); assert.equal(nes(f)[0], 'vers 1838'); assert.equal(V.commandes['a-justifier'].faire(f.a), 'Rien à justifier.');
  // Une lecture des seuls éléments validés voit moins de valeurs : le choix n'est pas caduc pour autant.
  f.a.db.exec("UPDATE individus SET statut='valide'"); f.a.db.exec("UPDATE faits SET statut='valide' WHERE date='vers 1838'"); f.a.db.exec("UPDATE faits SET statut='valide' WHERE date='3 mars 1845'"); assert.equal(V.lireIndividus(f.a).individus[0].faits.find((x) => x.type === 'NAISSANCE').date, 'vers 1838');
  f.a.db.prepare("INSERT INTO faits(individu_id,type,date,porteur,confiance,statut) VALUES(?,'NAISSANCE','1850',?,'possible','propose')").run(f.id, f.id);
  assert.equal(nes(f)[0], '3 mars 1845'); assert.equal(V.lireIndividus(f.a).individus[0].faits.find((x) => x.type === 'NAISSANCE').date, '3 mars 1845'); assert.deepEqual(dit(f, 'naissance').fil.map((x) => !!x.caduque), [false, true]); assert.match(V.commandes['a-justifier'].faire(f.a), /naissance/);
});
test('deux lieux qui se contredisent se choisissent à part, sans changer la date ; une variante d’écriture ne compte pas', () => {
  const f = victor(), ajouter = (lieu) => V.proposer(f.a, { ...f.d, id: f.id, faits: [...f.d.faits, { type: 'NAISSANCE', date: '3 mars 1845', lieu, confiance: 'possible', sources: ['arbre en ligne'] }] }), ne = () => lui(f).faits.find((x) => x.type === 'NAISSANCE');
  ajouter('Valfictif, Gironde'); assert.equal(dit(f, 'naissance/lieu'), undefined); ajouter('Fictirodez'); assert.deepEqual(dit(f, 'naissance/lieu').valeurs.map((v) => [v.valeur, v.retenu]), [['Valfictif', true], ['Fictirodez', false]]); assert.deepEqual(dit(f, 'naissance').valeurs.map((v) => v.texte), ['3 mars 1845', 'vers 1838']);
  geste(f, 'naissance/lieu', { geste: 'choisir', valeur: 'Fictirodez' }); assert.deepEqual([ne().date, ne().lieu], ['3 mars 1845', 'Fictirodez']); assert.equal(dit(f, 'naissance').par, undefined); assert.equal(dit(f, 'naissance/lieu').par, 'Utilisateur');
  geste(f, 'naissance', { geste: 'choisir', valeur: '3 mars 1845|Valfictif|' }); assert.equal(ne().lieu, 'Fictirodez'); geste(f, 'naissance', { geste: 'choisir', valeur: 'vers 1838||' }); assert.deepEqual([ne().date, ne().lieu], ['vers 1838', 'Fictirodez']);
  geste(f, 'naissance/lieu', { geste: 'annuler', nature: 'choix' }); assert.equal(ne().lieu, null); geste(f, 'naissance', { geste: 'annuler', nature: 'choix' }); assert.deepEqual([ne().date, ne().lieu], ['3 mars 1845', 'Valfictif']);
});
test('l’ancienne table se reprend telle quelle, et bloque la lecture tant que ce n’est pas fait', () => {
  const f = victor(); f.a.db.exec('CREATE TABLE arbitrages(sujet TEXT, individu_id TEXT, auteur TEXT, nature TEXT, valeur TEXT, texte TEXT, le TEXT, PRIMARY KEY(sujet, auteur, nature))'); const poser = f.a.db.prepare("INSERT INTO arbitrages VALUES(?,?,?,?,?,?,'2026-12-27 10:00:00')"), s = `${f.id}/naissance`;
  poser.run(s, f.id, 'Claude', 'justification', '3 mars 1845|Valfictif|\nvers 1838||', 'Arrondi.'); poser.run(s, f.id, 'Utilisateur', 'doute', null, 'Un cousin ?'); poser.run(`${f.id}/prenoms`, f.id, 'Utilisateur', 'choix', 'Victor Louis', null);
  assert.throws(() => lui(f), /reprendre-justifications/); assert.match(V.commandes['reprendre-justifications'].faire(f.a, {}), /à reprendre/); assert.match(V.commandes['reprendre-justifications'].faire(f.a, { confirmer: true }), /"phrases":2.*"phrases":2/);
  assert.equal(lui(f).prenoms, 'Victor Louis'); assert.equal(dit(f, 'naissance').doute, 'Un cousin ?'); assert.ok(dit(f, 'naissance').fil.every((x) => x.le === '2026-12-27 10:00:00' && !x.caduque)); assert.equal(V.commandes['reprendre-justifications'].faire(f.a, { confirmer: true }), 'Rien à reprendre.');
});
