import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import sharp from 'sharp';
import { enregistrerActe as poserBrut, enregistrerSignature, enregistrerVue, lireActe, noterRecherche as noterSeule } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'gen-')));
const base = { avis: 'Très probable.', preuves: 'Noms et dates concordent.' };
const acte = (a, nom = 'Roux') => enregistrerActe(a, { type: 'naissance', date: '1850', texte: 'texte', lecture: 'complete', mentions: [{ nom, role: 'enfant' }] });
const proposer = (a, nom, plus = {}) => { const x = acte(a, nom); return { acte: x, ...V.proposer(a, { nom, prenoms: 'Jean', sexe: 'M', ...base, faits: [{ type: 'NAISSANCE', date: '1850', lieu: 'Valfictif', confiance: 'prouve', sources: [x.id] }], mentions: [{ id: x.mentions[0], confiance: 'probable' }], ...plus }) }; };
/** Décide comme l’utilisateur dans le site : sur la version affichée. « valide » est un témoignage, avec sa phrase. */
const decider = (a, f, decision, commentaire = decision === 'valide' ? 'Je l’ai connu.' : undefined) => V.decider(a, f.id, { decision, commentaire, version: V.carnetDe(a, f.id).version });
const lire = (f) => readFileSync(f.chemin ?? f, 'utf8');
const statut = (a, id) => V.dossier(a, id).individu.statut;
const enfant = (id, x) => ({ enfants: [{ id, confiance: 'probable', sources: ['indice'], ...x }] });

