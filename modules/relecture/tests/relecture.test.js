import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut, lireActe } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { aReverifier } from '../../report/contrat.js';
import { commenter, informations, transmettre, verifier } from '../../validation/contrat.js';
import { lister } from '../../audit/contrat.js';
import { commandes, surveiller } from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

function monter() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'rel-'))), n = enregistrerActe(a, { type: 'naissance', date: '3 août 1916', lieu: 'Fictilambre', texte: 'Bagot Pierre, le trois aout', doutes: 'Mois incertain.', lecture: 'complete', mentions: [{ nom: 'Bagot', prenoms: 'Pierre', role: 'enfant' }] });
  const dire = (texte, o = {}) => { const id = commenter(a, n.id, { texte, ...o }); transmettre(a, n.id); return id; };
  return { a, n: n.id, m: n.mentions[0], dire, fils: () => informations(a, n.id).commentaires };
}
/** Un faux Claude : rend ce qu'on lui dit et garde ce qu'il a reçu. */
const faux = (reponse, vus = []) => Object.assign((a, demande) => { const d = JSON.parse(demande); vus.push(d); return { fin: Promise.resolve().then(() => reponse(d)).then((resultat) => ({ resultat, tokens: 10 })), arreter: () => {} }; }, { vus });

test('Claude corrige un passage : la donnée déjà jugée qui s’y appuie est à revérifier', async () => {
  const { a, n, m, dire } = monter(), d = informations(a, n).groupes.flatMap((g) => g.donnees).find((y) => y.cle === `mention/${m}/identite`); verifier(a, n, [{ cle: d.cle, valeur: d.valeur, decision: 'valide' }]); dire('C’est Bigot');
  const s = surveiller(a, { executer: faux((x) => ({ reponses: x.a_traiter.map((y) => ({ fil: y.fil, texte: 'Corrigé.' })), remplacements: [{ champ: 'texte', avant: 'Bagot', apres: 'Bigot' }] })) }); s.prevenir(n); await s.attendre(); assert.deepEqual(aReverifier(a, n).map((y) => [y.cle, y.avant]), [[d.cle, 'Bagot Pierre']]);
});
test('un commentaire transmis reçoit sa réponse et la correction, sur cet acte seulement', async () => {
  const { a, n, m, dire, fils } = monter(), autre = enregistrerActe(a, { type: 'deces', date: '1950', texte: 'Autre', mentions: [{ nom: 'Roux', role: 'defunt' }] }).id, f = dire('Le mois est sûr', { cle: 'acte/doutes', debut: 0, extrait: 'Mois incertain.' });
  commenter(a, n, { texte: 'brouillon secret' });
  const finis = [], ex = faux((d) => ({ reponses: d.a_traiter.map((x) => ({ fil: x.fil, texte: 'Corrigé.' })), remplacements: [{ champ: 'texte', avant: 'aout', apres: 'août' }], champs: { doutes: '' }, mentions: [{ id: m, note: 'Grand-père, d’après l’utilisateur' }], suite: ['Chercher son mariage.'] })), s = surveiller(a, { executer: ex, fini: (x) => finis.push(x) });
  s.prevenir(n); assert.equal(s.etat(n).etat, 'en_cours'); await s.attendre();
  assert.equal(s.etat(n), null); assert.deepEqual(finis, [n]); const x = lireActe(a, n); assert.equal(x.texte, 'Bagot Pierre, le trois août'); assert.equal(x.doutes, ''); assert.match(x.mentions[0].note, /Grand-père/); assert.equal(x.mentions[0].nom, 'Bagot'); assert.equal(lireActe(a, autre).texte, 'Autre');
  const [fil] = fils().filter((y) => y.id === f); assert.equal(fil.messages.at(-1).auteur, 'Claude'); assert.equal(fil.regle, 0, 'L’utilisateur seul le dit réglé');
  assert.equal(ex.vus.length, 1); assert.doesNotMatch(JSON.stringify(ex.vus), /brouillon secret/);
  assert.match(commandes.bilan.faire(a), /À FAIRE n° 1, A1 : Chercher son mariage/); commandes.fait.faire(a, {}, ['1']); assert.doesNotMatch(commandes.bilan.faire(a), /À FAIRE/);
  assert.equal(JSON.parse(a.db.prepare('SELECT avant FROM relectures').get().avant).texte, 'Bagot Pierre, le trois aout');
  const relue = lister([a]).lignes.filter((y) => y.contexte === 'relecture'); assert.equal(relue.length, 1, 'une relecture, une ligne'); assert.equal(relue[0].auteur, 'Claude'); assert.match(relue[0].action, /^Acte relu, .*transcription corrigée/);
});
test('une réponse incomplète ou une correction inapplicable n\'écrit rien, et le commentaire reste en attente', async () => {
  for (const [r, motif] of [[{ reponses: [] }, /sans réponse/], [{ remplacements: [{ champ: 'texte', avant: 'absent', apres: 'x' }] }, /inapplicable/], [{ remplacements: [{ champ: 'texte', avant: 't', apres: 'x' }] }, /inapplicable/], [{ mentions: [{ id: 999, nom: 'X' }] }, /pas de cet acte/]]) {
    const { a, n, dire, fils } = monter(); dire('Relis'); const s = surveiller(a, { executer: faux((d) => ({ reponses: d.a_traiter.map((x) => ({ fil: x.fil, texte: 'Oui.' })), champs: { lieu: 'Ailleurs' }, ...r })) });
    s.prevenir(n); await s.attendre(); assert.equal(s.etat(n).etat, 'echec'); assert.match(s.etat(n).raison, motif); assert.equal(lireActe(a, n).lieu, 'Fictilambre'); assert.equal(fils()[0].messages.length, 1); assert.match(commandes.bilan.faire(a), /ÉCHEC/);
  }
});
test('Claude en panne : l\'échec est dit, réessayer suffit ; un site relancé reprend ce qui attend', async () => {
  const { a, n, dire, fils } = monter(); dire('Relis'); let panne = true; const ex = faux((d) => { if (panne) throw new Error('limite atteinte'); return { reponses: d.a_traiter.map((x) => ({ fil: x.fil, texte: 'Vu.' })) }; }), s = surveiller(a, { executer: ex });
  s.prevenir(n); await s.attendre(); assert.equal(s.etat(n).raison, 'limite atteinte'); assert.equal(ex.vus.length, 1, 'pas de boucle');
  panne = false; s.prevenir(n); await s.attendre(); assert.equal(s.etat(n), null); assert.equal(fils()[0].messages.length, 2);
  s.prevenir(n); await s.attendre(); assert.equal(ex.vus.length, 2, 'rien en attente : Claude n’est pas appelé');
});
test('un acte ou un fil modifié pendant la relecture est relu, jamais écrasé', async () => {
  const { a, n, dire, fils } = monter(), f = dire('Premier'); let tour = 0;
  const s = surveiller(a, { executer: faux((d) => { tour++; if (tour === 1) enregistrerActe(a, { id: n, lieu: 'Fictidouai' }); if (tour === 2) { commenter(a, n, { fil: f, texte: 'Et aussi ceci' }); transmettre(a, n); } return { reponses: d.a_traiter.map((x) => ({ fil: x.fil, texte: `Tour ${tour}` })) }; }) });
  s.prevenir(n); await s.attendre(); assert.equal(tour, 3); assert.equal(lireActe(a, n).lieu, 'Fictidouai'); assert.deepEqual(fils()[0].messages.map((m) => m.texte), ['Premier', 'Et aussi ceci', 'Tour 3']);
});
test('fermer arrête Claude et n\'écrit plus rien', async () => {
  const { a, n, dire, fils } = monter(); dire('Relis'); let arrete = false, finir; const s = surveiller(a, { executer: () => ({ fin: new Promise((ok) => { finir = ok; }), arreter: () => { arrete = true; finir({ resultat: { reponses: [] }, tokens: 0 }); } }) });
  s.prevenir(n); while (!finir) await new Promise((ok) => setTimeout(ok, 5)); s.fermer(); await s.attendre(); assert.ok(arrete); assert.equal(fils()[0].messages.length, 1); assert.equal(a.db.prepare('SELECT count(*) n FROM relectures').get().n, 0);
});
