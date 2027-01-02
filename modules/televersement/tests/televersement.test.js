import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ouvrirArbre } from '../../../commun/base.js';
import { compter, enregistrerActe as poserBrut, enregistrerRegistre, enregistrerVue, lireActe, vuesAvecImage } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { donneesLues } from '../../lecture/contrat.js';
import * as V from '../../validation/contrat.js';
import { avancement } from '../../avancement/contrat.js';
import { lister as audit } from '../../audit/contrat.js';
import { reponsesDe } from '../interne/lecture.js';
import { commandes, deposer, imageDe, lister, noterVu, recevoir, retirer, surveiller } from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

let teinte = 0;
/** Une image unique : deux images identiques seraient le même document. */
const image = (l = 400, h = 300, format = 'jpeg', plus = (s) => s) => plus(sharp({ create: { width: l, height: h, channels: 3, background: { r: (teinte = (teinte + 37) % 256), g: 80, b: teinte ^ 90 } } }))[format]().toBuffer();
function monter() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'tel-'))), moi = V.declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Zoé', sexe: 'F' });
  const jean = V.proposer(a, { nom: 'Roux', prenoms: 'Jean', sexe: 'M', enfants: [{ id: moi, confiance: 'probable', sources: ['souvenir'] }], faits: [{ type: 'NAISSANCE', date: '1850', lieu: 'Valfictif', confiance: 'possible', sources: ['arbre en ligne'] }] }).id;
  const anne = V.proposer(a, { nom: 'Vidal', prenoms: 'Anne', sexe: 'F', enfants: [{ id: moi, confiance: 'probable', sources: ['souvenir'] }], unions: [{ conjoint: jean, confiance: 'probable', sources: ['souvenir'] }] }).id;
  const mettre = async (o = {}, tampons = null) => { const l = []; for (const t of tampons ?? [await image()]) l.push(await recevoir(a, t, `mariage ${l.length + 1}.jpg`)); return deposer(a, { individu: jean, element: 'mariage', avec: anne, fichiers: l.map(({ cle, nom }) => ({ cle, nom })), ...o }); };
  return { a, moi, jean, anne, mettre, carre: (e = 'mariage', id = jean) => avancement(a).personnes[id].classiques.find((c) => c.element === e) };
}
const faux = (reponse, vus = []) => Object.assign((a, passage, demande) => { const d = JSON.parse(demande); vus.push({ passage, ...d }); return { fin: Promise.resolve().then(() => reponse(d, passage)).then((resultat) => ({ resultat, tokens: 10 })), arreter: () => {} }; }, { vus });
const lire = async (a, executer) => { const s = surveiller(a, { executer }); s.reveiller(); await s.attendre(); return s; };
/** Réponses complètes, d'après ce texte court. */
const REPONSES = { donnees: [...[1, 2].map((de) => ({ de, nature: 'MARIAGE', date: '3 mai 1875', lieu: 'Valfictif', passage: 'soixante-quinze' })), { de: 1, nature: 'MERE', statut: 'absente', motif: 'Seul le père est nommé' }, ...['PERE', 'MERE'].map((nature) => ({ de: 2, nature, statut: 'absente', motif: 'Rien sur ses parents' }))],
  absentes: [{ de: 1, natures: ['LIEU_NAISSANCE', 'METIER', 'LIEU', 'CONTRAT', 'MARGE'] }, { de: 2, natures: ['AGE', 'LIEU_NAISSANCE', 'METIER', 'LIEU'] }] };
