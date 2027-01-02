import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lireReglages, listerArbres, ouvrirArbre } from '../../../commun/base.js';
import { importerFamille } from '../../arbre/contrat.js';
import { actesAValider, lireIndividus } from '../../validation/contrat.js';
import { creer, creerExemple, verifier } from '../contrat.js';

const base = { arbre: 'Dupont', nom: 'Dupont', prenoms: 'Jeanne Marie', sexe: 'f', naissance: '3 mai 1980, Lille' };
test('un arbre neuf : personne de départ, modèles, arbre par défaut ; relancer l’import ne double rien', () => {
  const p = join(mkdtempSync(join(tmpdir(), 'dem-')), 'arbres'), r = creer(base, p); assert.equal(r.nom, 'dupont'); assert.ok(r.parDefaut); assert.equal(lireReglages(p).arbre, 'dupont');
  for (const f of ['recherche/famille.md', 'recherche/reprise.md', 'recherche/demandes/MODELE.md', 'arbre.ged']) assert.ok(existsSync(join(r.dossier, f)), f);
  const a = ouvrirArbre('dupont', p), lire = () => lireIndividus(a).individus; let [i, ...reste] = lire(); assert.equal(reste.length, 0); assert.deepEqual([i.nom, i.prenoms, i.sexe], ['Dupont', 'Jeanne Marie', 'F']); assert.equal(i.faits[0].lieu, 'Lille');
  importerFamille(a, join(r.dossier, 'recherche/famille.md')); [i, ...reste] = lire(); assert.equal(reste.length, 0); assert.equal(i.sexe, 'F', 'le sexe donné au départ reste');
  assert.equal(creer({ ...base, arbre: 'martin' }, p).parDefaut, false); assert.equal(lireReglages(p).arbre, 'dupont'); assert.deepEqual(listerArbres(p), ['dupont', 'martin']);
});
test('refus : arbre existant, nom d’arbre ou identité invalides ; rien n’est créé', () => {
  const p = join(mkdtempSync(join(tmpdir(), 'dem-')), 'arbres'); for (const x of [{ arbre: '../x' }, { arbre: 'é' }, { nom: '' }, { prenoms: ' ' }, { sexe: 'X' }]) assert.throws(() => creer({ ...base, ...x }, p)); assert.deepEqual(listerArbres(p), []);
  const { dossier } = creer(base, p), avant = readFileSync(join(dossier, 'recherche/famille.md'), 'utf8'); assert.throws(() => creer({ ...base, nom: 'Autre' }, p), /existe déjà/); assert.equal(readFileSync(join(dossier, 'recherche/famille.md'), 'utf8'), avant);
});
test('la machine : Node et sharp sont requis, le reste se signale', async () => { const l = await verifier(); assert.deepEqual(l.filter((x) => x.requis).map((x) => [x.nom, x.present]), [['Node', +process.versions.node.split('.')[0] >= 26], ['sharp', true]]); assert.equal(l.length, 4); });
test('l’arbre d’exemple : cinq personnes, deux actes à valider ; il ne devient pas l’arbre par défaut', () => { const p = join(mkdtempSync(join(tmpdir(), 'dem-')), 'arbres'), r = creerExemple(p); assert.equal(r.personnes, 5); assert.equal(lireReglages(p).arbre, undefined); const a = ouvrirArbre('exemple', p); assert.equal(actesAValider(a).filter((x) => !x.valide).length, 2); assert.equal(lireIndividus(a).individus.length, 5); });
