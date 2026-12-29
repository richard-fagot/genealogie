import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { eprouver, toutesEprouvees } from '../../../commun/tests/eprouver.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import { jouer } from '../../../commun/regles.js';
import { agir, lister as journal, oublis } from '../../audit/contrat.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { corrigerTexte, verifier } from '../../report/contrat.js';
import { arbitrer, commenter, completer, declarer, informations, transmettre } from '../../validation/contrat.js';
import { GESTES, autour, commandes, compterDoutes, lister, surveiller } from '../contrat.js';
import { REGLES } from '../interne/dossier.js';
import { ranger } from '../interne/reponse.js';
import { evaluer } from '../interne/evaluer.js';

const enregistrerActe = sansPorte(poserBrut), moi = (f) => agir({ auteur: 'Utilisateur', contexte: 'site' }, f);
const TEXTE = 'Le trois mai mil huit cent quarante-deux est né Jean Roux, fils de Luc Roux, tisserand.', SECRET = 'Ma tante Berthe me l’a toujours raconté';
function monter() {
  const a = ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'avis-t-'))), acte = (o) => enregistrerActe(a, { sans_localisation: 'essai', lecture: 'complete', ...o });
  const x = acte({ type: 'naissance', date: '4 mai 1842', texte: TEXTE, doutes: 'Doute déjà écrit par Claude', mentions: [{ nom: 'Roux', prenoms: 'Jean', role: 'enfant', note: 'Note déjà écrite par Claude' }, { nom: 'Roux', prenoms: 'Luc', role: 'pere', metier: 'tisserand' }] });
  const y = acte({ type: 'mariage', date: '1868', texte: 'Jean Roux, né le cinq mai mil huit cent quarante-deux, épouse Zoé Tavel.', mentions: [{ nom: 'Roux', prenoms: 'Jean', role: 'epoux' }] });
  const jean = declarer(a, { origine: 'famille:1', nom: 'Roux', prenoms: 'Jean', sexe: 'M' }), cousin = declarer(a, { origine: 'famille:2', nom: 'Roux', prenoms: 'Jean', sexe: 'M', faits: [{ type: 'NAISSANCE', date: '1799', confiance: 'declare', sources: ['Déclaration'] }] });
  completer(a, { id: jean, mentions: [{ id: x.mentions[0], confiance: 'prouve' }, { id: y.mentions[0], confiance: 'prouve' }], faits: [{ type: 'NAISSANCE', date: '3 mai 1842', confiance: 'prouve', sources: [x.id] }, { type: 'NAISSANCE', date: '5 mai 1842', confiance: 'prouve', sources: [y.id] }] });
  const donnee = (cle) => informations(a, x.id).groupes.flatMap((g) => g.donnees).find((d) => d.cle === cle);
  const juger = (l) => moi(() => { const decisions = l.map(([cle, decision]) => ({ cle, valeur: donnee(cle).valeur, decision })); return autour(a, { acte: x.id, decisions }, () => verifier(a, x.id, decisions)); });
  return { a, n: x.id, autre: y.id, jean, cousin, m: x.mentions, donnee, juger, naissance: `fait/${jean}/NAISSANCE`, qui: `mention/${x.mentions[0]}/personne`, tout: (sauf = []) => juger([...new Set(informations(a, x.id).groupes.flatMap((g) => g.donnees).filter((d) => !d.etat && !d.suspendu && !sauf.includes(d.cle)).map((d) => d.cle))].map((c) => [c, 'valide'])) };
}
const ACTE = (n) => ({ type: 'acte', dit: 'L’acte le dit.', acte: n, passage: 'trois mai mil huit cent quarante-deux' }), DIT = { type: 'deduction', dit: 'Vraisemblable.' };
const AVEUGLE = { demande: [], reponse: 'Né le 3 mai 1842', certitude: 'sûr', arguments: [DIT] }, FINAL = { verdict: 'doute', change: false, convaincu: '', arguments: [DIT], departage: 'L’acte de baptême', recherche: true, consequences: '' }, TEXTE_AVIS = { verdict: 'confirme', texte: 'Rien à redire.', arguments: [], departage: '', recherche: false };
/** Un faux Claude, qui garde ce qu'il a reçu. reponses : par titre de passage, une valeur ou une fonction du dossier reçu. */
function faux(reponses = {}) {
  const vus = [], par = { 'Avis, à l’aveugle': AVEUGLE, 'Avis, face à la décision': FINAL, 'Avis d’ensemble': { ...TEXTE_AVIS, initiatives: [] }, 'Réponse': TEXTE_AVIS, ...reponses };
  return Object.assign((a, o) => { const d = JSON.parse(o.demande); vus.push({ titre: o.titre, d, o, ouvert: o.ferme && existsSync(o.ferme) }); return { fin: Promise.resolve().then(() => { const r = par[o.titre]; return { resultat: typeof r === 'function' ? r(d, vus) : r, tokens: 10 }; }), arreter() {} }; }, { vus });
}
const rendre = async (a, ex) => { const s = surveiller(a, { executer: ex }); s.reveiller(); await s.attendre(); return s; };

