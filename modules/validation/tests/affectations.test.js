// Transcrire, affecter, relier : trois jugements à part (décision 028).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const TOUS = ['valide', 'a_valider', 'en_cours'];
const TEXTE = 'Le 19 janvier 1850 est né Paul, fils de Jean Roux, âgé de trente ans, laboureur, et de Marie Tavel son épouse. Témoin : Luc Noir.';
/** Paul, ses parents, et un témoin sans fiche. La fiche du père en dit plus que l'acte. */
function famille() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'aff-'))), x = enregistrerActe(a, { type: 'naissance', date: '19 janvier 1850', lieu: 'Valfictif', texte: TEXTE, lecture: 'complete', mentions: [{ role: 'enfant', prenoms: 'Paul', nom: 'Roux' }, { role: 'pere', prenoms: 'Jean', nom: 'Roux', age: '30 ans' }, { role: 'mere', prenoms: 'Marie Josianne', nom: 'Tavel' }, { role: 'temoin', prenoms: 'Luc', nom: 'Noir' }] });
  const sur = { confiance: 'prouve', sources: [x.id] }, base = { nom: 'Roux', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.' }, cite = (n) => [{ id: x.mentions[n], confiance: 'prouve' }];
  const paul = V.proposer(a, { ...base, prenoms: 'Paul', faits: [{ type: 'NAISSANCE', date: '19 janvier 1850', ...sur }], mentions: cite(0) }).id;
  const pere = { ...base, prenoms: 'Jean Baptiste', faits: [{ type: 'NAISSANCE', date: 'vers 1820', ...sur }], enfants: [{ id: paul, ...sur }], mentions: cite(1) }, jean = V.proposer(a, pere).id;
  const marie = V.proposer(a, { ...base, nom: 'Tavel', sexe: 'F', prenoms: 'Marie', enfants: [{ id: paul, ...sur }], unions: [{ conjoint: jean, ...sur }], mentions: cite(2) }).id;
  return { a, n: x.id, mentions: x.mentions, paul, jean, marie, pere };
}
const lire = ({ a, n }) => V.informations(a, n), toutes = (f) => lire(f).groupes.flatMap((g) => g.donnees), bloc = (f, id) => lire(f).groupes.find((g) => g.individu === id);
const juger = (f, decision, garder = () => true) => V.verifier(f.a, f.n, toutes(f).filter(garder).map(({ cle, valeur }) => ({ cle, valeur, decision })));
const personne = (f, k) => (d) => d.cle === `mention/${f.mentions[k]}/personne`, ligne = (f) => V.actesAValider(f.a).find((y) => y.id === f.n);

