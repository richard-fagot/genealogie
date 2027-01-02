import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../../validation/contrat.js';
import { ajouter, clore, repondre } from '../../actions/contrat.js';
import { inscrire, suivre } from '../../indices/contrat.js';
import { nouveautes, relever, voir } from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

function monter() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'nouv-'))), moi = V.declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' });
  const jean = V.proposer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', enfants: [{ id: moi, confiance: 'probable', sources: ['souvenir'] }], faits: [{ type: 'NAISSANCE', date: '1850', lieu: 'Valfictif', confiance: 'possible', sources: ['arbre en ligne'] }] }).id;
  const lire = () => nouveautes(a, relever(a)); assert.deepEqual(lire(), {}, 'premier passage : tout est connu'); return { a, moi, jean, lire };
}
const naissance = (a, plus = []) => enregistrerActe(a, { type: 'naissance', date: '3 mai 1850', lieu: 'Valfictif', texte: 'Jean Roux, fils de Paul', lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Jean' }, ...plus] });

test('un acte arrivé chez une personne connue se voit, jusqu\'à ce que sa fiche soit ouverte', () => {
  const { a, moi, jean, lire } = monter(), x = naissance(a);
  V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }], faits: [{ type: 'NAISSANCE', date: '1850', lieu: 'Valfictif', confiance: 'prouve', sources: [x.id] }] });
  assert.deepEqual(lire(), { [jean]: [`acte A${x.id} (naissance)`] }, 'la même naissance, mieux prouvée, n’est pas une donnée nouvelle'); assert.deepEqual(Object.keys(lire()), [jean], 'le lire ne l’efface pas');
  voir(a, relever(a), { individu: moi }); assert.deepEqual(Object.keys(lire()), [jean]); voir(a, relever(a), { individu: jean }); assert.deepEqual(lire(), {});
  V.completer(a, { id: jean, faits: [{ type: 'METIER', valeur: 'maçon', date: '1880', confiance: 'probable', sources: [x.id] }] }); assert.deepEqual(lire(), { [jean]: ['métier, maçon, 1880'] });
});
test('une personne nouvelle, avec ses actes, n\'est un changement ni pour elle ni pour ses proches', () => {
  const { a, jean, lire } = monter(), x = enregistrerActe(a, { type: 'deces', date: '1890', lieu: 'Valfictif', texte: 'Paul Roux', lecture: 'complete', mentions: [{ role: 'defunt', nom: 'Roux', prenoms: 'Paul' }] });
  const paul = V.proposer(a, { nom: 'Roux', prenoms: 'Paul', sexe: 'M', enfants: [{ id: jean, confiance: 'probable', sources: [x.id] }], mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }).id; assert.deepEqual(lire(), {});
  V.completer(a, { id: paul, faits: [{ type: 'METIER', valeur: 'berger', confiance: 'probable', sources: [x.id] }] }); assert.deepEqual(Object.keys(lire()), [paul], 'ensuite, elle est connue');
});
test('une réponse de Claude se voit chez la personne concernée ; ouvrir l\'acte suffit', () => {
  const { a, jean, moi, lire } = monter(), x = naissance(a, [{ role: 'declarante', nom: 'Roux', prenoms: 'Zoé' }]); for (const [id, m] of [[jean, 0], [moi, 1]]) V.completer(a, { id, mentions: [{ id: x.mentions[m], confiance: 'prouve' }] }); for (const id of [jean, moi]) voir(a, relever(a), { individu: id });
  const fil = V.commenter(a, x.id, { texte: 'Est-ce bien 1850 ?' }); V.transmettre(a, x.id); assert.deepEqual(lire(), {}, 'ce que l’utilisateur écrit n’est pas une nouveauté');
  V.repondre(a, fil, 'Oui.'); assert.deepEqual(lire(), { [jean]: [`mot de Claude sur l’acte A${x.id}`] }); voir(a, relever(a), { acte: x.id }); assert.deepEqual(lire(), {});
  const sur = V.commenter(a, x.id, { texte: 'Et elle ?', cle: `mention/${x.mentions[1]}/identite` }); V.transmettre(a, x.id); V.repondre(a, sur, 'La sœur.'); assert.deepEqual(Object.keys(lire()), [moi]); voir(a, relever(a), { individu: moi });
  V.donnerAvis(a, x.id, 'Acte sûr.'); assert.deepEqual(Object.keys(lire()), [jean]);
});
test('action traitée et indice suivi se voient ; valider ou contester, non', () => {
  const { a, jean, lire } = monter(), x = naissance(a); V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }], faits: [{ type: 'NAISSANCE', date: '3 mai 1850', lieu: 'Valfictif', confiance: 'prouve', sources: [x.id] }] }); const vu = () => voir(a, relever(a), { individu: jean }); vu();
  const n = ajouter(a, { genre: 'repondre', titre: 'Où est né Jean ?', actes: [x.id] }); repondre(a, n, { issue: 'fait', reponse: 'À Valfictif' }); assert.deepEqual(lire(), {}); clore(a, n, 'Noté sur sa fiche.'); assert.deepEqual(lire(), { [jean]: ['suite donnée à « Où est né Jean ? »'] }); vu();
  const i = inscrire(a, { individu: jean, texte: 'Il était maçon' }); assert.deepEqual(lire(), {}); suivre(a, i, { issue: 'introuvable', suite: 'Aucun acte ne le dit.' }); assert.deepEqual(Object.keys(lire()), [jean]); vu();
  const juger = (decision) => V.verifier(a, x.id, V.informations(a, x.id).groupes.flatMap((g) => g.donnees).map((d) => ({ cle: d.cle, valeur: d.valeur, decision })));
  juger('valide'); assert.deepEqual(lire(), {}); juger('conteste'); assert.deepEqual(lire(), {}); juger(null); assert.deepEqual(lire(), {});
});
