import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import * as V from '../contrat.js';

const lien = (id, role) => ({ id, role, confiance: 'probable', sources: ['souvenir'] }), ne = (date) => ({ faits: [{ type: 'NAISSANCE', date, confiance: 'probable', sources: ['souvenir'] }] });
/** Jean Louis Pierre Nodel, né en 1840, fils de Luc, mari d'Anne Vidal et père de Zoé. */
function monter() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'res-'))), zoe = V.declarer(a, { origine: 'famille:1', nom: 'Nodel', prenoms: 'Zoé', sexe: 'F' }), luc = V.completer(a, { nom: 'Nodel', prenoms: 'Luc', sexe: 'M' }), anne = V.completer(a, { nom: 'Vidal', prenoms: 'Anne', sexe: 'F' });
  const jean = V.completer(a, { nom: 'Nodel', prenoms: 'Jean Louis Pierre', sexe: 'M', ...ne('4 mai 1840'), parents: [lien(luc, 'pere')], enfants: [lien(zoe, 'pere')], unions: [{ conjoint: anne, confiance: 'probable', sources: ['souvenir'] }] });
  const nombre = () => V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.length, P = (o) => V.proposer(a, { nom: 'Nodel', sexe: 'M', ...o });
  return { a, zoe, luc, anne, jean, nombre, P };
}
test('une fiche pour quelqu’un qui est déjà dans l’arbre est refusée, avec de quoi le reconnaître', () => {
  const m = monter(), avant = m.nombre(), union = { conjoint: m.anne, confiance: 'probable', sources: ['souvenir'] };
  for (const [quoi, o] of Object.entries({
    'autre graphie, prénom d’usage': { nom: 'Nodell', prenoms: 'Louis' }, 'prénom d’usage en dernier': { prenoms: 'Pierre' }, 'même âge à peu près': { prenoms: 'Jean', ...ne('vers 1842') },
    'un prénom commun et le même père': { prenoms: 'Joseph Louis', parents: [lien(m.luc, 'pere')] }, 'un prénom commun et la même femme': { prenoms: 'Joseph Louis', unions: [union] },
    'prénom inconnu, mais Zoé a déjà un père': { prenoms: 'Émile', enfants: [lien(m.zoe, 'pere')] } }))
    assert.throws(() => m.P(o), (e) => { assert.equal(e.code, 'ressemble', quoi); for (const t of [m.jean.slice(0, 8), 'Jean Louis Pierre Nodel', '4 mai 1840', 'enfant de Luc Nodel', 'conjoint Anne Vidal', 'parent de Zoé Nodel', 'distincte_de']) assert.ok(e.message.includes(t), `${quoi} : ${t}`); return true; }, quoi);
  assert.equal(m.nombre(), avant, 'refusé : rien n’est écrit');
});
test('quelqu’un d’autre entre : frère, autre époque, autre sexe, ou différence écrite', () => {
  for (const [quoi, o] of Object.entries({ 'un frère': { prenoms: 'Paul' }, 'un homonyme sans lien, un prénom commun seulement': { prenoms: 'Joseph Louis' }, 'une autre époque': { prenoms: 'Jean', ...ne('1790') }, 'deux naissances exactes': { prenoms: 'Jean Louis', ...ne('6 mai 1842') }, 'une femme': { prenoms: 'Louis', sexe: 'F' } })) {
    const m = monter(); assert.ok(m.P({ parents: quoi === 'un frère' ? [lien(m.luc, 'pere')] : [], ...o }).id, quoi);
  }
  const m = monter(), o = { prenoms: 'Jean', distincte_de: [m.jean.slice(0, 8)] }; assert.throws(() => m.P(o), /preuves/); assert.ok(m.P({ ...o, preuves: 'Mort en 1845, avant le mariage de l’autre.' }).id);
  assert.ok(m.P({ id: m.jean, prenoms: 'Jean Louis Pierre' }).id, 'compléter la fiche connue reste libre');
});