test('un individu à la fois : effets, ordre de passage, remarques à traiter', () => {
  const a = neuf(), [f, g, h, k] = ['Un', 'Deux', 'Trois', 'Quatre'].map((n) => proposer(a, n));
  decider(a, f, 'valide'); decider(a, g, 'rejete', 'homonyme'); decider(a, h, 'a_revoir', 'chercher le mariage');
  assert.deepEqual([f, g, h, k].map((x) => statut(a, x.id)), ['valide', 'rejete', 'en_cours', 'a_valider']);
  assert.deepEqual(V.aValider(a), [], 'une personne citée par un acte se valide avec lui');
  assert.deepEqual(V.aRevoir(a).map((x) => x.commentaire), ['chercher le mariage']);
  assert.deepEqual(V.lireIndividus(a).individus.map((i) => i.faits.length), [1]);
  assert.ok(lireActe(a, g.acte.id), 'acte conservé après rejet');
  assert.throws(() => decider(a, f, 'valide'), /n'attend plus/); assert.throws(() => decider(a, k, 'a_revoir', ' '), /ce qu'il faut chercher/); assert.throws(() => decider(a, k, 'peut-être'), /inconnue/);
  V.proposer(a, { id: h.id, ...base }); assert.deepEqual(V.aRevoir(a), [], 'nouveau dossier = remarque traitée');
});
test('décision sur une version périmée : non appliquée, mais gardée', () => {
  const a = neuf(), f = proposer(a, 'Roux'), { version } = V.carnetDe(a, f.id);
  enregistrerActe(a, { id: f.acte.id, texte: 'relecture : 1851' });
  assert.throws(() => V.decider(a, f.id, { decision: 'valide', version }), /ont changé/); assert.equal(statut(a, f.id), 'a_valider');
  assert.equal(V.carnetDe(a, f.id).decisions[0].appliquee, 0);
  decider(a, f, 'valide'); assert.equal(statut(a, f.id), 'valide');
});
test('ajouter une traduction ne périme pas la fiche', () => {
  const a = neuf(), f = proposer(a, 'Roux'), { version } = V.carnetDe(a, f.id);
  enregistrerActe(a, { id: f.acte.id, langue: 'néerlandais', traduction: 'texte traduit' }); assert.equal(lireActe(a, f.acte.id).traduction, 'texte traduit');
  V.decider(a, f.id, { decision: 'valide', commentaire: 'souvenir', version }); assert.equal(statut(a, f.id), 'valide');
});
test('annuler rend l\'état exact, y compris des ascendants d\'un rejeté ; impossible après de nouvelles preuves', () => {
  const a = neuf(), f = proposer(a, 'Roux'), p = proposer(a, 'Pere', enfant(f.id)); decider(a, p, 'valide');
  const etat = () => JSON.stringify(['individus', 'faits', 'filiations', 'rattachements', 'dossiers'].map((t) => a.db.prepare(`SELECT * FROM ${t}`).all())), avant = etat();
  for (const d of ['valide', 'rejete', 'a_revoir']) { decider(a, f, d, 'motif'); assert.notEqual(etat(), avant); assert.ok(V.carnetDe(a, f.id).annulable); V.annulerDecision(a, f.id); assert.equal(etat(), avant, d); }
  assert.throws(() => V.annulerDecision(a, f.id), /Aucune décision/);
  decider(a, f, 'valide'); V.proposer(a, { id: f.id, ...base, faits: [{ type: 'DECES', date: '1900', confiance: 'possible', sources: ['indice'] }] });
  assert.equal(V.carnetDe(a, f.id).annulable, false); assert.throws(() => V.annulerDecision(a, f.id), /nouvelles preuves/);
});
test('ordre : de l’utilisateur vers ses ancêtres, père avant mère, puis les autres', () => {
  const a = neuf(), seul = proposer(a, 'Seul'), r = V.declarer(a, { origine: 'famille:1', nom: 'Bagot', sexe: 'M' });
  const m = proposer(a, 'Mere', { ...enfant(r), sexe: 'F' }), p = proposer(a, 'Pere', enfant(r)), g = proposer(a, 'Aieul', enfant(p.id)), frere = proposer(a, 'Frere', { parents: [{ id: p.id, confiance: 'probable', sources: ['indice'] }] });
  assert.deepEqual(V.actesAValider(a).map((x) => x.id), [p, m, g, seul].map((x) => x.acte.id), 'l’acte d’un frère seul n’y est pas');
  assert.match(V.commandes.individus.faire(a, {}, ['Frere']), /fratrie/); assert.equal(V.lignee(a).fratrie.has(frere.id), true);
});
test('une modification de l’utilisateur n\'est jamais écrasée', () => {
  const a = neuf(), f = proposer(a, 'Roux'), note = join(a.dossier, 'fiches/individus', V.nomFiche(a, f.id));
  writeFileSync(note, 'mes notes');
  V.proposer(a, { id: f.id, ...base, avis: 'Autre avis.' });
  const arch = readdirSync(join(a.dossier, 'archives')).map((n) => readFileSync(join(a.dossier, 'archives', n), 'utf8'));
  assert.ok(arch.includes('mes notes'));
});
test('contradiction après validation, puis rejet : remise en cause des ascendants', () => {
  const a = neuf(), f = proposer(a, 'Roux'); decider(a, f, 'valide');
  const p = proposer(a, 'Pere', enfant(f.id)); decider(a, p, 'valide');
  const r = V.rouvrir(a, f.id, 'deux actes de décès');
  assert.equal(statut(a, f.id), 'valide'); assert.equal(V.dossier(a, f.id).individu.signale, 'deux actes de décès');
  assert.ok(r.chemin); decider(a, f, 'rejete', 'confusion');
  assert.equal(statut(a, f.id), 'rejete'); assert.equal(statut(a, p.id), 'valide');
  assert.match(V.dossier(a, p.id).individu.signale, /Dépend de/); assert.ok(V.dossier(a, p.id).dossier.ouvert);
});
test('rejet d\'un complément : l\'individu reste intact', () => {
  const a = neuf(), f = proposer(a, 'Roux'); decider(a, f, 'valide');
  const c = V.proposer(a, { id: f.id, ...base, faits: [{ type: 'DECES', date: '1900', confiance: 'possible', sources: ['arbre en ligne'] }] });
  assert.equal(V.lireIndividus(a).individus[0].faits.length, 1);
  decider(a, c, 'rejete');
  assert.equal(statut(a, f.id), 'valide'); assert.deepEqual(V.lireIndividus(a).individus[0].faits.map((x) => x.type), ['NAISSANCE']);
});
test('aucune limite de générations, à valider ou candidat ; une personne sans acte attend un témoignage', () => {
  const a = neuf(), candidat = (nom, plus) => V.proposer(a, { nom, prenoms: 'Jean', sexe: 'M', ...plus }), c = [candidat('C0')];
  for (let n = 1; n <= 5; n++) c.push(candidat(`C${n}`, enfant(c[n - 1].id)));
  assert.ok(c.every((x) => statut(a, x.id) === 'en_cours')); assert.match(lire(c[5]), /^Statut : candidat\./m); assert.match(V.commandes.individus.faire(a, {}, ['C5']), /\[candidat\]/);
  assert.equal(statut(a, proposer(a, 'Haut', enfant(c[5].id)).id), 'a_valider');
  assert.deepEqual(V.aValider(a).map((x) => [x.id, x.nature]), c.map((x) => [x.id, 'sans_acte']));
  assert.throws(() => decider(a, c[3], 'valide', ' '), /comment tu connais/); assert.equal(statut(a, c[3].id), 'en_cours');
  decider(a, c[3], 'valide', 'Mon oncle Paul en parlait.'); assert.equal(statut(a, c[3].id), 'valide'); assert.equal(V.carnetDe(a, c[3].id).decisions[0].commentaire, 'Mon oncle Paul en parlait.');
  V.annulerDecision(a, c[3].id); assert.equal(statut(a, c[3].id), 'en_cours');
});
test('« à revoir » reste distinct de « candidat »', () => {
  const a = neuf(), f = proposer(a, 'Roux'), fiche = () => lire(join(a.dossier, 'fiches/individus', V.nomFiche(a, f.id)));
  decider(a, f, 'a_revoir', 'chercher'); assert.match(fiche(), /^Statut : à revoir\./m);
  V.annulerDecision(a, f.id); assert.match(fiche(), /^Statut : à valider\./m);
});
test('pas de source, pas de fait ; détacher garde l\'acte ', () => {
  const a = neuf();
  assert.throws(() => V.proposer(a, { nom: 'X', ...base, faits: [{ type: 'NAISSANCE', date: '1850' }] }), /Pas de source/);
  assert.throws(() => V.proposer(a, { nom: 'X', ...base, faits: [{ type: 'NAISSANCE', confiance: 'prouve', sources: ['Geneanet'] }] }), /demande un acte/);
  const f = proposer(a, 'Roux'), m = f.acte.mentions[0];
  V.detacher(a, m, 'homonyme'); assert.equal(V.dossier(a, f.id).mentions.length, 0); assert.equal(lireActe(a, f.acte.id).mentions.length, 1);
});
test('individu déclaré : nom vide complété seulement après validation', () => {
  const a = neuf(), id = V.declarer(a, { origine: 'famille:2', sexe: 'M' }), x = acte(a);
  const f = V.proposer(a, { id, nom: 'Bagot', sources: [x.id], ...base });
  assert.equal(V.lireIndividus(a).individus[0].nom, null);
  decider(a, f, 'valide');
  assert.equal(V.lireIndividus(a).individus[0].nom, 'Bagot');
});