/** Ce que Claude rendrait pour le mariage de Jean et d'Anne, père de Jean cité. */
const mariage = ({ jean, anne }, plus = {}) => ({ avis: 'C’est l’acte attendu.', autres_actes: 0, ...structuredClone(REPONSES),
  acte: { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 'L’an mil huit cent soixante-quinze\nRoux Jean, fils de Paul\net Vidal Anne', lecture: 'complete', zones: [{ page: 1, zone: [5, 10, 90, 60] }], ...plus.acte },
  personnes: [{ n: 1, role: 'époux', nom: 'Roux', prenoms: 'Jean', sexe: 'M', age: '25 ans', qui: jean.slice(0, 8), confiance: 'prouve' }, { n: 2, role: 'epouse', nom: 'Vidal', prenoms: 'Anne', sexe: 'F', qui: anne.slice(0, 8), confiance: 'probable', raison: 'Âge absent.' }, { n: 3, role: 'Père de l’époux', nom: 'Roux', prenoms: 'Paul', sexe: 'M', qui: 'nouvelle', confiance: 'prouve' }, { n: 4, role: 'temoin', nom: 'Petit', prenoms: 'Luc', qui: 'nouvelle', confiance: 'prouve' }],
  faits: [{ de: 1, type: 'NAISSANCE', date: '1850', lieu: 'Valfictif' }, { de: 1, type: 'METIER', valeur: 'tisserand', date: '1875' }, { de: 4, type: 'METIER', valeur: 'maçon' }],
  liens: [{ enfant: 1, parent: 3, role: 'pere' }], couples: [{ a: 1, b: 2, type: 'MARIAGE', date: '3 mai 1875', lieu: 'Valfictif' }],
  reperes: [{ page: 1, zone: [5, 10, 90, 30], lignes: [{ debut: 'L’an mil' }, { debut: 'Roux Jean' }, { debut: 'et Vidal', droite: 40 }] }], signatures: [{ page: 1, zone: [10, 60, 20, 10], lu: 'Roux', role: 'époux', personne: 1, confiance: 'prouve', raison: 'Nom lu.' }], ...plus, ...(plus.acte && { acte: { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 'L’an mil huit cent soixante-quinze\nRoux Jean, fils de Paul\net Vidal Anne', lecture: 'complete', zones: [{ page: 1, zone: [5, 10, 90, 60] }], ...plus.acte } }) });

