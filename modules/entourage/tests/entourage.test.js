import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../../validation/contrat.js';
import { commandes, entourage, omissions, pistes } from '../contrat.js';
import { parenteDite } from '../interne/parente.js';

const enregistrerActe = sansPorte(poserBrut);

const lien = (id, role) => ({ id, role, confiance: 'probable', sources: ['souvenir'] });
/** Zoé, racine ; ses parents Jean Roux et Anne Vidal ; un mariage dont on choisit les témoins. */
function monter(temoins, { type = 'mariage', roles = ['epoux', 'epouse'] } = {}) {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'ent-'))), P = (prenoms, nom, sexe, plus) => V.completer(a, { nom, prenoms, sexe, ...plus });
  const zoe = V.declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' }), jean = P('Jean', 'Roux', 'M', { enfants: [lien(zoe, 'pere')] }), anne = P('Anne', 'Vidal', 'F', { enfants: [lien(zoe, 'mere')] });
  const pere = P('Louis', 'Vidal', 'M', { enfants: [lien(anne, 'pere')] }), mere = P('Rose', 'Tavel', 'F', { enfants: [lien(anne, 'mere')] });
  const x = enregistrerActe(a, { type, date: '3 mai 1875', lieu: 'Valfictif', texte: 'en présence de témoins', lecture: 'complete', mentions: [{ role: roles[0], nom: 'Roux', prenoms: 'Jean' }, ...(roles[1] ? [{ role: roles[1], nom: 'Vidal', prenoms: 'Anne' }] : []), ...temoins.map((t) => ({ role: 'temoin', ...t }))] });
  V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }); if (roles[1]) V.completer(a, { id: anne, mentions: [{ id: x.mentions[1], confiance: 'prouve' }] });
  const de = (id) => Object.fromEntries((pistes(a).find((p) => p.id === id)?.pistes ?? []).map((p) => [p.nom, p.force])); return { a, zoe, jean, anne, pere, mere, acte: x.id, m: x.mentions, de };
}

