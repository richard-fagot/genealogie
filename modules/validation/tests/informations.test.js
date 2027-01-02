import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { chercheur } from '../../../commun/passages.js';
import * as V from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'inf-')));
const TEXTE = 'L’an 1850 le dix neuf janvier, a comparu Jean Roux, laboureur, âgé de trente-un ans, demeurant à Valfictif, père de Paul Roux.';
function famille(a) {
  const x = enregistrerActe(a, { type: 'naissance', date: '19 janvier 1850', lieu: 'Valfictif', texte: TEXTE, lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Paul' }, { role: 'pere', nom: 'Roux', prenoms: 'Jean', age: '31 ans', metier: 'laboureur' }] }), s = { confiance: 'prouve', sources: [x.id] }, base = { nom: 'Roux', sexe: 'M', avis: 'Sûr.', preuves: 'Acte.' };
  const fils = V.proposer(a, { ...base, prenoms: 'Paul', faits: [{ type: 'NAISSANCE', date: '19 janvier 1850', ...s }], mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }).id;
  const dossier = { ...base, prenoms: 'Jean', enfants: [{ id: fils, ...s }], faits: [{ type: 'METIER', valeur: 'laboureur', ...s }], mentions: [{ id: x.mentions[1], confiance: 'prouve' }] };
  return { x, fils, dossier, pere: V.proposer(a, dossier).id };
}
const donnees = (a, n) => V.informations(a, n).groupes.flatMap((g) => g.donnees), trouver = (a, n, fin) => donnees(a, n).find((d) => d.cle.endsWith(fin));
const juger = (a, n, d, decision) => V.verifier(a, n, [{ cle: d.cle, valeur: d.valeur, decision }]);

test('chaque donnée retrouve son passage, en lettres, en chiffres ou en latin', () => {
  const lire = (t, l) => l.map(([d, f]) => t.slice(d, f)), T = chercheur(TEXTE), jean = T.personne({ nom: 'Roux', prenoms: 'Jean' });
  assert.deepEqual(lire(TEXTE, jean), ['Jean Roux']); assert.deepEqual(lire(TEXTE, T.age('31 ans', jean)), ['trente-un ans']); assert.deepEqual(lire(TEXTE, T.date('19 janvier 1850')), ['dix neuf janvier']); assert.deepEqual(lire(TEXTE, T.lieu('Valfictif (Gironde)')), ['Valfictif']);
  const l = 'junxi mariam annam Verbrugen ; décédée le 2 mai 1884, mariée le 2 mai 1906'; assert.deepEqual(lire(l, chercheur(l).personne({ nom: 'Verbrugen', prenoms: 'Maria Anna' })), ['mariam annam Verbrugen']); assert.deepEqual(lire(l, chercheur(l).date('2 mai 1906')), ['2 mai 1906']);
  assert.deepEqual(chercheur('').personne({ nom: null, prenoms: null }), []);
});
test('témoigner pour une personne ne vérifie pas ses données sur les actes', () => {
  const a = neuf(), { x, pere, fils } = famille(a), avant = V.carnetDe(a, pere);
  V.decider(a, pere, { decision: 'valide', commentaire: 'Souvenir.', version: avant.version }); assert.equal(V.carnetDe(a, pere).verification.aVerifier, 2, 'le lien et le métier');
  juger(a, x.id, trouver(a, x.id, `${fils}/${pere}`), 'valide');
  const t = V.lireIndividus(a, ['valide', 'a_valider']); assert.equal(V.verifDe(t.filiations[0].sources), 'valide'); assert.equal(V.verifDe(t.individus.find((i) => i.id === pere).faits[0].sources), 'a_verifier');
  assert.equal(V.verifDe([{ libelle: 'dit par l’utilisateur' }]), null);
});
test('corriger une donnée validée la remet seule à vérifier ; un dossier réécrit à l\'identique ne change rien', () => {
  const a = neuf(), { x, pere, dossier } = famille(a);
  V.verifier(a, x.id, donnees(a, x.id).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' }))); let i = V.informations(a, x.id); assert.equal(i.valides, i.total);
  V.proposer(a, { id: pere, ...dossier }); i = V.informations(a, x.id); assert.equal(i.valides, i.total);
  enregistrerActe(a, { id: x.id, mentions: [{ id: x.mentions[1], age: '32 ans' }] }); i = V.informations(a, x.id); assert.equal(i.valides, i.total - 1); assert.equal(trouver(a, x.id, '/age').modifiee, true);
  assert.throws(() => V.verifier(a, x.id, [{ cle: `mention/${x.mentions[1]}/age`, valeur: '31 ans', decision: 'valide' }]), /a changé/);
  juger(a, x.id, trouver(a, x.id, '/age'), 'conteste'); assert.equal(V.informations(a, x.id).contestees, 1); juger(a, x.id, trouver(a, x.id, '/age'), null); assert.equal(trouver(a, x.id, '/age').etat, null);
});
test('un commentaire n\'arrive à Claude qu\'une fois transmis, et suit son passage si le texte bouge', () => {
  const a = neuf(), { x } = famille(a), debut = TEXTE.indexOf('laboureur'), attente = () => V.commandes.commentaires.faire(a);
  const id = V.commenter(a, x.id, { texte: 'Plutôt laboureux ?', debut, extrait: 'laboureur' }); assert.equal(attente(), 'Rien à traiter.');
  assert.equal(V.transmettre(a, x.id), 1); assert.match(attente(), new RegExp(`C${id} A${x.id} « laboureur » : Utilisateur : Plutôt`)); assert.throws(() => V.effacerCommentaire(a, x.id, id), /ne s’efface pas/);
  V.repondre(a, id, 'Je relis « laboureur ».'); assert.equal(attente(), 'Rien à traiter.');
  V.commenter(a, x.id, { fil: id, texte: 'D\'accord' }); assert.equal(attente(), 'Rien à traiter.'); V.transmettre(a, x.id); assert.match(attente(), /D'accord/); V.reglerFil(a, x.id, id, true); assert.equal(attente(), 'Rien à traiter.');
  enregistrerActe(a, { id: x.id, texte: `En marge : néant. ${TEXTE}` }); assert.equal(V.informations(a, x.id).commentaires[0].debut, debut + 18);
  assert.throws(() => V.commenter(a, x.id, { texte: 'x', debut: 0, extrait: 'absent' }), /a changé/); assert.throws(() => V.commenter(a, x.id, { texte: ' ' }), /vide/);
});
test('un doute de lecture et une traduction se commentent aussi', () => {
  const a = neuf(), { x } = famille(a); enregistrerActe(a, { id: x.id, doutes: 'Trente ou quarante ?', langue: 'latin', traduction: 'Jean' });
  const id = V.commenter(a, x.id, { texte: 'Quarante', debut: 0, extrait: 'Trente ou quarante ?', cle: 'acte/doutes' }); V.commenter(a, x.id, { texte: 'Paul', debut: 0, extrait: 'Jean', cle: 'acte/traduction' }); V.transmettre(a, x.id); assert.match(V.commandes.commentaires.faire(a), /doute de lecture « Trente/);
  assert.throws(() => V.commenter(a, x.id, { texte: 'x', debut: 0, extrait: 'Trente', cle: 'acte/traduction' }), /a changé/);
  enregistrerActe(a, { id: x.id, doutes: '' }); const c = V.informations(a, x.id).commentaires.find((f) => f.id === id); assert.equal(c.debut, null); assert.match(c.extrait, /Trente/, 'le doute levé reste lisible dans la discussion');
});
test('les actes suivent l\'ordre des personnes', () => { const a = neuf(), { x } = famille(a), l = V.actesAValider(a); assert.deepEqual(l.map((y) => [y.id, y.valides]), [[x.id, 0]]); assert.equal(l[0].total, donnees(a, x.id).filter((d) => !d.miroir).length); });
test('un passage se retrouve : jour en toutes lettres, mois abrégé, abréviation, note, âge nu', async () => {
  const { chercheur } = await import('../../../commun/passages.js');
  const t = 'Le dix neuvième jour de juillet mil huit cent soixante onze, P[ier]re Louis Bagot, décédé le 17 7bre 1904, fils de défunt Paul, âgé de vingt huit ans, bel oncle de l’époux', T = chercheur(t), lu = (l) => l.map(([d, f]) => t.slice(d, f));
  assert.deepEqual(lu(T.date('19 juillet 1871')), ['dix neuvième jour de juillet mil huit cent soixante onze']);
  assert.deepEqual(lu(T.date('17 septembre 1904')), ['17 7bre 1904']);
  assert.deepEqual(lu(T.personne({ nom: 'Bagot', prenoms: 'Pierre Louis' })), ['P[ier]re Louis Bagot']);
  assert.deepEqual(lu(T.note("bel oncle de l'époux, ne sait signer")), ['bel oncle de l’époux']);
  assert.deepEqual(chercheur('Mariage le 24/03/1904, à Ségur').date('24 mars 1904'), [[11, 21]]);
  assert.deepEqual(lu(T.note('défunt')), ['défunt']); assert.deepEqual(lu(T.age('28')), ['vingt huit ans']);
});