test('un document déposé devient un acte à valider : personnes, faits, recherche ; rien n\'est validé, rien n\'est effacé', async () => {
  const m = monter(), { a, jean, anne, moi } = m; assert.equal(m.carre().etat, 'a_chercher');
  const { id } = await m.mettre({ provenance: 'mairie de Valfictif' }), ex = faux(() => mariage(m)); assert.equal(lister(a, jean)[0].etat, 'attente'); assert.ok(existsSync(imageDe(a, id, 1)));
  const s = await lire(a, ex); assert.equal(s.etat(id), 'lu');
  const [d] = lister(a, jean), x = lireActe(a, d.acte); assert.equal(d.sien, true); assert.ok(!('message' in d), 'la fiche ne dit rien de l’avis'); assert.deepEqual(V.informations(a, d.acte).commentaires.map((f) => f.messages.map((y) => [y.auteur, y.texte])), [[['Claude', 'C’est l’acte attendu.\nAjouté comme candidat : Paul ROUX.']]]);
  assert.deepEqual(x.mentions.map((y) => y.role), ['epoux', 'epouse', 'pere_epoux', 'temoin']); assert.deepEqual(x.vues.map((v) => v.zone), [[5, 10, 90, 60]]); assert.ok(existsSync(join(a.dossier, x.vues[0].image))); assert.match(x.sans_localisation, /mairie de Valfictif/); assert.equal(x.vues[0].signatures.length, 1);
  assert.equal(m.carre().etat, 'douteux', 'Anne n’est que probable'); assert.deepEqual(m.carre().actes, [x.id]);
  const f = V.dossier(a, jean); assert.deepEqual(f.faits.map((y) => [y.type, y.statut, y.sources.map((z) => z.acte ?? z.libelle)]), [['NAISSANCE', 'propose', ['arbre en ligne', x.id]], ['METIER', 'propose', [x.id]]]);
  assert.equal(f.filiations.length, 2, 'lien vers sa fille gardé, père ajouté'); assert.equal(f.unions.length, 1); assert.deepEqual(f.unions[0].faits.map((y) => [y.type, y.date]), [['MARIAGE', '3 mai 1875']]);
  const paul = f.filiations.find((y) => y.enfant === jean).parent; assert.equal(V.dossier(a, paul).individu.statut, 'en_cours'); assert.equal(V.dossier(a, anne).mentions[0].note, 'Âge absent.');
  assert.equal(V.lireIndividus(a, ['valide', 'en_cours']).individus.length, 4, 'le témoin n’est qu’une mention'); assert.equal(V.informations(a, x.id).valides, 0); assert.deepEqual(V.lireIndividus(a).individus.map((i) => i.id), [moi]);
  const [r] = V.recherchesDe(a, jean); assert.equal(r.issue, 'trouve'); assert.equal(r.par, 'Utilisateur'); assert.match(r.ou, /mairie de Valfictif/); assert.ok(readdirSync(join(a.dossier, 'fiches/individus')).some((y) => /paul/i.test(y)));
  assert.equal(vuesAvecImage(a)[0].releve, 'complet'); assert.equal(existsSync(join(a.dossier, 'televersements', String(id))), false, 'la page est dans la mémoire');
  noterVu(a, id); assert.deepEqual(lister(a, jean), []); assert.equal(ex.vus.length, 1); assert.match(ex.vus[0].attendu, /mariage de Jean ROUX avec Anne VIDAL/); assert.equal(ex.vus[0].personnes_de_l_arbre.length, 3);
});
test('une réponse oubliée : Claude est renvoyé avec la seule liste des manques, deux fois au plus ; le document entre toujours', async () => {
  const incomplet = (m) => { const r = mariage(m); r.donnees = r.donnees.filter((d) => d.nature !== 'MARIAGE' || d.de !== 2); return r; };
  const m = monter(), { a, jean } = m; await m.mettre(); const ex = faux((d, passage) => passage === 'acte' ? incomplet(m) : { donnees: [{ acte: 1, de: 2, nature: 'MARIAGE', date: '3 mai 1875', passage: 'soixante-quinze' }], absentes: [] }); await lire(a, ex);
  assert.deepEqual(ex.vus.map((v) => v.passage), ['acte', 'manques']); assert.deepEqual(ex.vus[1].actes[0].manques, ['Anne Vidal : mariage']); const x = lireActe(a, lister(a, jean)[0].acte); assert.equal(donneesLues(a, x).filter((d) => d.nature === 'MARIAGE').length, 2); assert.doesNotMatch(commandes.bilan.faire(a), /sans réponse/);
  const n = monter(); await n.mettre(); const muet = faux((d, passage) => passage === 'acte' ? incomplet(n) : { donnees: [], absentes: [] }); await lire(n.a, muet);
  assert.deepEqual(muet.vus.map((v) => v.passage), ['acte', 'manques', 'manques']); assert.equal(compter(n.a).actes, 1); assert.match(commandes.bilan.faire(n.a), /sans réponse après deux renvois : Anne Vidal : mariage/);
});
test('une naissance calculée d’après l’âge va sur la fiche, jamais parmi ce que l’acte écrit ; son lieu, si', () => {
  const r = { acte: { texte: 'Jean Roux, âgé de trente ans, né à Valfictif' }, personnes: [{ n: 1, role: 'epoux' }], faits: [{ de: 1, type: 'NAISSANCE', date: 'vers 1845', lieu: 'Valfictif', passage: 'âgé de trente ans, né à Valfictif' }] };
  assert.deepEqual(reponsesDe(r).donnees, [{ de: 0, nature: 'LIEU_NAISSANCE', valeur: 'Valfictif', passage: 'âgé de trente ans, né à Valfictif' }]);
  r.faits[0] = { de: 1, type: 'NAISSANCE', date: '3 mai 1845', lieu: 'Valfictif', passage: 'né hier' }; assert.deepEqual(reponsesDe(r).donnees.map((d) => [d.nature, d.date]), [['NAISSANCE', '3 mai 1845']]);
});
test('un acte validé ensuite par l’utilisateur fait entrer les personnes, comme d\'habitude', async () => {
  const m = monter(), { a, jean } = m; await m.mettre(); const r = mariage(m); r.personnes[1].confiance = 'prouve'; await lire(a, faux(() => r)); assert.equal(m.carre().etat, 'a_valider');
  const n = m.carre().actes[0]; V.verifier(a, n, V.informations(a, n).groupes.flatMap((g) => g.donnees).map(({ cle, valeur }) => ({ cle, valeur, decision: 'valide' })));
  assert.equal(m.carre().etat, 'valide'); assert.equal(V.dossier(a, jean).individu.statut, 'valide');
});
test('page de registre : la cote est reconnue, les autres actes sont transcrits ensuite, sans rattacher personne', async () => {
  const m = monter(), { a } = m, { id } = await m.mettre(), autre = { type: 'mariage', date: '4 mai 1875', lieu: 'Valfictif', texte: 'Autre', lecture: 'complete', zones: [{ page: 1, zone: [5, 70, 90, 30] }], personnes: [{ role: 'epoux', nom: 'Tavel', prenoms: 'Guy' }, { role: 'epouse', nom: 'Noir', prenoms: 'Eve' }], donnees: [1, 2].map((de) => ({ de, nature: 'MARIAGE', date: '4 mai 1875', passage: 'Autre' })), absentes: [1, 2].map((de) => ({ de, natures: ['AGE', 'LIEU_NAISSANCE', 'PERE', 'MERE'] })) };
  const provenance = { site: 'AD31', depot: 'Archives de la Haute-Garonne', cote: '1E3', commune: 'Valfictif', registre: 'mariages', debut: 1873, fin: 1882, vues: [{ page: 1, numero: 112 }] };
  const ex = faux((d, passage) => passage === 'acte' ? mariage(m, { autres_actes: 1, provenance }) : { actes: [autre], complet: true, suite: ['Un Roux témoin.'] }); await lire(a, ex);
  assert.deepEqual(ex.vus.map((v) => v.passage), ['acte', 'reste']); assert.equal(ex.vus[1].deja_transcrits[0].ou[0].page, 1); const [v] = vuesAvecImage(a); assert.equal(v.numero, 112); assert.equal(v.cote, '1E3'); assert.equal(v.releve, 'complet'); assert.equal(v.actes.length, 2);
  assert.equal(lireActe(a, v.actes[0]).sans_localisation, null); assert.match(commandes.bilan.faire(a), new RegExp(`À FAIRE n° ${id}.*Un Roux témoin`)); commandes.fait.faire(a, {}, [String(id)]); assert.doesNotMatch(commandes.bilan.faire(a), /À FAIRE/);
});
test('image déjà connue : Claude n\'est pas appelé ; acte déjà en base : l\'image le rejoint', async () => {
  const m = monter(), { a, jean } = m, t = await image(); await m.mettre({}, [t]); await lire(a, faux(() => mariage(m))); const n = m.carre().actes[0];
  assert.deepEqual(await m.mettre({}, [t]), { connus: [n] }); assert.equal(lister(a, jean).length, 1);
  await m.mettre(); await lire(a, faux(() => mariage(m, { acte_connu: n, personnes: lireActe(a, n).mentions.map((y, i) => ({ n: i + 1, mention: y.id, role: y.role })), faits: [], liens: [], couples: [] }))); assert.equal(compter(a).actes, 1); assert.equal(lireActe(a, n).vues.length, 2);
});
test('acte sans image : elle s\'ajoute, la transcription ne bouge pas, l\'écart devient un doute', async () => {
  const m = monter(), { a, jean } = m, x = enregistrerActe(a, { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 'Transcrit par l’utilisateur', lecture: 'complete', mentions: [{ role: 'epoux', nom: 'Roux', prenoms: 'Jean' }] }); V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] });
  await m.mettre({ acte: x.id }); const ex = faux(() => mariage(m, { acte: { doutes: 'Date lue 5 mai, écrite 3 mai.' } })); await lire(a, ex); assert.equal(ex.vus[0].acte_existant.texte, 'Transcrit par l’utilisateur');
  const seconde = audit([a], { acte: x.id }).lignes.find((z) => /seconde transcription gardée/.test(z.action)); assert.deepEqual([seconde.auteur, seconde.contexte], ['Claude', 'lecture d’un dépôt']); assert.ok(audit([a], { texte: 'soixante quinze' }).lignes.some((z) => z.id === seconde.id), 'la seconde version est gardée dans l’audit');
  const y = lireActe(a, x.id); assert.equal(y.texte, 'Transcrit par l’utilisateur'); assert.match(y.doutes, /5 mai/); assert.ok(y.vues[0].image); assert.equal(y.mentions.length, 1); assert.equal(V.dossier(a, jean).filiations.length, 1, 'rien d’autre n’est rattaché');
  await assert.rejects(m.mettre({ acte: x.id }), /a déjà son image/);
});
test('une page de registre déjà connue par sa cote reçoit l\'image, sans vue en double', async () => {
  const m = monter(), { a } = m, registre = enregistrerRegistre(a, { site: 'AD31', cote: '1E3', commune: 'Valfictif', type: 'mariages' }), v = await enregistrerVue(a, { registre, numero: 112, note: 'survolée' });
  await m.mettre(); await lire(a, faux(() => mariage(m, { provenance: { site: 'AD31', cote: '1E3', commune: 'Valfictif', vues: [{ page: 1, numero: 112 }] } })));
  assert.deepEqual(vuesAvecImage(a).map((y) => y.id), [v.id]);
});
test('acte dont la vue est notée sans image : elle la reçoit et garde sa cote', async () => {
  const m = monter(), { a, jean } = m, registre = enregistrerRegistre(a, { site: 'AD31', cote: '1E3', commune: 'Valfictif', type: 'mariages' }), v = await enregistrerVue(a, { registre, numero: 112 });
  const x = enregistrerActe(a, { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 'Transcrit par l’utilisateur', lecture: 'complete', vues: [v.id], zones: { [v.id]: [0, 0, 50, 50] }, mentions: [{ role: 'epoux', nom: 'Roux', prenoms: 'Jean' }] }); V.completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }] });
  await m.mettre({ acte: x.id }); await lire(a, faux(() => mariage(m))); const { vues } = lireActe(a, x.id); assert.deepEqual(vues.map((y) => [y.id, y.cote, y.numero, !!y.image]), [[v.id, '1E3', 112, true]]);
});
test('réponse inutilisable : rien n\'est écrit, le fichier reste, « Réessayer » suffit', async () => {
  const cas = [[(r) => { r.acte.zones = []; }, /où est l’acte/], [(r) => { r.acte.date = 'le jour de la foire'; }, /./], [(r) => { r.liens[0].parent = 9; }, /ne décrit pas/], [(r) => { r.acte.zones[0].page = 2; }, /n’existe pas/], [(r) => { r.acte.texte = ' '; }, /rien transcrit/], [(r) => { r.acte.zones[0].zone = [50, 50, 80, 80]; }, /Zone/]];
  for (const [abimer, motif] of cas) {
    const m = monter(), { a, jean } = m, { id } = await m.mettre(), r = mariage(m); abimer(r); const n = () => JSON.stringify([compter(a).actes, V.lireIndividus(a, ['valide', 'a_valider', 'en_cours'])]), avant = n();
    const s = await lire(a, faux(() => r)); assert.equal(s.etat(id), 'echec'); assert.match(lister(a, jean)[0].erreur, motif); assert.equal(n(), avant); assert.ok(existsSync(imageDe(a, id, 1)));
    const t = surveiller(a, { executer: faux(() => mariage(m)) }); t.reveiller(); await t.attendre(); assert.equal(t.etat(id), 'echec', 'jamais relancé seul'); t.relancer(id); await t.attendre(); assert.equal(t.etat(id), 'lu'); assert.equal(vuesAvecImage(a).length, 1, 'pas de vue en double');
  }
});
test('une donnée annexe impossible à poser ne défait pas l\'acte ; un second père n\'est jamais écrit', async () => {
  const m = monter(), { a, jean } = m, vrai = V.completer(a, { nom: 'Roux', prenoms: 'Marc', sexe: 'M', enfants: [{ id: jean, confiance: 'probable', sources: ['souvenir'] }] }), r = mariage(m, { reperes: [{ page: 1, zone: [5, 10, 90, 30], lignes: [{ debut: 'absent du texte' }] }] }); r.personnes[3].qui = 'zzzz0000';
  await m.mettre(); await lire(a, faux(() => r)); assert.equal(lister(a, jean)[0].etat, 'lu'); const dit = commandes.bilan.faire(a); assert.match(dit, /repères à poser/); assert.match(dit, /Luc Petit à rattacher/); assert.match(dit, /donne Paul Roux pour père de Jean ROUX, mais sa fiche dit Marc ROUX/); assert.equal(V.chercherIndividus(a, 'Paul').length, 0);
  assert.deepEqual(V.dossier(a, jean).filiations.filter((f) => f.enfant === jean).map((f) => f.parent), [vrai]);
});
test('site fermé pendant la lecture : rien d\'écrit, repris à l\'ouverture ; retirer efface le dépôt', async () => {
  const m = monter(), { a, jean } = m, { id } = await m.mettre(); let finir, arrete = false; const s = surveiller(a, { executer: () => ({ fin: new Promise((ok) => { finir = ok; }), arreter: () => { arrete = true; finir({ resultat: mariage(m), tokens: 0 }); } }) });
  s.reveiller(); while (!finir) await new Promise((ok) => setTimeout(ok, 5)); assert.equal(s.etat(id), 'en_cours'); s.fermer(); await s.attendre(); assert.ok(arrete); assert.equal(compter(a).actes, 0); assert.equal(lister(a, jean)[0].erreur, null);
  retirer(a, id); assert.deepEqual(lister(a, jean), []); assert.equal(existsSync(join(a.dossier, 'televersements', String(id))), false); assert.throws(() => imageDe(a, id, 1), /inconnu/);
  const { id: autre } = await m.mettre(); await lire(a, faux(() => mariage(m))); assert.throws(() => retirer(a, autre), /déjà enregistré/);
});
test('fichiers : photo redressée, TIFF et PDF convertis avec leur original, le reste refusé avec une raison', async () => {
  const m = monter(), { a } = m, pages = async (t) => { const { id } = await m.mettre({}, [t]); return { id, l: lister(a, m.jean).at(-1).pages.map((p) => [p.largeur, p.hauteur]), f: readdirSync(join(a.dossier, 'televersements', String(id))).sort() }; };
  const debout = await pages(await image(400, 300, 'jpeg', (s) => s.withMetadata({ orientation: 6 }))); assert.deepEqual(debout.l, [[300, 400]]); assert.deepEqual(debout.f, ['1-1.jpg', '1-original.jpeg']);
  assert.deepEqual((await pages(await image(500, 200, 'png'))).f, ['1-1.png']); const tiff = await pages(await image(320, 240, 'tiff')); assert.deepEqual(tiff.f, ['1-1.jpg', '1-original.tiff']);
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(40)]), bon = await image(900, 900, 'jpeg', (s) => s.blur(3));
  for (const [t, motif] of [[svg, /pas une image/], [Buffer.from('<html>'), /pas une image/], [heic, /HEIC/], [bon.subarray(0, bon.length / 2), /incomplète|pas une image/], [Buffer.alloc(0), /vide/], [Buffer.alloc(61e6), /60 Mo/], [Buffer.from('%PDF-1.4 cassé'), /PDF/]]) await assert.rejects(recevoir(a, t, 'x.jpg'), motif);
  const t = await image(); await assert.rejects(m.mettre({}, [t, t]), /Deux fois/); await assert.rejects(async () => deposer(a, { individu: m.jean, fichiers: [{ cle: '../../base', nom: 'x' }] }), /plus là/);
});
test('PDF de deux pages : un seul acte de deux pages', async (t) => {
  try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); } catch { return t.skip('poppler-utils absent'); }
  // Le plus petit PDF de deux pages vides, écrit à la main.
  const objets = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 300]>>']; let s = '%PDF-1.4\n'; const xref = objets.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj${o}endobj\n`; return p; }), debut = s.length;
  s += `xref\n0 5\n0000000000 65535 f \n${xref.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 5/Root 1 0 R>>\nstartxref\n${debut}\n%%EOF`;
  const m = monter(), { a } = m, { id } = await m.mettre({}, [Buffer.from(s)]), [d] = lister(a, m.jean); assert.deepEqual(d.pages.map((p) => p.largeur > p.hauteur), [false, true]);
  await lire(a, faux(() => mariage(m, { acte: { zones: [{ page: 1, zone: [0, 0, 100, 100] }, { page: 2, zone: [0, 0, 100, 50] }] } }))); assert.equal(lireActe(a, m.carre().actes[0]).vues.length, 2); assert.deepEqual(readdirSync(join(a.dossier, 'televersements', String(id))), ['1-original.pdf']);
});
/** Deux arbres côte à côte, un par époux : le couple est dans les deux, chaque ascendance dans le sien. */
function deuxArbres() {
  const parent = mkdtempSync(join(tmpdir(), 'deux-')), P = (x, prenoms, nom, sexe, plus = {}) => V.completer(x, { nom, prenoms, sexe, ...plus }), lien = (id) => [{ id, confiance: 'probable', sources: ['souvenir'] }];
  // Comme la séparation d'origine : une base copiée, donc les mêmes identifiants pour le couple.
  const un = ouvrirArbre('lui', parent), lui = P(un, 'Jean', 'Roux', 'M'), elle = P(un, 'Anne', 'Vidal', 'F', { unions: [{ conjoint: lui, confiance: 'probable', sources: ['souvenir'] }] }); un.db.close();
  mkdirSync(join(parent, 'elle')); copyFileSync(join(parent, 'lui', 'base.sqlite'), join(parent, 'elle', 'base.sqlite')); const a = ouvrirArbre('lui', parent), b = ouvrirArbre('elle', parent);
  P(b, 'Louis', 'Vidal', 'M', { enfants: lien(elle) }); P(a, 'Paul', 'Roux', 'M', { enfants: lien(lui) });
  return { parent, a, b, lui, elle, noms: (x) => V.lireIndividus(x, ['valide', 'a_valider', 'en_cours']).individus.map((i) => i.prenoms).sort(), carre: (x, id) => avancement(x).personnes[id].classiques.find((c) => c.element === 'mariage') };
}
const noces = ({ lui, elle }, plus = {}) => { const r = mariage({ jean: lui, anne: elle }); r.personnes[2] = { n: 3, role: 'pere_epouse', nom: 'Vidal', prenoms: 'Louis', sexe: 'M', qui: 'nouvelle', confiance: 'prouve' }; r.liens = [{ enfant: 2, parent: 3, role: 'pere' }]; return { ...r, ...plus }; };
const poserChez = async (x, individu, avec, plus = {}) => { const { cle, nom } = await recevoir(x, await image(), 'mariage.jpg'); return deposer(x, { individu, ...(avec && { element: 'mariage', avec }), fichiers: [{ cle, nom }], ...plus }); };