test('la parenté se lit dans la note ou dans le rôle, et rien d\'autre ne passe pour un lien', () => {
  const lire = (note, role = 'temoin') => { const r = parenteDite({ role, note }); return r && [r.lien, r.cible, r.cote]; };
  assert.deepEqual([lire('oncle paternel de l\'épouse, Valfictif'), lire('sœur de l’épouse'), lire('beau-frère de l’époux'), lire('bel oncle de l\'époux, ne sait signer'), lire('gendre du défunt'), lire('« Tavel », grand-mère de l’enfant ; ne sait signer')],
    [['oncle', 'epouse', 'pere'], ['frere', 'epouse', null], ['beau-frere', 'epoux', null], ['bel-oncle', 'epoux', null], ['gendre', 'defunt', null], ['grand-parent', 'enfant', null]]);
  assert.deepEqual([lire('non parent')[0], lire('ami, sans parenté des époux')[0]], ['aucun', 'aucun']); assert.deepEqual(lire(null, 'frere, temoin'), ['frere', null, null]);
  assert.deepEqual([lire('frère', 'declarant'), lire('cousin germain, ne sait signer'), lire(null, 'beau-frere')], [['frere', null, null], ['cousin', null, null], ['beau-frere', null, null]]); assert.equal(parenteDite({ role: 'temoin', note: '« Tavel », oncle paternel de l’épouse, Valfictif' }).bref, 'oncle paternel de l’épouse');
  for (const n of ['fils de cultivateur', 'Fils de Thérèse Roux, marraine', 'ne sait signer', 'femme de Joannes', null]) assert.equal(lire(n), null, n);
});
test('un frère ou un oncle du même nom débloque l\'ascendant sans parents ; qui a ses parents n\'est pas bloqué', () => {
  const m = monter([{ nom: 'Roux', prenoms: 'Guy', age: '40 ans', note: 'frère de l’époux' }, { nom: 'Vidal', prenoms: 'Marc', note: 'oncle de l’épouse' }, { nom: 'Tavel', prenoms: 'Eloi', note: 'oncle maternel de l’épouse' }, { nom: 'Petit', prenoms: 'Luc', note: 'oncle de l’épouse' }, { nom: 'Vidal', prenoms: 'Paul', note: 'cousin de l’épouse' }]);
  assert.deepEqual(m.de(m.jean), { 'Guy Roux': 'forte' }); assert.deepEqual(m.de(m.anne), {}, 'ses deux parents sont connus');
  assert.deepEqual(m.de(m.pere), { 'Marc Vidal': 'forte', 'Paul Vidal': 'moyenne', 'Luc Petit': 'faible' }); assert.deepEqual(m.de(m.mere), { 'Eloi Tavel': 'forte', 'Luc Petit': 'faible' });
  assert.equal(pistes(m.a).find((p) => p.id === m.jean).pistes[0].naissance, 1835);
});
test('même nom sans lien dit : piste faible ; « sans parenté » : aucune ; enfant hors lignée : moyenne', () => {
  const m = monter([{ nom: 'Roux', prenoms: 'Abel' }, { nom: 'Roux', prenoms: 'Noé', note: 'sans parenté' }]); V.completer(m.a, { nom: 'Vidal', prenoms: 'Eve', sexe: 'F', parents: [lien(m.pere, 'pere')] });
  assert.deepEqual(m.de(m.jean), { 'Abel Roux': 'faible' }); assert.deepEqual(m.de(m.pere), { 'Eve VIDAL': 'moyenne' }); assert.deepEqual(m.de(m.mere), {});
});
test('entourage : témoins de ses actes, actes où elle a témoigné, même nom ailleurs à un âge compatible', () => {
  const m = monter([{ nom: 'Fabre', prenoms: 'Pierre', age: '30 ans', metier: 'maçon' }]), { a } = m, autre = (age, date) => enregistrerActe(a, { type: 'naissance', date, lieu: 'Valfictif', texte: 'x', lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Petit', prenoms: 'Luc' }, { role: 'temoin', nom: 'Fabre', prenoms: 'Pierre', age }, { role: 'temoin', nom: 'Roux', prenoms: 'Jean' }] });
  const bon = autre('36 ans', '2 juin 1880'); autre('80 ans', '4 juin 1880'); V.completer(a, { id: m.jean, mentions: [{ id: bon.mentions[2], confiance: 'prouve' }] });
  const r = entourage(a, m.jean); assert.deepEqual(r.autour.map((t) => [t.nom, t.metier, t.aussi.map((y) => y.acte)]), [['Pierre Fabre', 'maçon', [bon.id]]]); assert.deepEqual(r.temoinDe.map((t) => [t.acte, t.pour[0].nom]), [[bon.id, 'Luc Petit']]);
});
test('contrôle : témoins oubliés, et parenté écrite sans fiche', () => {
  assert.match(commandes.controle.faire(monter([]).a)[0], /^1 acte/); const l = commandes.controle.faire(monter([{ nom: 'Roux', prenoms: 'Guy', note: 'frère de l’époux' }]).a); assert.match(l[0], /^0 acte/); assert.match(l[2], /Guy Roux.*Jean ROUX.*parents inconnus/);
});
test('omissions : témoins oubliés, parenté non relevée ; un nom de famille ou un recensement ne trompe pas', () => {
  const acte = (texte, mentions, type = 'mariage') => omissions({ type, texte, mentions: mentions.map(([role, nom, note]) => ({ role, nom, note })) });
  assert.match(acte('en présence de Guy Roux', [['epoux', 'Petit']])[0], /absents des personnes/); assert.match(acte('Guy Roux, frère de l’époux, témoin', [['temoin', 'Roux', 'ne sait signer']])[0], /frère \(1 dans le texte, 0 relevée\)/);
  for (const x of [[ 'Guy Roux, frère de l’époux, témoin', [['temoin', 'Roux', 'frère de l’époux']]], ['en presence de Guy son frere', [['defunt', 'Roux'], ['frere', 'Roux']], 'sepulture'], ['fille de Cécile Frère, témoin Guy Roux', [['mere', 'Frère'], ['temoin', 'Roux']]], ['Guy, frère', [['frere', 'Roux']], 'recensement'], ['', []]]) assert.deepEqual(acte(...x), [], x[0]);
});
test('bilan : à compléter, à relier, à chercher ; une recherche notée retire la piste', () => {
  const m = monter([{ nom: 'Roux', prenoms: 'Guy', note: 'frère de l’époux' }, { nom: 'Vidal', prenoms: 'Eve', note: 'sœur de l’épouse' }]), dire = () => [commandes.bilan.faire(m.a)].flat().join('\n');
  assert.match(dire(), /À RELIER .*Eve Vidal.*Anne VIDAL/); assert.doesNotMatch(dire(), /À RELIER .*Guy Roux/, 'parents inconnus : une piste, pas une fiche'); assert.match(dire(), /À CHERCHER pour Jean ROUX/);
  V.noterRecherche(m.a, { individus: [m.jean], nom: 'Roux', prenoms: 'Jean', lieu: 'Valfictif', issue: 'absent', sans_element: 'essai' }); assert.match(dire(), /À CHERCHER pour Jean ROUX/, 'chercher Jean n’est pas chercher son frère');
  V.noterRecherche(m.a, { individus: [m.jean], nom: 'Roux', prenoms: 'Guy', lieu: 'Valfictif', issue: 'absent', sans_element: 'essai' }); assert.doesNotMatch(dire(), /À CHERCHER pour Jean ROUX/);
  enregistrerActe(m.a, { type: 'naissance', date: '1880', texte: 'en présence de son oncle', lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Petit' }] }); assert.match(dire(), /1 acte\(s\) hors de la famille/);
});