test('le bloc porte le nom de la fiche ; l’acte garde ses mots et son nom', () => {
  const f = famille(), g = bloc(f, f.jean), dire = (t) => g.donnees.find((d) => d.libelle === t); assert.equal(g.nom, 'Jean Baptiste ROUX'); assert.equal(dire('Nom dans l’acte').texte, 'Jean Roux'); assert.equal(dire('Nom dans l’acte').absents, undefined);
  assert.deepEqual([dire('Naissance').mots, dire('Naissance').texte], ['trente ans', 'vers 1820']); assert.deepEqual(bloc(f, f.marie).donnees.find((d) => d.absents).absents, ['Josianne']);
  assert.equal(lire(f).groupes.at(-1).nom, 'Luc Noir'); assert.equal(lire(f).groupes.at(-1).individu, null);
});
test('un lien se lit chez les deux, se juge une fois', () => {
  const f = famille(), dire = (id) => bloc(f, id).donnees.filter((d) => /^(lien|union)/.test(d.cle)).map((d) => `${d.libelle} ${d.texte}`); assert.deepEqual(dire(f.paul), ['Fils de Jean Baptiste ROUX', 'Fils de Marie TAVEL']); assert.deepEqual(dire(f.jean), ['Époux de Marie TAVEL', 'Père de Paul ROUX']); assert.deepEqual(dire(f.marie), ['Épouse de Jean Baptiste ROUX', 'Mère de Paul ROUX']);
  const total = lire(f).total, l = toutes(f).find((d) => d.cle.startsWith('lien/')); V.verifier(f.a, f.n, [{ cle: l.cle, valeur: l.valeur, decision: 'valide' }]);
  assert.equal(toutes(f).filter((d) => d.cle === l.cle && d.etat === 'valide').length, 2); assert.deepEqual([lire(f).valides, lire(f).total], [1, total]);
  assert.deepEqual(V.lireIndividus(f.a).filiations, [], 'un lien n’attribue personne'); juger(f, 'valide', (d) => /personne$/.test(d.cle)); assert.equal(V.lireIndividus(f.a).filiations.length, 1);
});
test('une donnée fausse ne coûte qu’elle : l’acte entièrement jugé est validé', () => {
  const f = famille(); juger(f, 'valide'); juger(f, 'conteste', (d) => d.cle.endsWith('/age')); const x = lire(f); assert.deepEqual([x.valide, x.rejete, x.contestees], [true, false, 1]); assert.deepEqual([...x.pour].sort(), [f.paul, f.jean, f.marie].sort());
  juger(f, null, (d) => d.cle.endsWith('/age')); assert.equal(lire(f).valide, false); assert.deepEqual([...ligne(f).pour].sort(), [f.paul, f.marie].sort(), 'les autres restent validés');
});
test('« ce n’est pas elle » ne touche pas aux autres blocs, et suspend ses données et ses liens', () => {
  const f = famille(); juger(f, 'valide'); juger(f, 'conteste', personne(f, 1)); const x = lire(f); assert.equal(x.valide, true); assert.equal(bloc(f, f.jean).etat, 'refuse'); assert.deepEqual([...x.pour].sort(), [f.paul, f.marie].sort());
  assert.equal(bloc(f, f.paul).donnees.find((d) => d.vers === f.jean).suspendu, true); assert.equal(bloc(f, f.paul).donnees.find((d) => d.vers === f.marie).suspendu, undefined);
  const t = V.lireIndividus(f.a, TOUS), jean = t.individus.find((i) => i.id === f.jean); assert.deepEqual([jean.faits, jean.identite, t.unions.length], [[], undefined, 0]); assert.deepEqual(t.filiations.map((y) => y.parent), [f.marie]);
  assert.equal(V.aIdentifier(f.a).length, 1); assert.match(V.commandes['a-identifier'].faire(f.a), /« Jean Roux », pere : pas Jean Baptiste ROUX/); assert.equal(V.commandes.commentaires.faire(f.a), 'Rien à traiter.');
});
test('réaffecter remet seul ce bloc à vérifier ; la personne refusée ne revient pas', () => {
  const f = famille(); juger(f, 'valide'); juger(f, 'conteste', personne(f, 1)); V.detacher(f.a, f.mentions[1], 'Un cousin'); assert.deepEqual(V.aIdentifier(f.a), []); assert.equal(bloc(f, f.jean), undefined, 'plus dans cet acte');
  const cousin = V.proposer(f.a, { nom: 'Roux', prenoms: 'Jean Louis', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', mentions: [{ id: f.mentions[1], confiance: 'prouve' }] }).id; assert.equal(lire(f).valide, false); assert.equal(bloc(f, cousin).donnees.filter((d) => !d.etat).length, 1);
  juger(f, 'valide', personne(f, 1)); assert.equal(lire(f).valide, true); assert.equal(V.dossier(f.a, cousin).individu.statut, 'valide'); assert.deepEqual(V.lireIndividus(f.a, TOUS).individus.find((i) => i.id === f.jean).faits, []);
});
test('acte écarté en entier, puis repris à l’identique', () => {
  const f = famille(), tables = () => JSON.stringify(['individus', 'faits', 'filiations', 'unions', 'rattachements', 'verifications', 'validations_actes'].map((t) => f.a.db.prepare(`SELECT * FROM ${t}`).all())), avant = tables();
  juger(f, 'conteste', (d) => d.cle.endsWith('/personne')); const x = lire(f); assert.deepEqual([x.rejete, x.valide, x.pour, x.total], [true, true, [], 3]); assert.equal(ligne(f).rejete, true); assert.deepEqual(V.lireIndividus(f.a, TOUS).filiations, []);
  juger(f, null, (d) => d.cle.endsWith('/personne')); assert.equal(tables(), avant);
});
test('reprise : un « Nom et rôle » jugé juste vaut pour la personne, une seule fois', () => {
  const f = famille(); juger(f, 'valide'); const e = V.etatsActes(f.a).get(f.n); f.a.db.exec("DELETE FROM verifications WHERE cle LIKE '%/personne'"); assert.equal(lire(f).valide, false);
  const faire = V.commandes['reprendre-affectations'].faire; assert.match(faire(f.a, {}), /^3 .*à reprendre/); assert.match(faire(f.a, { confirmer: true }), /^3 .*reprise/); assert.deepEqual(V.etatsActes(f.a).get(f.n), e); assert.match(faire(f.a, {}), /^0/);
});
test('raison d’une affectation : celle de Claude, sinon ce qui concorde hors de cet acte', () => {
  const f = famille(), raison = () => bloc(f, f.jean).donnees[0].affectation; assert.deepEqual(raison(), { raison: 'Même nom de famille.', confiance: 'prouve', ecrite: false });
  V.commandes['justifier-affectation'].faire(f.a, { texte: 'Même métier et même rue en 1851.' }, [`M${f.mentions[1]}`]); assert.deepEqual(raison(), { raison: 'Même métier et même rue en 1851.', confiance: 'prouve', ecrite: true });
});