test('recherche rattachée : visible sur la fiche, sans périmer la décision ; oubli signalé', () => {
  const a = neuf(), f = proposer(a, 'Roux'), q = { nom: 'Roux', type: 'deces', lieu: 'Valfictif', issue: 'lacune', resultat: 'registre perdu' };
  assert.throws(() => V.noterRecherche(a, q), /individus/);
  assert.throws(() => V.noterRecherche(a, { ...q, individus: ['ffffffff'] }), /Aucun individu/);
  V.noterRecherche(a, { ...q, individus: [f.id.slice(0, 8)] });
  assert.match(lire(join(a.dossier, 'fiches/individus', V.nomFiche(a, f.id))), /## Recherches faites\n- .*LACUNE.*registre perdu/);
  decider(a, f, 'valide'); assert.equal(statut(a, f.id), 'valide');
  assert.equal(V.carnetDe(a, f.id).recherches[0].issue, 'lacune');
  noterSeule(a, q); assert.match(V.commandes.recherches.faire(a, {}, []), /^SANS PERSONNE n° 2/);
});

test('recherche : elle dit quel acte de qui elle visait ; un proche n’en hérite pas', () => {
  const a = neuf(), pere = V.proposer(a, { nom: 'Roux', prenoms: 'Kajetan', sexe: 'M' }).id, fils = V.proposer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', parents: [{ id: pere, role: 'pere', confiance: 'probable', sources: ['indice'] }] }).id;
  const vise = (i) => V.recherchesDe(a, i).map((r) => r.elements), q = { nom: 'Roux', type: 'décès', issue: 'absent', resultat: 'rien', individus: [pere, fils] }, alertes = () => V.commandes.recherches.faire(a, {}, []);
  V.noterRecherche(a, { ...q, prenoms: 'Kajetan' }); assert.deepEqual([vise(pere), vise(fils)], [[['deces']], [[]]]); assert.match(alertes(), /Tout est noté/);
  const n = V.noterRecherche(a, q); assert.match(alertes(), /^SANS CIBLE n° 2/); assert.deepEqual(vise(pere)[1], []);
  assert.throws(() => V.commandes['cibler-recherche'].faire(a, { id: n, pour: [{ individu: pere, element: 'mort' }] }), /Élément inconnu/);
  V.commandes['cibler-recherche'].faire(a, [{ id: n, pour: [{ individu: pere.slice(0, 8), element: 'sepulture' }] }]); assert.deepEqual([vise(pere)[1], vise(fils)[1]], [['sepulture'], []]);
  const oncle = V.proposer(a, { nom: 'Roux', prenoms: 'Luc', sexe: 'M' }).id; V.commandes['cibler-recherche'].faire(a, { id: n, pour: [{ individu: oncle, element: 'deces' }] }); assert.match(lire(join(a.dossier, 'fiches/individus', V.nomFiche(a, oncle))), /## Recherches faites/, 'une personne ajoutée par la cible a sa fiche à jour'); assert.match(alertes(), /Tout est noté/);
  V.commandes['cibler-recherche'].faire(a, { id: n, sans_element: 'survol' }); assert.deepEqual(vise(pere)[1], []); assert.match(alertes(), /Tout est noté/);
  V.noterRecherche(a, { nom: 'Roux', type: 'recensement', issue: 'absent', resultat: 'rien', pour: [{ individu: fils, element: 'habitation' }] }); assert.deepEqual(vise(fils).at(-1), ['habitation'], 'pour suffit à rattacher');
  V.noterRecherche(a, { ...q, issue: 'trouve' }); assert.match(alertes(), /Tout est noté/, 'réussie : l’acte fait foi');
});
test('un acte pas encore transcrit, ni déclaré impossible à transcrire, reste candidat', () => {
  const a = neuf(), f = proposer(a, 'Roux', { mentions: [] }), acte = f.acte.id, doutes = () => V.actesAValider(a)[0].doutes;
  assert.deepEqual(doutes(), []);
  enregistrerActe(a, { id: acte, lecture: 'partielle' }); assert.deepEqual(doutes(), ['Transcription partielle.']); assert.deepEqual(V.carnetDe(a, f.id).aTranscrire, [`A${acte} transcription partielle`]);
  enregistrerActe(a, { id: acte, lecture: 'complete', langue: 'néerlandais' }); assert.deepEqual(doutes(), ['Sans traduction.']);
  enregistrerActe(a, { id: acte, texte: '', sans_transcription: 'page déchirée' }); assert.deepEqual(doutes(), []);
});
test('signatures : aucune décision périmée, les douteuses listées, décision annulable ; actes sans image signalés', async () => {
  const a = neuf(), f = proposer(a, 'Roux'), g = proposer(a, 'Tavel'), photo = join(a.dossier, 'v.jpg'), fiche = () => readFileSync(join(a.dossier, 'fiches/individus', V.nomFiche(a, f.id)), 'utf8');
  assert.deepEqual(V.actesSansImage(a).map((x) => x.acte.id), [f.acte.id, g.acte.id]); assert.match(fiche(), /Image de l'acte non conservée/);
  assert.match([V.commandes.proposer.faire(a, { nom: 'Noir', ...base, mentions: [{ id: acte(a, 'Noir').mentions[0], confiance: 'probable' }] })].flat().join(), /IMAGE NON CONSERVÉE : A3/);
  await sharp({ create: { width: 400, height: 300, channels: 3, background: '#a00' } }).jpeg().toFile(photo);
  const v = (await enregistrerVue(a, { fichier: photo })).id; enregistrerActe(a, { id: f.acte.id, vues: [v] });
  assert.ok(!V.actesSansImage(a).some((x) => x.acte.id === f.acte.id));
  const { version } = V.carnetDe(a, f.id), s = { acte: f.acte.id, vue: v, lu: 'Roux', confiance: 'prouve', raison: 'Lisible.' };
  await enregistrerSignature(a, { ...s, zone: [0, 0, 10, 10], mention: f.acte.mentions[0] }); const n = await enregistrerSignature(a, { ...s, zone: [20, 0, 10, 10], mention: f.acte.mentions[0], confiance: 'possible' });
  assert.equal(V.carnetDe(a, f.id).version, version); decider(a, f, 'valide');
  const [d, ...reste] = V.signatures(a); assert.deepEqual([d.id, d.individu.id, reste.length], [n, f.id, 0]);
  assert.throws(() => V.deciderSignature(a, n, { decision: 'valide', version: 'ancienne' }), /a changé/); assert.throws(() => V.deciderSignature(a, n, { decision: 'x', version: d.version }), /inconnue/);
  V.deciderSignature(a, n, { decision: 'valide', version: d.version }); assert.match(fiche(), /confiance faible, acceptée/); assert.deepEqual(V.signatures(a), []);
  V.deciderSignature(a, n, { decision: 'ecarte', version: d.version }); assert.doesNotMatch(fiche(), /possible, /);
  V.deciderSignature(a, n, { decision: 'propose', version: d.version }); assert.equal(V.signatures(a).length, 1);
  assert.equal(statut(a, f.id), 'valide'); assert.ok(V.carnetDe(a, f.id).annulable, 'la décision sur la personne reste annulable');
});
test('double nom : trouvé par les deux, fiche et version suivent, nom vide refusé', () => {
  const a = neuf(), x = enregistrerActe(a, { type: 'naissance', date: '1er juin 1871', lieu: 'Fictiflers', texte: 'Pierre Nodel', lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Nodel', prenoms: 'Pierre' }] }), s = { confiance: 'prouve', sources: [x.id] };
  const d = { nom: 'Bagot', prenoms: 'Pierre', sexe: 'M', mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }, id = V.proposer(a, { ...d, faits: [{ type: 'NOM_NAISSANCE', valeur: 'Nodel', ...s }] }).id;
  for (const n of ['Nodel', 'Bagot', 'Pierre Nodel']) assert.deepEqual(V.chercherIndividus(a, n).map((i) => i.id), [id]); assert.deepEqual(V.chercherIndividus(a, 'Roux'), []);
  assert.equal(V.nomComplet(V.dossier(a, id).individu), 'Pierre BAGOT (né NODEL)'); assert.match(V.commandes.individus.faire(a, {}, ['nodel']), /BAGOT \(né NODEL\).* A1/);
  assert.throws(() => V.proposer(a, { ...d, id, faits: [{ type: 'NOM_NAISSANCE', ...s }] }), /demande « valeur »/);
});
test('compléter ajoute sans effacer ni doubler, et ne valide rien', () => {
  const a = neuf(), f = proposer(a, 'Roux', { doutes: 'à garder' }), x = enregistrerActe(a, { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 't', lecture: 'complete', mentions: [{ nom: 'Roux', prenoms: 'Jean', role: 'epoux' }, { nom: 'Roux', prenoms: 'Paul', role: 'pere_epoux' }] });
  const pere = V.completer(a, { nom: 'Roux', prenoms: 'Paul', sexe: 'M', mentions: [{ id: x.mentions[1], confiance: 'prouve' }] });
  const plus = { id: f.id, faits: [{ type: 'NAISSANCE', date: '1850', lieu: 'Valfictif', confiance: 'prouve', sources: [x.id] }, { type: 'METIER', valeur: 'tisserand', confiance: 'prouve', sources: [x.id] }], parents: [{ id: pere, confiance: 'prouve', sources: [x.id] }], mentions: [{ id: x.mentions[0], confiance: 'prouve' }] };
  V.completer(a, plus); V.completer(a, plus);
  const d = V.dossier(a, f.id); assert.deepEqual(d.faits.map((y) => [y.type, y.statut, y.sources.map((s) => s.acte)]), [['NAISSANCE', 'propose', [f.acte.id, x.id]], ['METIER', 'propose', [x.id]]]);
  assert.equal(d.mentions.length, 2); assert.equal(d.filiations.length, 1); assert.equal(d.dossier.doutes, 'à garder'); assert.equal(statut(a, f.id), 'a_valider'); assert.equal(statut(a, pere), 'en_cours');
  decider(a, f, 'rejete', 'homonyme'); assert.throws(() => V.completer(a, plus), /rejeté/); assert.throws(() => V.completer(a, { sexe: 'M' }), /nom ou un prénom/);
});
test('réécrire une déclaration garde les actes reliés à ses données (perte du 29/12/2026)', () => {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'dec-'))), x = enregistrerActe(a, { type: 'naissance', date: '4 mai 1950', lieu: 'Valfictif', texte: 'Né le trois mai mil neuf cent cinquante', lecture: 'complete', mentions: [{ role: 'enfant', nom: 'Roux', prenoms: 'Zoé' }] }), dit = { confiance: 'declare', sources: ['Déclaration'] };
  const pere = V.declarer(a, { origine: 'f:2', nom: 'Roux', prenoms: 'Jean', sexe: 'M' }), dire = (date) => V.declarer(a, { origine: 'f:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F', vider: true, faits: [{ type: 'NAISSANCE', date, lieu: 'Valfictif', ...dit }], parents: [{ id: pere, role: 'pere', ...dit }] });
  const zoe = dire('3 mai 1950'), sur = { confiance: 'prouve', sources: [x.id] }, lire = () => { const d = V.dossier(a, zoe); return [...d.faits, ...d.filiations].map((f) => f.sources.map((s) => s.acte ?? s.libelle).sort()); };
  V.completer(a, { id: zoe, faits: [{ type: 'NAISSANCE', date: '3 mai 1950', lieu: 'Valfictif', ...sur }], parents: [{ id: pere, role: 'pere', ...sur }] });
  const avant = lire(); assert.deepEqual(avant, [[x.id, 'Déclaration'], [x.id, 'Déclaration']]); dire('3 mai 1950'); assert.deepEqual(lire(), avant, 'même déclaration : rien ne bouge');
  dire('vers 1951'); assert.deepEqual(V.dossier(a, zoe).faits.map((f) => [f.date, f.sources.map((s) => s.acte ?? s.libelle)]), [['3 mai 1950', [x.id]], ['vers 1951', ['Déclaration']]], 'ce que dit l’acte reste, la déclaration change');
  dire('vers 1952'); assert.deepEqual(V.dossier(a, zoe).faits.map((f) => f.date), ['3 mai 1950', 'vers 1952'], 'une déclaration seule se remplace');
});
