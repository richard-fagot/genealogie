import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut, garderRelecture, lireActe, noterRecherche } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../../validation/contrat.js';
import { comparer } from '../interne/comparer.js';
import { agir, detailler, lister, oublis, reprendre } from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const parents = []; after(() => parents.forEach((p) => rmSync(p, { recursive: true, force: true })));
const ouvrir = (nom = 'essai', parent = null) => { if (!parent) parents.push(parent = mkdtempSync(join(tmpdir(), 'aud-'))); return Object.assign(ouvrirArbre(nom, parent), { parent }); };
const acte = (a, o = {}) => enregistrerActe(a, { type: 'naissance', date: '1850', lieu: 'Valinvent', texte: 'Né le trois mai à Valinvent', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Jean', role: 'enfant' }], ...o });
const utilisateur = (f) => agir({ auteur: 'Utilisateur', contexte: 'site' }, f), lignes = (a, o) => lister([a], o).lignes, compte = (a) => a.db.prepare('SELECT count(*) n FROM audit').get().n;
const donnees = (a, id, decision = 'valide') => V.informations(a, id).groupes.flatMap((g) => g.donnees).map(({ cle, valeur }) => ({ cle, valeur, decision }));

test('un geste laisse une ligne : auteur, contexte, cibles, avant et après', () => {
  const a = ouvrir(), { id } = utilisateur(() => acte(a)); agir({ auteur: 'Claude', contexte: 'relecture' }, () => enregistrerActe(a, { id, texte: 'Né le treize mai à Valinvent' }));
  const [y, x] = lignes(a); assert.deepEqual([x.auteur, x.contexte, x.action, x.arbre], ['Utilisateur', 'site', 'Acte créé', 'essai']); assert.deepEqual([y.auteur, y.contexte, y.action], ['Claude', 'relecture', 'Transcription corrigée']);
  assert.match(y.cibles[0].nom, /^A1 naissance/); const c = detailler(a, y.id).changements[0].champs[0];
  assert.deepEqual([c.avant.filter(([, z]) => z), c.apres.filter(([, z]) => z)], [[['trois', true]], [['treize', true]]]); assert.equal(c.avant.map(([t]) => t).join(''), 'Né le trois mai à Valinvent', 'la version d’avant est gardée en entier'); assert.equal(oublis(a), null);
});
test('réécrit à l’identique : pas de ligne ; un clic sur plusieurs données : une seule', () => {
  const a = ouvrir(), { id, mentions } = acte(a), p = { nom: 'Roux', prenoms: 'Jean', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', mentions: [{ id: mentions[0], confiance: 'prouve' }], faits: [{ type: 'NAISSANCE', date: '1850', confiance: 'prouve', sources: [id] }] };
  const { id: jean } = V.proposer(a, p), n = compte(a); enregistrerActe(a, { id, texte: 'Né le trois mai à Valinvent' }); V.proposer(a, { ...p, id: jean }); assert.equal(compte(a), n);
  const l = donnees(a, id); assert.ok(l.length > 3); utilisateur(() => V.verifier(a, id, l)); assert.equal(compte(a), n + 1); const [x] = lignes(a); assert.match(x.action, new RegExp(`^${l.length} données jugées justes`)); assert.ok(detailler(a, x.id).consequences.some((t) => /^1 personne placée dans l’arbre : .*Roux/i.test(t)));
  assert.ok(lignes(a, { individu: jean })[0].id === x.id, 'le même geste paraît sur la personne'); assert.ok(lignes(a, { acte: id })[0].id === x.id, 'et sur l’acte');
});
test('le journal ne se modifie ni ne s’efface', () => {
  const a = ouvrir(); acte(a);
  for (const q of ["UPDATE audit SET action='x'", 'DELETE FROM audit', 'DELETE FROM audit_cibles', "UPDATE audit_cibles SET nom='x'", "INSERT OR REPLACE INTO audit(id,le,action,detail) VALUES(1,'2026','x','{}')"]) assert.throws(() => a.db.exec(q), /ne se modifie pas/, q);
});
test('trace impossible : le geste est annulé', () => {
  const a = ouvrir(), { id } = acte(a); a.db.exec('DROP TABLE audit_fts'); assert.throws(() => enregistrerActe(a, { id, texte: 'autre' }));
  assert.equal(lireActe(a, id).texte, 'Né le trois mai à Valinvent');
});
test('l’auteur ne déborde pas d’un travail sur l’autre, même mêlés sur le même arbre', async () => {
  const a = ouvrir(), pause = () => new Promise((r) => setTimeout(r, 3));
  const file = (qui, lieu) => agir(qui, async () => { for (let i = 0; i < 5; i++) { await pause(); acte(a, { lieu }); } });
  // L’utilisateur réveille Claude depuis son propre geste : la tâche de fond signe quand même « Claude ».
  let fond; await agir({ auteur: 'Utilisateur', contexte: 'site' }, async () => { fond = file({ auteur: 'Claude', contexte: 'relecture' }, 'Claudeville'); for (let i = 0; i < 5; i++) { await pause(); acte(a, { lieu: 'Utilisateurville' }); } }); await fond;
  const l = lignes(a); assert.equal(l.length, 10); for (const x of l) assert.equal(x.auteur, /Claudeville/.test(x.cibles[0].nom) ? 'Claude' : 'Utilisateur');
});
test('recherche : sans accents, tous les mots, début de mot, détail compris, saisie quelconque, deux arbres par pages', () => {
  const a = ouvrir('un'), b = ouvrir('deux', a.parent), { id } = utilisateur(() => acte(a)); agir({ auteur: 'Claude', contexte: 'relecture' }, () => enregistrerActe(a, { id, texte: 'Née le trois mai' }));
  const n = (texte) => lister([a, b], { texte }).lignes.length; assert.deepEqual(['claude transcription valinvent', 'A1', 'VALI', 'né valinvent trois', 'claude absent', 'transcription treize'].map(n), [1, 2, 2, 2, 0, 0]);
  for (const t of ['"', '*', 'a" OR "b', 'NEAR(', '-x:y', '( )', '\u0000', '^', '🙂', "'; DROP TABLE audit", 'a'.repeat(5000)]) assert.doesNotThrow(() => n(t), t);
  for (let i = 0; i < 12; i++) acte(i % 2 ? a : b, { lieu: `L${i}` }); const vus = []; let apres = null, tours = 0; do { const r = lister([a, b], { apres, limite: 5 }); vus.push(...r.lignes); apres = r.suite; tours++; } while (apres);
  assert.deepEqual([vus.length, new Set(vus.map((x) => `${x.arbre}/${x.id}`)).size, tours], [14, 14, 3]); assert.deepEqual(vus.map((x) => x.le), vus.map((x) => x.le).sort().reverse()); assert.equal(new Set(vus.map((x) => x.arbre)).size, 2);
});
test('comparaison mot à mot : les morceaux redonnent chaque texte', () => {
  for (const [x, y] of [['a b c', 'a d c'], ['', 'x'], ['même', 'même'], ['un\ndeux', 'un\n\ndeux trois'], ['l’aîné part', 'l’ainé part']]) { const r = comparer(x, y); assert.deepEqual([r.avant.map(([t]) => t).join(''), r.apres.map(([t]) => t).join('')], [x, y]); }
  const long = Array.from({ length: 6000 }, (_, i) => `mot${i % 700}`).join(' '), d = performance.now(); comparer(long, long.replaceAll('mot3 ', 'mut ').split(' ').reverse().join(' ')); assert.ok(performance.now() - d < 3000, 'un long texte ne bloque pas le site');
});
test('la seconde version d’un acte déjà transcrit est gardée, l’acte reste tel quel', () => {
  const a = ouvrir(), { id } = acte(a); garderRelecture(a, id, 'Né le treize mai à Valinvent'); const [x] = lignes(a), c = detailler(a, x.id).changements[0].champs[0];
  assert.ok(c.apres.some(([t, z]) => z && t === 'treize')); assert.equal(lireActe(a, id).texte, 'Né le trois mai à Valinvent'); const n = compte(a); garderRelecture(a, id, 'Né le trois mai à Valinvent'); assert.equal(compte(a), n, 'identique : rien');
});
test('reprise du passé : compte, écrit, se rejoue sans doubler, n’invente rien, ne répète pas les gestes vécus', async () => {
  const a = ouvrir(), { id } = acte(a), jean = V.proposer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', faits: [{ type: 'NAISSANCE', date: '1850', confiance: 'prouve', sources: [id] }] }).id;
  utilisateur(() => { V.verifier(a, id, donnees(a, id)); V.commenter(a, id, { texte: 'À relire', debut: 0, extrait: 'Né' }); }); noterRecherche(a, { nom: 'Roux', resultat: 'rien', issue: 'absent', faite: 'date inconnue' });
  assert.equal((await reprendre(a, { confirmer: true })).lignes, 0, 'tout a déjà sa ligne');
  // Un arbre d'avant l'audit : les tables sont pleines, le journal est vide.
  for (const [t] of [['audit'], ['audit_cibles']]) for (const { name } of a.db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name=?").all(t)) a.db.exec(`DROP TRIGGER ${name}`); a.db.exec('DELETE FROM audit_cibles; DELETE FROM audit; DROP TABLE audit_fts'); a.db.close();
  const b = ouvrirArbre('essai', a.parent), r = await reprendre(b, {}); assert.ok(r.lignes >= 5); assert.equal(compte(b), 0, 'sans --confirmer, rien n’est écrit'); assert.equal((await reprendre(b, { confirmer: true })).lignes, r.lignes); assert.equal((await reprendre(b, { confirmer: true })).lignes, 0);
  const l = lignes(b); assert.ok(l.every((x) => x.reconstitue)); const de = (m) => l.find((x) => m.test(x.action)); assert.equal(de(/^Acte créé/).auteur, null); assert.equal(de(/^Personne créée/).auteur, null); assert.equal(de(/^Commentaire/).auteur, 'Utilisateur'); assert.equal(de(/jugée/).auteur, 'Utilisateur'); assert.equal(de(/^Recherche/).le, '', 'date inconnue : dite, pas inventée');
  assert.ok(lignes(b, { individu: jean }).length); assert.throws(() => b.db.exec('DELETE FROM audit'), /ne se modifie pas/);
});
