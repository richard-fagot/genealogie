import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut, enregistrerRegistre, enregistrerVue } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { declarer, proposer } from '../../validation/contrat.js';
import * as A from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'act-')));
test('L’utilisateur répond, Claude clôt ; revenir en arrière reste possible avant', () => {
  const a = neuf(), id = A.ajouter(a, { genre: 'entretenir', titre: 'Copier les sauvegardes' }), etat = () => A.lister(a)[0].etat;
  assert.equal(etat(), 'a_faire'); A.repondre(a, id, { issue: 'fait', reponse: ' sur le disque bleu ' }); assert.equal(etat(), 'signalee'); assert.match(A.commandes.bilan.faire(a), /À TRAITER.*« sur le disque bleu »/);
  A.reprendre(a, id); assert.equal(etat(), 'a_faire'); assert.equal(A.lister(a)[0].reponse, null);
  assert.throws(() => A.clore(a, id), /motif/); A.clore(a, id, 'Fait'); assert.equal(etat(), 'close'); assert.throws(() => A.repondre(a, id, { issue: 'fait' }), /close/); assert.throws(() => A.reprendre(a, id), /close/);
});
test('une demande d’image se ferme quand la dernière image arrive', async () => {
  const a = neuf(), r = enregistrerRegistre(a, { site: 'mairie', commune: 'Lille', cote: 'x', type: 'naissances' }), png = await sharp({ create: { width: 9, height: 9, channels: 3, background: 'white' } }).png().toBuffer(), f = join(a.dossier, 'p.png'); await sharp(png).toFile(f);
  const acte = (n) => enregistrerActe(a, { type: 'naissance', date: '1934', texte: 'x' }).id, l = [acte(1), acte(2)]; A.ajouter(a, { genre: 'deposer', titre: 'Scans', actes: l });
  const joindre = async (n, numero) => { const v = await enregistrerVue(a, { registre: r, numero, fichier: f }); enregistrerActe(a, { id: n, vues: [v.id] }); };
  await joindre(l[0], 1); assert.deepEqual([A.lister(a)[0].etat, ...A.lister(a)[0].actes.map((x) => x.manque)], ['a_faire', false, true]);
  await joindre(l[1], 2); assert.equal(A.lister(a)[0].etat, 'close');
});
test('entrées refusées ; acte de famille sans image ni demande signalé', () => {
  const a = neuf(); assert.throws(() => A.ajouter(a, { genre: 'x', titre: 't' }), /Genre/); assert.throws(() => A.ajouter(a, { genre: 'deposer', titre: ' ' }), /Titre/); assert.throws(() => A.ajouter(a, { genre: 'deposer', titre: 't', lien: 'javascript:1' }), /Lien/); assert.throws(() => A.ajouter(a, { genre: 'deposer', titre: 't', actes: [9] }), /A9/);
  const q = A.ajouter(a, { genre: 'repondre', titre: 'Quel jour ?' }); assert.throws(() => A.repondre(a, q, { issue: 'fait' }), /réponse/); assert.throws(() => A.repondre(a, 99, { issue: 'fait' }), /inconnue/); A.repondre(a, q, { issue: 'impossible' });
  const n = enregistrerActe(a, { type: 'naissance', date: '1920', texte: 'x' }).id, moi = declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' }); proposer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', enfants: [{ id: moi, confiance: 'prouve', sources: [n] }] });
  assert.match(A.commandes.bilan.faire(a), new RegExp(`SANS IMAGE ET SANS DEMANDE : A${n}`)); A.ajouter(a, { genre: 'deposer', titre: 'Scan', actes: [n] }); assert.doesNotMatch(A.commandes.bilan.faire(a), /SANS DEMANDE/);
});
