import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { sauvegarder } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { declarer } from '../../validation/contrat.js';
import { indexer, sosa } from '../../arbre/contrat.js';
import { ouvrirReunion, ajouterArbre, proposerDoublons, traiterDecisions, annuler, reexaminer, reunir } from '../contrat.js';

const racine = () => mkdtempSync(join(tmpdir(), 'fus-')), s = [{ libelle: 'Essai' }], conf = { confiance: 'declare', sources: s };
const pers = (a, cle, prenoms, nom, sexe, naissance, x = {}) => declarer(a, { origine: cle, prenoms, nom, sexe, faits: naissance ? [{ type: 'NAISSANCE', date: naissance, lieu: 'Fictiflers', ...conf }] : [], parents: Object.entries({ pere: x.pere, mere: x.mere }).filter(([, id]) => id).map(([role, id]) => ({ id, role, ...conf })), unions: x.conjoint ? [{ conjoint: x.conjoint, faits: [], ...conf }] : [] });
/** Arbre 1 : enfant < Rémi < Paul < Jean Commun. Arbre 2 : épouse < Luc < Jean Commun, chacun avec sa fiche. */
function jeu(d) {
  const a = ouvrirArbre('un', d), b = ouvrirArbre('deux', d), A = {}, B = {};
  A.jean = pers(a, 'j', 'Jean', 'Lefèvre', 'M', '3 mai 1850'); A.paul = pers(a, 'p', 'Paul', 'Lefèvre', 'M', '1880', { pere: A.jean });
  A.epouse = pers(a, 'e', 'Claire', 'Lefèvre', 'F', '7 juin 1912'); A.remi = pers(a, 'r', 'Rémi', 'Lefèvre', 'M', '1910', { pere: A.paul, conjoint: A.epouse }); A.enfant = pers(a, 'x', 'Anne', 'Lefèvre', 'F', '1940', { pere: A.remi, mere: A.epouse });
  B.jean = pers(b, 'j', 'Jean Marie', 'Lefebvre', 'M', '3 mai 1850'); B.luc = pers(b, 'l', 'Luc', 'Lefebvre', 'M', '1883', { pere: B.jean }); B.epouse = pers(b, 'e', 'Claire', 'Lefebvre', 'F', '7 juin 1912', { pere: B.luc });
  return { a, b, A, B };
}
const somme = (d, n) => createHash('sha256').update(readFileSync(join(d, n, 'base.sqlite'))).digest('hex');
const decider = (r, mot, filtre = () => true) => { for (const f of readdirSync(join(r.dossier, 'a-valider'))) { const c = join(r.dossier, 'a-valider', f), t = readFileSync(c, 'utf8'); if (filtre(t)) writeFileSync(c, t.replace(/^decision: .*$/m, `decision: ${mot}`)); } };
const photo = (r) => { const l = reunir(r); return JSON.stringify([l.individus, l.unions, l.filiations, [...l.actes], l.alias]); };
const reunis = (r) => r.db.prepare("SELECT id,a,b FROM equivalences WHERE statut='valide'").all();

