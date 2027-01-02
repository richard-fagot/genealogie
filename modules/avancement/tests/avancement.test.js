import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../../validation/contrat.js';
import * as A from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const JOUR = Math.floor(Date.UTC(2026, 11, 25) / 864e5), neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'ava-')));
const personne = (a, prenoms, plus = {}) => V.proposer(a, { nom: 'Roux', prenoms, sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', ...plus }).id;
/** Un acte et ses mentions rattachées : [[personne, rôle]…]. */
const acte = (a, type, date, lieu, qui, plus = {}) => { const x = enregistrerActe(a, { type, date, lieu, texte: 'texte', lecture: 'complete', mentions: qui.map(([, role]) => ({ nom: 'Roux', prenoms: 'X', role })), ...plus }); qui.forEach(([id], n) => { const d = V.dossier(a, id); V.proposer(a, { ...refaire(d), id, mentions: [...d.mentions.map((m) => ({ id: m.mention_id, confiance: m.confiance })), { id: x.mentions[n], confiance: 'prouve' }] }); }); return x.id; };
const refaire = (d) => ({ avis: 'Sûr.', preuves: 'Acte.', faits: d.faits.map((f) => ({ type: f.type, date: f.date, lieu: f.lieu, valeur: f.valeur, confiance: f.confiance, sources: f.sources.map((s) => s.acte ?? s.libelle) })), unions: d.unions?.filter((u) => u.porteur === d.individu.id).map((u) => ({ conjoint: u.a === d.individu.id ? u.b : u.a, confiance: u.confiance, sources: u.sources.map((s) => s.acte ?? s.libelle), faits: u.faits.map((f) => ({ type: f.type, date: f.date, lieu: f.lieu, confiance: f.confiance, sources: f.sources.map((s) => s.acte ?? s.libelle) })) })) });
const fait = (type, date, lieu) => ({ type, date, lieu, confiance: 'probable', sources: ['indice'] });
const voir = (a, id) => { const p = A.avancement(a, JOUR).personnes[id]; return { ...p, c: Object.fromEntries([...p.classiques, ...p.approfondis].map((c) => [c.cle, c])), etats: Object.fromEntries([...p.classiques, ...p.approfondis].map((c) => [c.cle, c.etat])) }; };
const juger = (a, n) => { const i = V.informations(a, n); V.verifier(a, n, i.groupes.flatMap((g) => g.donnees).map((d) => ({ cle: d.cle, valeur: d.valeur, decision: 'valide' }))); };

test('six carrés vides au départ, puis orange, puis vert quand l’utilisateur a tout validé', () => {
  const a = neuf(), id = personne(a, 'Jean', { faits: [fait('NAISSANCE', '1850', 'Valfictif'), fait('DECES', '1900', 'Valfictif')] });
  let p = voir(a, id); assert.deepEqual(p.classiques.map((c) => c.cle), ['naissance', 'bapteme', 'mariage', 'mariage_religieux', 'deces', 'sepulture']); assert.ok(p.classiques.every((c) => c.couleur === 'vide' && c.mots === 'à chercher')); assert.equal(p.etat, 'a_chercher');
  assert.deepEqual(p.approfondis.map((c) => c.cle), ['militaire', 'habitation', 'notaire', 'cadastre', 'justice']);
  const n = acte(a, 'naissance', '3 mai 1850', 'Valfictif', [[id, 'enfant']]); p = voir(a, id);
  assert.deepEqual([p.c.naissance.couleur, p.c.naissance.mots, p.c.naissance.actes, p.c.bapteme.couleur, p.etat, p.aValider], ['orange', 'acte à valider', [n], 'vide', 'a_valider', [n]]);
  juger(a, n); p = voir(a, id); assert.deepEqual([p.c.naissance.couleur, p.etat, p.aValider], ['vert', 'a_chercher', []]);
});
test('avant l’état civil : l’acte « naissance » du curé est un baptême, le carré public est barré avec son motif', () => {
  const a = neuf(), id = personne(a, 'Anne', { sexe: 'F', faits: [fait('NAISSANCE', '4 mai 1756', 'Valfictif'), fait('DECES', '1791', 'Valfictif')] }), n = acte(a, 'naissance', '4 mai 1756', 'Valfictif', [[id, 'enfant']]), p = voir(a, id);
  assert.deepEqual([p.etats.naissance, p.c.naissance.couleur, p.c.bapteme.actes, p.etats.deces, p.etats.militaire], ['sans_objet', 'barre', [n], 'sans_objet', 'sans_objet']); assert.match(p.c.naissance.calcule, /^Née avant le 20 septembre 1792/);
  const b = personne(a, 'Belge', { faits: [fait('NAISSANCE', '1794', 'Fictikerke (Belgique)')] }), c = personne(a, 'Limite', { faits: [fait('NAISSANCE', '1794', 'Valfictif')] }), d = personne(a, 'Ailleurs', { faits: [fait('NAISSANCE', '1750', null)] });
  assert.deepEqual([b, c, d].map((x) => voir(a, x).etats.naissance), ['sans_objet', 'a_chercher', 'a_chercher'], 'pays inconnu : rien n’est affirmé');
});
test('en Pologne avant 1946, un acte du curé remplit les deux carrés ; ensuite, un seul', () => {
  const a = neuf(), l = 'Imielno (Pologne)', x = personne(a, 'Jan', { faits: [fait('NAISSANCE', '1888', l)] }), y = personne(a, 'Ewa', { sexe: 'F', faits: [fait('NAISSANCE', '1950', l)] }), n = acte(a, 'naissance', '1888', l, [[x, 'enfant']]), m = acte(a, 'naissance', '1950', l, [[y, 'enfant']]);
  assert.deepEqual([voir(a, x).c.naissance.actes, voir(a, x).c.bapteme.actes, voir(a, y).c.naissance.actes, voir(a, y).c.bapteme.actes], [[n], [n], [m], []]); assert.match(voir(a, x).c.bapteme.note, /registre du curé/);
});
test('militaire : femmes et hommes d’avant 1798 ; décès : barré tant que la personne est peut-être en vie', () => {
  const a = neuf(), P = (p, sexe, date) => voir(a, personne(a, p, { sexe, faits: [fait('NAISSANCE', date, 'Valfictif')] })).etats;
  assert.deepEqual([P('Eve', 'F', '1880'), P('Luc', 'M', '1880'), P('Guy', 'M', '1770')].map((e) => e.militaire), ['sans_objet', 'a_chercher', 'sans_objet']);
  assert.deepEqual([P('Léo', 'M', '1960'), P('Paul', 'M', '1880')].map((e) => [e.deces, e.sepulture]), [['sans_objet', 'sans_objet'], ['a_chercher', 'a_chercher']]);
});
test('L’utilisateur remet à chercher tout acte barré, calcul compris ; décès et sépulture ensemble ; Claude ne peut pas', () => {
  const a = neuf(), eve = personne(a, 'Eve', { sexe: 'F', faits: [fait('NAISSANCE', '1960', 'Valfictif')] }), anne = personne(a, 'Anne', { sexe: 'F', faits: [fait('NAISSANCE', '1756', 'Valfictif'), fait('DECES', '1791', 'Valfictif')] }), e = (id = eve) => { const x = voir(a, id).etats; return [x.militaire, x.deces, x.sepulture, x.naissance]; }, dire = (o, qui = 'Utilisateur') => A.declarer(a, { individu: eve, ...o }, qui);
  assert.deepEqual([e(), e(anne)], [['sans_objet', 'sans_objet', 'sans_objet', 'a_chercher'], ['sans_objet', 'sans_objet', 'a_chercher', 'sans_objet']]);
  assert.throws(() => dire({ element: 'deces', etat: 'a_chercher' }, 'Claude'), /Seul l’utilisateur/); dire({ element: 'deces', etat: 'a_chercher' }); dire({ element: 'deces', etat: 'a_chercher' });
  assert.deepEqual(e(), ['sans_objet', 'a_chercher', 'a_chercher', 'a_chercher']); let c = voir(a, eve).c.deces; assert.deepEqual([c.couleur, c.calcule], ['vide', undefined]); assert.match(c.leve, /^Peut-être en vie/); assert.throws(() => dire({ element: 'deces', etat: 'sans_objet', motif: 'En vie.' }, 'Claude'), /remis cet acte/);
  dire({ element: 'militaire', etat: 'a_chercher' }); assert.equal(e()[0], 'a_chercher', 'une femme peut avoir servi');
  dire({ element: 'deces', etat: 'introuvable', motif: 'Registre brûlé.' }); assert.deepEqual(e().slice(1, 3), ['introuvable', 'a_chercher']); dire({ element: 'deces', etat: 'a_chercher' }); assert.deepEqual(e().slice(1, 3), ['a_chercher', 'a_chercher']);
  dire({ element: 'deces', etat: 'sans_objet', motif: 'Erreur, elle vit.' }); assert.deepEqual(e().slice(1, 3), ['sans_objet', 'sans_objet'], 'retour au calcul');
  A.declarer(a, { individu: anne, element: 'naissance', etat: 'a_chercher' }, 'Utilisateur'); assert.deepEqual(e(anne), ['sans_objet', 'sans_objet', 'a_chercher', 'a_chercher'], 'les autres ne bougent pas');
  dire({ element: 'deces', etat: 'a_chercher' }); const n = acte(a, 'deces', '2001', 'Valfictif', [[eve, 'defunte']]); c = voir(a, eve).c.deces; assert.deepEqual([c.actes, c.etat, c.leve], [[n], 'a_valider', undefined]);
  const zoe = personne(a, 'Zoé', { sexe: 'F', faits: [fait('NAISSANCE', '1960', 'Valfictif')] }); acte(a, 'deces', '2001', 'Valfictif', [[zoe, 'defunte']]); assert.equal(e(zoe)[2], 'a_chercher', 'un acte de décès suffit : elle n’est plus « peut-être en vie »');
});
test('deux mariages, quatre carrés ; chaque acte va au bon, un conjoint précédent n’est pas l’époux', () => {
  const a = neuf(), eve = personne(a, 'Eve', { sexe: 'F' }), zoe = personne(a, 'Zoé', { sexe: 'F' }), luc = personne(a, 'Luc', { unions: [{ conjoint: eve, confiance: 'probable', sources: ['x'], faits: [fait('MARIAGE', '1850', 'Valfictif')] }, { conjoint: zoe, confiance: 'probable', sources: ['x'], faits: [fait('MARIAGE', '1860', 'Valfictif')] }] });
  const n = acte(a, 'mariage', '2 mai 1860', 'Valfictif', [[luc, 'epoux'], [zoe, 'epouse'], [eve, 'conjoint precedent']]), p = voir(a, luc);
  assert.deepEqual(p.classiques.filter((c) => c.colonne === 'mariage').map((c) => [c.avec.nom, c.element, c.actes]), [['Eve ROUX', 'mariage', []], ['Eve ROUX', 'mariage_religieux', []], ['Zoé ROUX', 'mariage', [n]], ['Zoé ROUX', 'mariage_religieux', []]]);
  V.noterRecherche(a, { nom: 'Roux', type: 'mariage', issue: 'absent', resultat: 'rien', pour: [{ individu: luc, element: 'mariage' }, { individu: eve, element: 'mariage' }] });
  assert.deepEqual([voir(a, luc).c[`mariage|${eve}`].etat, voir(a, luc).c[`mariage_religieux|${eve}`].etat], ['cherche', 'a_chercher']);
});
test('une table et une tombe sont des indices ; un document d’un autre genre ajoute son carré, pas une photo', () => {
  const a = neuf(), id = personne(a, 'Jean', { faits: [fait('NAISSANCE', '1850', 'Valfictif'), fait('DECES', '1900', 'Valfictif')] }), t = acte(a, 'table_naissances', '1850', 'Valfictif', [[id, 'enfant']]), s = acte(a, 'tombe', '1900', 'Valfictif', [[id, 'defunt']]);
  let p = voir(a, id); assert.deepEqual([p.etats.naissance, p.c.naissance.indices, p.etats.sepulture, p.c.sepulture.indices], ['a_chercher', [t], 'a_chercher', [s]]);
  const pere = personne(a, 'Pierre'), r = acte(a, 'recensement', '1872', 'Valfictif', [[pere, 'chef'], [id, 'fils']]), m = acte(a, 'dossier de mineur', '1865', 'Fictidouai', [[id, 'mineur'], [pere, 'pere']]); acte(a, 'photographie', '1870', 'Valfictif', [[id, 'photographié']]);
  p = voir(a, id); assert.deepEqual([p.c.habitation.actes, p.c['dossier de mineur'].actes, p.c['dossier de mineur'].nom, p.approfondis.length], [[r], [m], 'Dossier de mineur', 6]); assert.deepEqual([voir(a, pere).c.habitation.actes, voir(a, pere).approfondis.length], [[r], 5], 'le dossier n’est pas celui du père');
});
test('un carré par document : chacun son état, par date ; un document attendu ailleurs a le sien', () => {
  const a = neuf(), id = personne(a, 'Jean', { faits: [fait('NAISSANCE', '1850', 'Valfictif'), fait('DECES', '1900', 'Valfictif')] }), tard = acte(a, 'recensement', '1891', 'Valfictif', [[id, 'chef']]), tot = acte(a, 'recensement', '1881', 'Valfictif', [[id, 'chef']]); juger(a, tot);
  const l = () => voir(a, id).approfondis.filter((c) => c.element === 'habitation').map((c) => [c.actes, c.couleur]); assert.deepEqual(l(), [[[tot], 'vert'], [[tard], 'orange']]);
  assert.equal(new Set(voir(a, id).approfondis.map((c) => c.cle)).size, 6, 'chaque carré a sa clé'); const m = acte(a, 'matricule', '1870', 'Fictirodez', [[id, 'conscrit']]); A.declarer(a, { individu: id, element: 'militaire', etat: 'attendu', libelle: 'Matricule, Fictirodez', lieu: 'Fictirodez', motif: 'Cité.' }, 'Claude');
  assert.deepEqual(voir(a, id).approfondis.filter((c) => c.element === 'militaire').map((c) => c.actes), [[], [m]]);
});
test('cherché sans succès reste vide ; la proposition de Claude aussi, jusqu’à ce que l’utilisateur confirme', () => {
  const a = neuf(), id = personne(a, 'Jean', { faits: [fait('NAISSANCE', '1850', 'Valfictif'), fait('DECES', '1900', 'Valfictif')] }), e = () => { const c = voir(a, id).c.sepulture; return [c.etat, c.couleur]; }, chercher = (issue) => V.noterRecherche(a, { nom: 'Roux', prenoms: 'Jean', type: 'sepulture', issue, resultat: 'rien', individus: [id] });
  chercher('lacune'); assert.deepEqual(e(), ['cherche', 'vide']); chercher('incomplet'); assert.deepEqual(e(), ['commence', 'vide']);
  const dire = (motif, etat = 'introuvable') => A.commandes.declarer.faire(a, { individu: id.slice(0, 8), element: 'sepulture', etat, motif }); assert.throws(() => dire(' '), /motif/); assert.throws(() => dire('x', 'perdu'), /État inconnu/);
  dire('Registre détruit.'); assert.deepEqual(e(), ['a_confirmer', 'vide']); assert.equal(voir(a, id).c.sepulture.mots, 'introuvable ? à confirmer'); const [x] = A.avancement(a, JOUR).propositions; assert.deepEqual([x.nom, x.carre, x.motif], ['Jean ROUX', 'Sépulture', 'Registre détruit.']);
  A.retirer(a, x.id, id); assert.deepEqual(e(), ['commence', 'vide']); assert.throws(() => dire('Registre détruit.'), /motif nouveau/); assert.throws(() => A.confirmer(a, x.id), /plus à jour/);
  dire('Registre brûlé en 1916.'); const [y] = A.avancement(a, JOUR).propositions; assert.throws(() => A.confirmer(a, y.id, 'autre'), /plus à jour/); A.confirmer(a, y.id, id); assert.deepEqual(e(), ['introuvable', 'barre']); assert.throws(() => dire('Autre idée.', 'attente'), /déjà tranché/);
  A.retirer(a, y.id, id); assert.deepEqual(e(), ['commence', 'vide']); assert.throws(() => dire('Registre brûlé en 1916.'), /motif nouveau/, 'L’utilisateur est revenu dessus'); A.declarer(a, { individu: id, element: 'sepulture', etat: 'introuvable', motif: 'Oui, brûlé.' }, 'Utilisateur');
  const n = acte(a, 'sepulture', '1900', 'Valfictif', [[id, 'defunt']]); assert.deepEqual([e(), voir(a, id).c.sepulture.actes], [['a_valider', 'orange'], [n]], 'un acte trouvé l’emporte');
});
test('terminé quand tous les classiques sont verts ou barrés ; un carré ajouté compte et prend les actes de son lieu', () => {
  const a = neuf(), id = personne(a, 'Jean', { faits: [fait('NAISSANCE', '1850', 'Valfictif'), fait('DECES', '1900', 'Valfictif')] }), n = acte(a, 'naissance', '3 mai 1850', 'Valfictif', [[id, 'enfant']]); juger(a, n);
  for (const element of ['bapteme', 'mariage', 'mariage_religieux', 'deces']) A.declarer(a, { individu: id, element, etat: 'introuvable', motif: 'Détruit.' }, 'Utilisateur'); assert.equal(voir(a, id).etat, 'a_chercher');
  A.declarer(a, { individu: id, element: 'sepulture', etat: 'sans_objet', motif: 'Mort en mer.' }, 'Utilisateur'); assert.equal(voir(a, id).etat, 'termine'); assert.match(A.commandes.bilan.faire(a)[0], /1 terminée/);
  assert.throws(() => A.declarer(a, { individu: id, element: 'mariage', etat: 'attendu', motif: 'x' }, 'Claude'), /libellé/);
  A.declarer(a, { individu: id, element: 'mariage', etat: 'attendu', libelle: 'Mariage civil, Fictibourg', lieu: 'Fictibourg', motif: 'Cité par l’acte religieux.' }, 'Claude'); let p = voir(a, id); assert.deepEqual([p.etat, p.classiques.length, p.c['mariage|Mariage civil, Fictibourg'].etat, p.etats.mariage], ['a_chercher', 7, 'a_chercher', 'introuvable']);
  A.declarer(a, { individu: id, element: 'mariage', libelle: 'Mariage civil, Fictibourg', etat: 'attente', echeance: 'janvier 2027', motif: 'Demandé.' }, 'Claude'); assert.equal(voir(a, id).c['mariage|Mariage civil, Fictibourg'].etat, 'attente');
  const m = acte(a, 'mariage', '1880', 'Fictibourg (Allemagne)', [[id, 'epoux']]); p = voir(a, id); assert.deepEqual([p.c['mariage|Mariage civil, Fictibourg'].actes, p.c.mariage.actes], [[m], []]);
});
test('une fratrie n’est pas suivie ; aucune commande ne confirme', () => {
  const a = neuf(), pere = personne(a, 'Pierre'), lien = { parents: [{ id: pere, role: 'pere', confiance: 'probable', sources: ['x'] }] }, moi = V.declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Moi', sexe: 'M' }); V.proposer(a, { id: moi, avis: 'x', preuves: 'x', ...lien }); const frere = personne(a, 'Frère', lien);
  assert.deepEqual(Object.keys(A.avancement(a, JOUR).personnes).sort(), [moi, pere].sort()); assert.ok(!A.avancement(a, JOUR).personnes[frere]); assert.deepEqual(Object.keys(A.commandes), ['bilan', 'voir', 'declarer']); assert.match(A.commandes.voir.faire(a, {}, ['Pierre']).join('\n'), /□ Naissance : à chercher/);
});
