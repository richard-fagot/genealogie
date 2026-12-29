// La valeur finale d'une fiche : l’utilisateur, puis Claude, puis une règle fixe (décision 029).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { naissance } from '../../../commun/vie.js';
import { enregistrerActe } from '../../memoire/contrat.js';
import * as V from '../contrat.js';

function victor() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'arb-'))), acte = (type, date, prenoms) => enregistrerActe(a, { type, date, lieu: 'Gensac', texte: `${prenoms} Roux`, lecture: 'complete', mentions: [{ role: 'enfant', prenoms, nom: 'Roux' }] });
  const m = acte('mariage', '4 mai 1868', 'Victor'), n = acte('naissance', '3 mars 1845', 'Victor Louis'), s = (x) => ({ confiance: 'prouve', sources: [x.id] });
  const d = { nom: 'Roux', prenoms: 'Victor', sexe: 'M', avis: 'Sûr.', preuves: 'Actes.', faits: [{ type: 'NAISSANCE', date: 'vers 1838', ...s(m) }, { type: 'NAISSANCE', date: '3 mars 1845', lieu: 'Gensac', ...s(n) }, { type: 'METIER', valeur: 'laboureur', ...s(m) }], mentions: [m, n].map((x) => ({ id: x.mentions[0], confiance: 'prouve' })) };
  const id = V.proposer(a, d).id; return { a, id, d, m: m.id, n: n.id };
}
const lui = ({ a, id }) => V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.find((i) => i.id === id), nes = (f) => lui(f).faits.filter((x) => x.type === 'NAISSANCE').map((x) => x.date);
const geste = (f, rubrique, o, auteur = 'Utilisateur') => V.arbitrer(f.a, f.id, { sujet: `${f.id}/${rubrique}`, ...o }, auteur), dit = (f, r) => V.arbitragesDe(f.a, f.id)[`${f.id}/${r}`];

test('sans choix, la règle retient l’acte de l’événement, le dit, et l’âge la suit', () => {
  const f = victor(); assert.deepEqual(nes(f), ['3 mars 1845', 'vers 1838']);
  assert.match(dit(f, 'naissance').regle, /plutôt que « vers 1838 » \(mariage A\d+\) : l’acte de l’événement/); const b = naissance(lui(f)); assert.equal(b.min, b.max);
  assert.match(V.commandes['a-justifier'].faire(f.a), /naissance : retenu 3 mars 1845/);
});
test('L’utilisateur passe avant Claude, qui passe avant la règle ; annuler rend l’état d’avant', () => {
  const f = victor(); geste(f, 'naissance', { geste: 'choisir', valeur: 'vers 1838||', texte: 'Âge dit deux fois.' }, 'Claude'); assert.equal(nes(f)[0], 'vers 1838'); assert.equal(dit(f, 'naissance').par, 'Claude');
  geste(f, 'naissance', { geste: 'choisir', valeur: '3 mars 1845|Gensac|' }); assert.equal(nes(f)[0], '3 mars 1845'); assert.equal(dit(f, 'naissance').par, 'Utilisateur'); assert.equal(V.commandes['a-justifier'].faire(f.a), 'Rien à justifier.');
  geste(f, 'naissance', { geste: 'annuler', nature: 'choix' }); assert.equal(nes(f)[0], 'vers 1838');
  assert.throws(() => geste(f, 'naissance', { geste: 'choisir', valeur: '1900||' }), /plus dans les actes/);
});
test('une valeur saisie demande une phrase, reste « à prouver » et ne touche pas aux actes', () => {
  const f = victor(); assert.throws(() => geste(f, 'naissance', { geste: 'saisir', date: '1846' }), /d’où tu tiens/); assert.throws(() => geste(f, 'naissance', { geste: 'saisir', date: 'jadis', texte: 'x' }), /Date illisible/);
  geste(f, 'naissance', { geste: 'saisir', date: '1846', lieu: 'Rodez', texte: 'Livret de famille.' }); const [n] = lui(f).faits.filter((x) => x.type === 'NAISSANCE');
  assert.equal(n.date, '1846'); assert.equal(V.etatDonnee(n.sources), 'a_prouver'); assert.deepEqual(nes(f), ['1846', '3 mars 1845', 'vers 1838']);
  assert.throws(() => geste(f, 'deces', { geste: 'saisir', date: '1900', texte: 'x' }, 'Claude'), /Geste inconnu/);
  geste(f, 'deces', { geste: 'saisir', date: '1900', texte: 'Mon père le disait.' }); assert.ok(lui(f).faits.some((x) => x.type === 'DECES' && x.date === '1900'));
});
test('un nom choisi par l’utilisateur s’affiche partout, et un dossier de Claude ne le change plus', () => {
  const f = victor(); geste(f, 'prenoms', { geste: 'choisir', valeur: 'Victor Louis' }); assert.equal(lui(f).prenoms, 'Victor Louis'); assert.equal(V.dossier(f.a, f.id).individu.prenoms, 'Victor Louis');
  V.proposer(f.a, { ...f.d, id: f.id }); assert.equal(lui(f).prenoms, 'Victor Louis'); assert.throws(() => V.proposer(f.a, { ...f.d, id: f.id, prenoms: 'Hector' }), /retenu sur la fiche/);
  geste(f, 'prenoms', { geste: 'annuler', nature: 'choix' }); assert.equal(lui(f).prenoms, 'Victor');
});
test('un doute demande une phrase, marque la donnée, et se lève ; un métier ne se choisit pas', () => {
  const f = victor(), sujet = V.sujetDe(f.id, { type: 'METIER', valeur: 'laboureur' }), poser = (o) => V.arbitrer(f.a, f.id, { sujet, ...o }, 'Utilisateur'), metier = () => lui(f).faits.find((x) => x.type === 'METIER');
  assert.throws(() => poser({ geste: 'douter' }), /douter/); poser({ geste: 'douter', texte: 'Un homonyme ?' }); assert.equal(metier().doute, true); assert.match(V.commandes.doutes.faire(f.a), /DOUTE .*Un homonyme/);
  poser({ geste: 'annuler', nature: 'doute' }); assert.equal(metier().doute, undefined); assert.throws(() => poser({ geste: 'choisir', valeur: 'x' }), /Plusieurs valeurs/);
  assert.throws(() => V.arbitrer(f.a, f.id, { sujet: 'autre/nom', geste: 'douter', texte: 'x' }, 'Utilisateur'), /pas sur la fiche/);
});
test('une justification de Claude ne vaut que pour les valeurs qu’elle a vues', () => {
  const f = victor(); geste(f, 'naissance', { geste: 'justifier', texte: 'L’âge du mariage est arrondi.' }, 'Claude'); assert.equal(dit(f, 'naissance').par, 'Claude'); assert.equal(V.commandes['a-justifier'].faire(f.a), 'Rien à justifier.');
  V.proposer(f.a, { ...f.d, id: f.id, faits: [...f.d.faits, { type: 'NAISSANCE', date: '1850', confiance: 'possible', sources: ['arbre en ligne'] }] }); assert.equal(dit(f, 'naissance').par, undefined); assert.match(V.commandes['a-justifier'].faire(f.a), /naissance/);
});