test('un doublon se propose du latin au français, jamais entre un homme et une femme', async () => {
  const d = racine(), a = ouvrirArbre('un', d), b = ouvrirArbre('deux', d); pers(a, 'j', 'Jacobus', 'Verbrughe', 'M', '3 mai 1750'); pers(b, 'j', 'Jacques', 'Verbruge', 'M', '3 mai 1750'); pers(a, 'f', 'Joanna', 'Roux', null, '7 juin 1760'); pers(b, 'f', 'Joannes', 'Roux', null, '7 juin 1760'); a.db.close(); b.db.close();
  const r = ouvrirReunion(join(d, 'fusion')); for (const n of ['un', 'deux']) await ajouterArbre(r, n, { parent: d }); assert.equal(proposerDoublons(r).proposees, 1);
});
test('deux arbres réunis, numérotés, puis séparés sans différence', async () => {
  const d = racine(), { A, B, a, b } = jeu(d), r = ouvrirReunion(join(d, 'fusion')); a.db.close(); b.db.close();
  await ajouterArbre(r, 'un', { parent: d, responsable: 'Rémi' }); await ajouterArbre(r, 'deux', { parent: d });
  const avant = photo(r), sommes = ['un', 'deux'].map((n) => somme(d, n));
  assert.equal(proposerDoublons(r).proposees, 2);
  assert.equal(reunir(r).individus.length, 8); // rien n'est réuni sans l’utilisateur
  assert.deepEqual(traiterDecisions(r).valide, []);
  decider(r, 'valide'); assert.equal(traiterDecisions(r).valide.length, 2);
  const lot = reunir(r), ix = indexer(lot), num = sosa(ix, A.enfant);
  assert.equal(lot.individus.length, 6);
  assert.deepEqual([num.get(A.remi), num.get(A.epouse), num.get(A.jean)], [[2n], [3n], [8n, 12n]]);
  // Les anciens liens restent valables, l'autre graphie est gardée.
  assert.equal(lot.alias[B.jean], A.jean); assert.ok(ix.index.get(A.jean).faits.some((f) => f.type === 'NOM' && /Marie/.test(f.valeur)));
  assert.equal(ix.index.get(A.jean).faits.filter((f) => f.type === 'NAISSANCE').length, 1);
  assert.equal(proposerDoublons(r).proposees, 0);

  // Un ajout après la réunion, puis la séparation complète.
  const c = ouvrirArbre('deux', d); pers(c, 'n', 'Eve', 'Tardive', 'F', '1890'); c.db.close();
  for (const e of reunis(r)) annuler(r, e.id, 'essai');
  const fin = JSON.parse(photo(r)), debut = JSON.parse(avant); fin[0] = fin[0].filter((i) => i.prenoms !== 'Eve'); assert.deepEqual(fin, debut);
  assert.equal(somme(d, 'un'), sommes[0]); assert.equal(proposerDoublons(r).proposees, 0);
});
test('conflits : deux pères et dates incompatibles bloquent et sont expliqués ; réunir le père débloque', async () => {
  const d = racine(), a = ouvrirArbre('un', d), b = ouvrirArbre('deux', d), r = ouvrirReunion(join(d, 'f'));
  const p1 = pers(a, 'p', 'Paul', 'Petit', 'M', '1er mars 1820'), p2 = pers(b, 'p', 'Paul', 'Petit', 'M', '1er mars 1820');
  pers(a, 'e', 'Rose', 'Petit', 'F', '2 mai 1850', { pere: p1 }); pers(b, 'e', 'Rose', 'Petit', 'F', '2 mai 1850', { pere: p2 });
  a.db.close(); b.db.close(); await ajouterArbre(r, 'un', { parent: d }); await ajouterArbre(r, 'deux', { parent: d }); proposerDoublons(r);
  const rose = (t) => /^# Rose/m.test(t); decider(r, 'valide', rose);
  const x = traiterDecisions(r); assert.equal(x.bloquees.length, 1); assert.match(x.bloquees[0], /Deux pères/); assert.equal(reunis(r).length, 0);
  decider(r, 'valide'); assert.equal(traiterDecisions(r).valide.length, 2);
});
test('boucle entre générations refusée', async () => {
  const d = racine(), a = ouvrirArbre('un', d), b = ouvrirArbre('deux', d), r = ouvrirReunion(join(d, 'f'));
  // Arbre 1 : Marc père de Jules. Arbre 2 : Jules père de Marc. Aucune date pour trahir l'erreur.
  const m1 = pers(a, 'm', 'Marc', 'Rond', 'M'), j1 = pers(a, 'j', 'Jules', 'Rond', 'M', null, { pere: m1 }), j2 = pers(b, 'j', 'Jules', 'Rond', 'M'), m2 = pers(b, 'm', 'Marc', 'Rond', 'M', null, { pere: j2 });
  a.db.close(); b.db.close(); await ajouterArbre(r, 'un', { parent: d }); await ajouterArbre(r, 'deux', { parent: d });
  const { conflits, lireLots } = await import('../interne/reunion.js'), lots = lireLots(r);
  assert.deepEqual(conflits(lots, [], { a: m1, b: m2 }), []); assert.ok(conflits(lots, [{ a: m1, b: m2 }], { a: j1, b: j2 }).length);
});
test('archive reçue, puis mise à jour : ni doublon ni équivalence perdue', async () => {
  const d = racine(), ailleurs = racine(), { a, b, A, B } = jeu(d); a.db.close();
  const r = ouvrirReunion(join(d, 'f')), envoyer = async () => (await sauvegarder(b, racine())).archive;
  await ajouterArbre(r, 'un', { parent: d }); await ajouterArbre(r, await envoyer(), { responsable: 'Cousine' }); proposerDoublons(r); decider(r, 'valide'); traiterDecisions(r);
  pers(b, 'n', 'Eve', 'Tardive', 'F', '1890'); await ajouterArbre(r, await envoyer());
  const lot = reunir(r); assert.equal(lot.individus.length, 7); assert.equal(lot.alias[B.epouse], A.epouse); assert.equal(proposerDoublons(r).proposees, 0); assert.ok(ailleurs);
});
test('rejet retenu ; décision sur des données périmées non appliquée', async () => {
  const d = racine(), { a, b } = jeu(d), r = ouvrirReunion(join(d, 'f')); a.db.close(); await ajouterArbre(r, 'un', { parent: d }); await ajouterArbre(r, 'deux', { parent: d }); proposerDoublons(r);
  decider(r, 'rejete', (t) => /^# Claire/m.test(t)); const [refus] = traiterDecisions(r).rejete; assert.equal(proposerDoublons(r).proposees, 1);
  assert.equal(reexaminer(r, refus.slice(0, 8)).proposees, 2);
  decider(r, 'valide', (t) => /^# Jean/m.test(t)); declarer(b, { origine: 'j', faits: [{ type: 'METIER', valeur: 'meunier', ...conf }] });
  const x = traiterDecisions(r); assert.equal(x.valide.length, 0); assert.match(x.anomalies[0], /modifiées/);
});
test('même acte dans deux arbres : proposé malgré des prénoms différents', async () => {
  const { enregistrerRegistre, enregistrerVue, ...M } = await import('../../memoire/contrat.js'), enregistrerActe = sansPorte(M.enregistrerActe), { proposer } = await import('../../validation/contrat.js');
  const d = racine(), r = ouvrirReunion(join(d, 'f'));
  for (const [n, prenoms] of [['un', 'Pierre'], ['deux', 'Auguste']]) {
    const a = ouvrirArbre(n, d), v = await enregistrerVue(a, { registre: enregistrerRegistre(a, { site: 'AD59', commune: 'Fictiflers', cote: '3 E 1' }), numero: 7 });
    const x = enregistrerActe(a, { type: 'naissance', date: '3 mai 1850', texte: 't', lecture: 'complete', zones: { [v.id]: [0, 0, 100, 50] }, vues: [v.id], mentions: [{ role: 'enfant', nom: 'Roux', prenoms }] });
    proposer(a, { nom: 'Roux', prenoms, sexe: 'M', avis: 'a', preuves: 'p', mentions: [{ id: x.mentions[0], confiance: 'probable' }], faits: [{ type: 'NAISSANCE', date: '3 mai 1850', confiance: 'prouve', sources: [x.id] }] });
    a.db.close(); await ajouterArbre(r, n, { parent: d });
  }
  assert.equal(proposerDoublons(r).proposees, 1);
  assert.match(readFileSync(join(r.dossier, 'a-valider', readdirSync(join(r.dossier, 'a-valider'))[0]), 'utf8'), /même acte/);
});
test('un doublon se reconnaît par le nom de naissance', () => {
  const d = racine(), a = ouvrirArbre('un', d), b = ouvrirArbre('deux', d), r = ouvrirReunion(join(d, 'fusion'));
  const x = pers(a, 'v', 'Pierre', 'Nodel', 'M', '1er juin 1871'), y = pers(b, 'v', 'Pierre', 'Bagot', 'M', '1er juin 1871'); declarer(b, { origine: 'v', faits: [{ type: 'NOM_NAISSANCE', valeur: 'Nodel', ...conf }] }); a.db.close(); b.db.close();
  return ajouterArbre(r, 'un', { parent: d }).then(() => ajouterArbre(r, 'deux', { parent: d })).then(() => { assert.ok(x !== y); assert.equal(proposerDoublons(r).proposees, 1); });
});