test('mariage : le dépôt se voit chez les deux époux, l\'acte passe dans l\'autre arbre, aucune personne n\'y passe', async () => {
  const m = deuxArbres(), { a, b, lui, elle } = m; await poserChez(a, lui, elle);
  assert.deepEqual([lister(a, lui), lister(a, elle)].map(([d]) => [d.element, d.avec, d.etat]), [['mariage', elle, 'attente'], ['mariage', lui, 'attente']]);
  await lire(a, faux(() => noces(m)));
  assert.deepEqual(m.noms(a), ['Anne', 'Jean', 'Paul'], 'le père d’Anne reste dans l’arbre d’Anne'); assert.deepEqual(m.noms(b), ['Anne', 'Jean', 'Louis']); assert.match(commandes.bilan.faire(a), /relèvent de l’arbre « elle »/);
  for (const x of [a, b]) for (const id of [lui, elle]) { const c = m.carre(x, id); assert.equal(c.actes.length, 1); assert.ok(lireActe(x, c.actes[0]).vues[0].image); assert.ok(existsSync(join(x.dossier, lireActe(x, c.actes[0]).vues[0].image))); }
  assert.equal(V.informations(b, m.carre(b, elle).actes[0]).valides, 0, 'à valider là-bas aussi'); assert.equal(await commandes.partager.faire(a, {}, [`A${m.carre(a, lui).actes[0]}`]), 'Rien à porter ailleurs.'); assert.equal(compter(b).actes, 1);
});
test('mariage déjà connu dans l\'autre arbre : il n\'y reçoit que son image', async () => {
  const m = deuxArbres(), { a, b, lui, elle } = m, ids = [a, b].map((x) => { const r = enregistrerActe(x, { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 'Transcrit par l’utilisateur', lecture: 'complete', sans_localisation: 'papiers', mentions: [{ role: 'epoux', nom: 'Roux', prenoms: 'Jean' }, { role: 'epouse', nom: 'Vidal', prenoms: 'Anne' }] });
    V.completer(x, { id: elle, mentions: [{ id: r.mentions[1], confiance: 'prouve' }], unions: [{ conjoint: lui, confiance: 'prouve', sources: [r.id], faits: [{ type: 'MARIAGE', date: '3 mai 1875', lieu: 'Valfictif', confiance: 'prouve', sources: [r.id] }] }] }); return r.id; });
  assert.deepEqual(m.carre(a, lui).actes, [ids[0]], 'un seul époux rattaché : l’acte est aussi celui de l’autre');
  await poserChez(a, lui, null, { acte: ids[0] }); assert.equal(lister(a, elle).length, 1); await lire(a, faux(() => noces(m)));
  const y = lireActe(b, ids[1]); assert.equal(y.texte, 'Transcrit par l’utilisateur'); assert.ok(y.vues[0].image); assert.deepEqual(y.vues[0].zone, [5, 10, 90, 60]); assert.equal(compter(b).actes, 1); assert.deepEqual(m.noms(b), ['Anne', 'Jean', 'Louis']);
});
test('un acte qui n\'est pas un mariage, ou un couple d\'homonymes, ne passe pas', async () => {
  const m = deuxArbres(), { a, b, lui, elle } = m; await poserChez(a, lui, elle); await lire(a, faux(() => noces(m, { acte: { ...noces(m).acte, type: 'naissance' }, couples: [] }))); assert.equal(compter(b).actes, 0);
  const c = ouvrirArbre('homonymes', m.parent), jean = V.completer(c, { nom: 'Roux', prenoms: 'Jean', sexe: 'M' }); V.completer(c, { nom: 'Vidal', prenoms: 'Anne', sexe: 'F', unions: [{ conjoint: jean, confiance: 'probable', sources: ['souvenir'] }] });
  await poserChez(a, lui, elle); await lire(a, faux(() => noces(m))); assert.deepEqual([compter(b).actes, compter(c).actes], [1, 0], 'le même nom ne suffit pas');
});
test('l\'ascendance de la racine d\'un autre arbre ne s\'écrit jamais ici, par aucune commande de Claude', () => {
  const { a, b, lui, elle } = deuxArbres(), pere = [{ confiance: 'probable', sources: ['souvenir'] }];
  for (const [x, id] of [[a, elle], [b, lui]]) for (const f of [V.completer, V.proposer]) assert.throws(() => f(x, { nom: 'Intrus', prenoms: 'Guy', sexe: 'M', enfants: [{ id, ...pere[0] }] }), /ses parents s’écrivent là-bas/);
  assert.equal(V.chercherIndividus(a, 'Intrus').length, 0); assert.ok(V.completer(a, { nom: 'Bon', prenoms: 'Eve', sexe: 'F', enfants: [{ id: lui, ...pere[0] }] }));
});