test('changer une personne ou une date appelle un avis ; le reste, un seul avis d’ensemble ; rien ne part avant la fin de la relecture', async () => {
  const { a, n, juger, naissance, m, tout, donnee } = monter(), ex = faux();
  juger([[`mention/${m[1]}/metier`, 'valide'], [`mention/${m[1]}/identite`, 'conteste']]); juger([[naissance, 'conteste']]);
  let l = lister(a, { acte: n }); assert.deepEqual(l.avis.map((x) => [x.sorte, x.etat]), [['contradictoire', 'attente'], ['ensemble', 'attente']]); assert.equal(donnee(naissance).etat, 'conteste', 'la décision s’applique sans attendre'); assert.equal(l.avis[1].decision.gestes.length, 2);
  await rendre(a, ex); assert.equal(ex.vus.length, 0); tout(); await rendre(a, ex);
  l = lister(a, { acte: n }); assert.deepEqual(l.avis.map((x) => x.etat), ['fait', 'fait']); assert.deepEqual(ex.vus.map((x) => x.titre), ['Avis d’ensemble', 'Avis, à l’aveugle', 'Avis, face à la décision'], 'l’aveugle toujours avant la confrontation'); assert.equal(oublis(a), null);
});
test('défaire son geste retire l’avis qui attendait ; le dernier jugement remplace le précédent', () => {
  const { a, n, juger, naissance, m } = monter(), etats = () => lister(a, { acte: n }).avis.map((x) => x.sorte);
  juger([[naissance, 'conteste']]); assert.deepEqual(etats(), ['contradictoire']); juger([[naissance, null]]); assert.deepEqual(etats(), []);
  juger([[`mention/${m[1]}/metier`, 'valide']]); assert.deepEqual(etats(), ['ensemble']); juger([[`mention/${m[1]}/metier`, null]]); assert.deepEqual(etats(), []);
});
test('le premier passage ne voit ni la décision, ni un commentaire, ni une proposition, ni un doute de Claude ; il est enfermé', async () => {
  const { a, n, juger, tout, naissance, qui, jean, cousin } = monter(), ex = faux();
  commenter(a, n, { texte: SECRET, cle: naissance }); transmettre(a, n); juger([[naissance, 'conteste']]); tout([qui]); juger([[qui, 'conteste']]);
  await rendre(a, ex); const aveugles = ex.vus.filter((x) => x.titre === 'Avis, à l’aveugle'), t = JSON.stringify(aveugles.map((x) => x.d)); assert.equal(aveugles.length, 2);
  for (const interdit of [SECRET, 'Berthe', 'Jugé', 'faux', 'conteste', 'valide', 'Doute déjà écrit', 'Note déjà écrite', '3 mai 1842', jean, cousin]) assert.ok(!t.includes(interdit), `le dossier aveugle contient « ${interdit} »`);
  assert.ok(t.includes(TEXTE), 'il a la pièce'); for (const x of ex.vus.filter((y) => y.o.ferme)) { assert.ok(x.ouvert && x.o.lire === undefined, 'aucune commande'); assert.ok(!existsSync(x.o.ferme), 'le dossier est effacé après'); }
  const c = aveugles[1].d.candidats; assert.equal(c.length, 2, 'l’homonyme aussi est proposé'); assert.ok(c.every((y) => !JSON.stringify(y).includes(`(A${n})`)), 'ce que cet acte a apporté serait la réponse');
  const suite = JSON.stringify(ex.vus.find((x) => x.titre === 'Avis, face à la décision').d); assert.ok(suite.includes(SECRET) && suite.includes('Jugé faux') && suite.includes('ta_conclusion'), 'la confrontation montre tout');
});
test('règles du dossier aveugle : une fuite injectée arrête l’envoi', () => {
  const erreurs = { 'commentaire recopié dans la question': { abimer: (x) => { x.envoi.question += ` ${SECRET}`; }, attendues: ['D1'] }, 'décision jointe': { abimer: (x) => { x.envoi.decision = 'faux'; }, attendues: ['D2'] }, 'statut sur un candidat': { abimer: (x) => { x.envoi.candidats[0].statut = 'x'; }, attendues: ['D2'] } };
  eprouver({ controler: (x) => jouer(REGLES, x), sain: () => ({ dits: [SECRET, 'court'], envoi: { question: 'Qui est-ce ? court', candidats: [{ repere: 'C1', nom: 'Jean ROUX', sexe: 'M', connu_par_ailleurs: [] }], pieces: [{ acte: 1, transcription: TEXTE }], autres_actes_disponibles: [] } }), erreurs, limites: { 'un commentaire qui cite l’acte': (x) => { x.dits.push('trois mai mil huit cent quarante-deux'); } } }); toutesEprouvees(REGLES, erreurs);
});
test('la conclusion à l’aveugle est figée avant la confrontation, et la base refuse de la changer', async () => {
  const { a, n, juger, tout, naissance } = monter(); let vue = null; juger([[naissance, 'conteste']]); tout();
  await rendre(a, faux({ 'Avis, face à la décision': () => { vue = a.db.prepare('SELECT aveugle,final FROM avis WHERE aveugle IS NOT NULL').get(); return FINAL; } }));
  assert.ok(vue.aveugle && !vue.final); const { id } = lister(a, { acte: n }).avis.find((x) => x.sorte === 'contradictoire');
  assert.throws(() => a.db.prepare("UPDATE avis SET aveugle='{}' WHERE id=?").run(id), /ne se change pas/); assert.throws(() => a.db.prepare('DELETE FROM avis').run(), /ne se supprime pas/);
  a.db.exec("INSERT INTO avis(sorte,objet,titre,etat) VALUES('contradictoire','x','x','pret')"); assert.throws(() => a.db.exec("UPDATE avis SET final='{}' WHERE objet='x'"), /avant la conclusion à l’aveugle/);
});
test('une panne entre les deux passages ne refait pas le premier', async () => {
  const { a, n, juger, tout, naissance } = monter(); juger([[naissance, 'conteste']]); tout();
  await rendre(a, faux({ 'Avis, face à la décision': () => { throw new Error('panne'); } })); const [x] = lister(a, { acte: n }).avis.filter((y) => y.etat === 'echec'); assert.equal(x.erreur, 'panne'); assert.equal(x.aveugle, null, 'pas montrée seule');
  moi(() => GESTES.relancer(a, { avis: x.id })); const ex = faux(); await rendre(a, ex); assert.deepEqual(ex.vus.map((y) => y.titre), ['Avis, face à la décision']); assert.equal(lister(a, { acte: n }).avis.find((y) => y.id === x.id).etat, 'fait');
});
test('un autre acte se demande, et arrive nettoyé ; hors de la liste, il est ignoré', async () => {
  const { a, n, autre, juger, tout, naissance } = monter(); juger([[naissance, 'conteste']]); tout(); let tours = 0;
  const ex = faux({ 'Avis, à l’aveugle': (d) => tours++ ? AVEUGLE : { ...AVEUGLE, demande: [autre, 999] } }); await rendre(a, ex); const [p, q] = ex.vus.map((x) => x.d);
  assert.deepEqual(p.pieces.map((x) => x.acte), [n]); assert.deepEqual(p.autres_actes_disponibles, [{ acte: autre, type: 'mariage' }]); assert.deepEqual(q.pieces.map((x) => x.acte), [n, autre]); assert.deepEqual(Object.keys(q.pieces[1]).sort(), ['acte', 'images', 'langue', 'ou', 'transcription', 'type']);
});
test('un passage cité est vérifié : deux renvois, puis il s’affiche comme introuvable', async () => {
  const { a, n, juger, tout, naissance } = monter(); juger([[naissance, 'conteste']]); tout(); const invente = { ...ACTE(n), passage: 'né un dimanche' };
  const ex = faux({ 'Avis, à l’aveugle': (d) => d.a_refaire ? { ...AVEUGLE, arguments: [ACTE(n)] } : { ...AVEUGLE, arguments: [invente] }, 'Avis, face à la décision': { ...FINAL, arguments: [invente] } }); await rendre(a, ex);
  assert.equal(ex.vus.filter((x) => x.titre === 'Avis, à l’aveugle').length, 2); assert.match(ex.vus[1].d.a_refaire[0], /né un dimanche/); assert.equal(ex.vus.filter((x) => x.titre === 'Avis, face à la décision').length, 3);
  const x = lister(a, { acte: n }).avis.find((y) => y.sorte === 'contradictoire'); assert.equal(x.aveugle.arguments[0].passage, ACTE(n).passage); assert.deepEqual(x.final.arguments[0], { type: 'deduction', dit: 'L’acte le dit.', introuvable: 'né un dimanche' });
});
test('changer d’avis sans dire pourquoi est renvoyé', async () => {
  const { a, juger, tout, naissance } = monter(); juger([[naissance, 'conteste']]); tout(); const ex = faux({ 'Avis, face à la décision': (d) => ({ ...FINAL, change: true, convaincu: d.a_refaire ? 'Le livret de famille' : '' }) });
  await rendre(a, ex); assert.match(ex.vus[2].d.a_refaire[0], /convaincu/);
});
test('un avis ne change rien ; « met en doute » attend l’utilisateur, qui maintient ou suit', async () => {
  const { a, n, juger, tout, naissance, donnee } = monter(); juger([[naissance, 'conteste']]); tout(); const avant = JSON.stringify(informations(a, n)); await rendre(a, faux()); assert.equal(JSON.stringify(informations(a, n)), avant);
  const lire = () => lister(a, { acte: n }).avis.find((y) => y.sorte === 'contradictoire'), { id } = lire(); assert.ok(lire().aTrancher); assert.deepEqual(compterDoutes(a), { [n]: 1 }); assert.match(commandes.bilan.faire(a).join('\n'), /À CHERCHER avis \d+, .*baptême/);
  assert.throws(() => GESTES.maintenir(a, { avis: id }), /pourquoi/); moi(() => GESTES.suspendre(a, { avis: id })); assert.ok(!lire().aTrancher && lire().suspens); moi(() => GESTES.maintenir(a, { avis: id, texte: 'J’ai vu l’original' })); assert.ok(lire().clos); assert.deepEqual(compterDoutes(a), {});
  juger([[naissance, null]]); juger([[naissance, 'conteste']]); assert.equal(lister(a, { acte: n }).avis.filter((y) => y.sorte === 'contradictoire').length, 1, 'même décision, mêmes pièces : Claude ne rouvre pas');
  moi(() => GESTES.demander(a, { acte: n, cle: naissance, valeur: donnee(naissance).valeur })); await rendre(a, faux()); assert.deepEqual(moi(() => GESTES.suivre(a, { avis: lire().id })), { defait: true }); assert.equal(donnee(naissance).etat, null, 'la donnée redevient à juger');
});
test('pièce corrigée : l’avis devient caduc, et n’attend plus rien', async () => {
  const { a, n, juger, tout, naissance } = monter(); juger([[naissance, 'conteste']]); tout(); await rendre(a, faux()); corrigerTexte(a, n, { texte: TEXTE.replace('trois', 'treize') });
  const x = lister(a, { acte: n }).avis.find((y) => y.sorte === 'contradictoire'); assert.ok(x.caduc && !x.aTrancher);
});
test('répondre : Claude répond dans le fil, sans premier passage, et son nouveau verdict compte', async () => {
  const { a, n, juger, tout, naissance } = monter(); juger([[naissance, 'conteste']]); tout(); await rendre(a, faux()); const lire = () => lister(a, { acte: n }).avis.find((y) => y.sorte === 'contradictoire');
  moi(() => GESTES.repondre(a, { avis: lire().id, texte: 'Le livret dit le 5.' })); const ex = faux(); await rendre(a, ex); assert.deepEqual(ex.vus.map((x) => x.titre), ['Réponse']); assert.equal(ex.vus[0].d.a_repondre.message, 'Le livret dit le 5.'); assert.equal(lire().verdict, 'confirme'); assert.equal(lire().reponses[0].final.texte, 'Rien à redire.');
});
test('sur la fiche : choisir une date appelle l’avis à l’aveugle, sur tous ses actes ; une justification, une réponse', async () => {
  const { a, jean, n, autre } = monter(), sujet = `${jean}/naissance`, geste = (o) => moi(() => autour(a, { individu: jean, sujet, ...o }, () => arbitrer(a, jean, { sujet, ...o }, 'Utilisateur'))), ex = faux();
  geste({ geste: 'choisir', valeur: '5 mai 1842||', texte: SECRET }); geste({ geste: 'justifier', texte: 'Le livret aussi' }); await rendre(a, ex);
  const [reponse, aveugle, face] = ex.vus; assert.equal(reponse.titre, 'Réponse'); assert.deepEqual(aveugle.d.pieces.map((x) => x.acte).sort(), [n, autre]); assert.ok(!JSON.stringify(aveugle.d).includes('5 mai 1842') && !JSON.stringify(aveugle.d).includes(SECRET)); assert.match(face.d.decision.dit, /^Retenu : 5 mai 1842/);
  const x = lister(a, { individu: jean }).avis.find((y) => y.sorte === 'contradictoire'); assert.ok(x.aTrancher); assert.deepEqual(moi(() => GESTES.suivre(a, { avis: x.id })), { defait: true }); const l = journal([a]).lignes; assert.match(l[0].action, /avis de Claude suivi/i);
});
test('une initiative refusée ne revient pas, même redite autrement, sauf si un acte nouveau la soutient', async () => {
  const { a, n, autre, jean, tout } = monter(), dit = [{ acte: n, passage: 'fils de Luc Roux' }], idee = { genre: 'lien', texte: 'Luc Roux serait le frère du parrain de Zoé Tavel', dit, deduit: 'Même métier.', personnes: [jean] }, liste = () => lister(a, { acte: n }).initiatives;
  tout(); await rendre(a, faux({ 'Avis d’ensemble': { ...TEXTE_AVIS, initiatives: [idee, { ...idee, dit: [{ acte: n, passage: 'jamais écrit' }], texte: 'Autre chose', genre: 'question' }] } }));
  assert.equal(liste().length, 1, 'un passage inventé n’entre pas'); assert.deepEqual(liste()[0].etat, 'ouverte'); assert.match(lister(a, { acte: n }).avis[0].final.non_retenues[0], /passage cité/);
  const proposer = (o) => commandes.proposer.faire(a, { ...idee, acte: n, ...o }); assert.match(proposer({}), /déjà proposée/); assert.throws(() => GESTES.refuser(a, { initiative: liste()[0].id }), /pourquoi/); moi(() => GESTES.refuser(a, { initiative: liste()[0].id, texte: 'Rien ne le dit' }));
  assert.match(proposer({}), /déjà refusée/); assert.match(proposer({ genre: 'rapprochement', texte: 'Le frère du parrain de Zoé Tavel serait bien Luc Roux', nouveau: 'J’y ai repensé' }), /déjà refusée/); assert.match(proposer({ nouveau: 'Relu', reprend: liste()[0].id }), /déjà refusée/);
  assert.match(proposer({ dit: [...dit, { acte: autre, passage: 'épouse Zoé Tavel' }], nouveau: 'Le mariage nomme Zoé' }), /^Initiative n°/); assert.deepEqual([liste()[0].nouveau.actes, liste()[0].reprend], [[autre], liste()[1].id]);
  moi(() => GESTES.accepter(a, { initiative: liste()[0].id })); assert.match(commandes.bilan.faire(a).join('\n'), /À FAIRE initiative/); commandes.fait.faire(a, {}, ['initiative', liste()[0].id]); assert.doesNotMatch(commandes.bilan.faire(a).join('\n'), /À FAIRE/);
});
test('une panne des avis ne retient jamais le geste', () => {
  const { a, n, juger, naissance, donnee } = monter(), dire = console.error; console.error = () => {}; a.db.exec("CREATE TRIGGER panne BEFORE INSERT ON avis BEGIN SELECT RAISE(ABORT,'panne'); END");
  try { juger([[naissance, 'conteste']]); } finally { console.error = dire; } assert.equal(donnee(naissance).etat, 'conteste'); assert.equal(lister(a, { acte: n }).avis.length, 0);
});
test('un repère de candidat devient un nom, sans doublon, et deux homonymes se distinguent', () => {
  const noms = new Map([['C1', { nom: 'Jean ROUX', dit: 'Jean ROUX (né 1842)' }], ['C2', { nom: 'Zoé TAVEL', dit: 'Zoé TAVEL' }]]), lire = (reponse) => ranger(null, { reponse }, null, noms).reponse;
  assert.equal(lire('C’est C1, Jean Roux, fils de Luc.'), 'C’est Jean ROUX (né 1842), fils de Luc.'); assert.equal(lire('C1 (Jean Roux), pas C2.'), 'Jean ROUX (né 1842), pas Zoé TAVEL.'); assert.equal(lire('C1 est le fils, C9 non'), 'Jean ROUX (né 1842) est le fils, C9 non'); assert.equal(lire('C2 : elle signe'), 'Zoé TAVEL : elle signe');
});
test('évaluation : les dix cas se montent, et seul un avis qui conteste compte comme une erreur vue', async () => {
  const { lignes } = await evaluer({ executer: faux() }); assert.equal(lignes.length, 10); assert.deepEqual([lignes.filter((x) => x.faux).length, lignes.filter((x) => x.bon).length], [3, 3], 'un Claude qui conteste tout voit les trois erreurs, et se trompe sur les sept autres');
});