test('acte connu dont Claude oublie les numéros : chacun est reconnu, personne n’est cité deux fois ; un doute est dit', async () => {
  const connu = (a, mentions) => enregistrerActe(a, { type: 'mariage', date: '3 mai 1875', lieu: 'Valfictif', texte: 'Transcrit', lecture: 'complete', mentions }).id, epoux = { role: 'epoux', nom: 'Rouxe', prenoms: 'Jean Marie' };
  const m = monter(), { a, jean } = m, n = connu(a, [epoux, { role: 'epouse', nom: 'Vidal', prenoms: 'Anne' }]); await m.mettre(); await lire(a, faux(() => mariage(m, { acte_connu: n })));
  assert.deepEqual(lireActe(a, n).mentions.map((y) => [y.role, y.prenoms]), [['epoux', 'Jean Marie'], ['epouse', 'Anne'], ['pere_epoux', 'Paul'], ['temoin', 'Luc']]); assert.equal(V.dossier(a, jean).mentions[0].mention.id, lireActe(a, n).mentions[0].id);
  const k = monter(), p = connu(k.a, [{ ...epoux, role: 'marié' }, { ...epoux, role: 'garçon' }]); await k.mettre(); await lire(k.a, faux(() => mariage(k, { acte_connu: p })));
  assert.deepEqual(lireActe(k.a, p).mentions.map((y) => y.role), ['marié', 'garçon', 'epouse', 'pere_epoux', 'temoin']); assert.match(commandes.bilan.faire(k.a), /Jean Roux ressemble à une personne déjà citée \(M1, M2\)/); assert.deepEqual(V.dossier(k.a, k.jean).mentions, []);
});
test('une personne « nouvelle » qui ressemble à une fiche n’en reçoit pas une seconde : le doute est dit, l’acte entre', async () => {
  const m = monter(), { a, jean } = m; V.completer(a, { nom: 'Rouxe', prenoms: 'Paul', sexe: 'M' }); const avant = V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.length;
  await m.mettre(); await lire(a, faux(() => mariage(m))); assert.equal(V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']).individus.length, avant); assert.equal(lireActe(a, lister(a, jean)[0].acte).mentions.length, 4); assert.match(commandes.bilan.faire(a), /Paul Roux ressemble à .*Paul Rouxe/);
});
