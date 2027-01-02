// La règle : valider un acte fait entrer dans l'arbre les personnes qu'il cite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirArbre } from '../../../commun/base.js';
import { enregistrerActe as poserBrut } from '../../memoire/contrat.js';
import { sansPorte } from '../../../commun/tests/porte.js';
import * as V from '../contrat.js';

const enregistrerActe = sansPorte(poserBrut);

const neuf = () => ouvrirArbre('essai', mkdtempSync(join(tmpdir(), 'por-')));
const acte = (a, type, date, ...mentions) => enregistrerActe(a, { type, date, lieu: 'Valfictif', texte: `Le ${date}`, lecture: 'complete', mentions: mentions.map(([role, prenoms, nom]) => ({ role, prenoms, nom })) });
const sur = (...sources) => ({ confiance: 'prouve', sources }), indice = { confiance: 'probable', sources: ['arbre en ligne'] };
const personne = (a, prenoms, plus = {}) => V.proposer(a, { nom: 'Roux', prenoms, sexe: 'M', avis: 'Sûr.', preuves: 'Acte.', ...plus }).id;
const statut = (a, id) => V.dossier(a, id).individu.statut, statuts = (a, ...l) => l.map((id) => statut(a, id));
const donnees = (a, n) => V.informations(a, n).groupes.flatMap((g) => g.donnees), noms = (l) => l.map((x) => x.nom).sort();
const juger = (a, n, decision, garder = () => true) => V.verifier(a, n, donnees(a, n).filter(garder).map(({ cle, valeur }) => ({ cle, valeur, decision })));
const TABLES = ['individus', 'faits', 'filiations', 'unions', 'rattachements', 'dossiers', 'validations_actes', 'verifications'];
const photo = (a) => JSON.stringify(TABLES.map((t) => a.db.prepare(`SELECT * FROM ${t}`).all()));

/** Naissance de Paul, fils de Jean et de Marie. Jean est un candidat ; Marie n'a de date que par un arbre en ligne. */
function famille(a) {
  const x = acte(a, 'naissance', '19 janvier 1850', ['enfant', 'Paul', 'Roux'], ['pere', 'Jean', 'Roux'], ['mere', 'Marie', 'Tavel']), [p, j, m] = x.mentions;
  const paul = personne(a, 'Paul', { faits: [{ type: 'NAISSANCE', date: '19 janvier 1850', ...sur(x.id) }], mentions: [{ id: p, confiance: 'prouve' }] });
  const jean = personne(a, 'Jean', { avis: undefined, enfants: [{ id: paul, ...sur(x.id) }], mentions: [{ id: j, confiance: 'prouve' }] });
  const marie = personne(a, 'Marie', { nom: 'Tavel', sexe: 'F', enfants: [{ id: paul, ...sur(x.id) }], unions: [{ conjoint: jean, ...sur(x.id) }], faits: [{ type: 'NAISSANCE', date: 'vers 1820', ...indice }], mentions: [{ id: m, confiance: 'prouve' }] });
  return { x: x.id, mentions: x.mentions, paul, jean, marie };
}

test('un acte validé fait entrer l’enfant et ses parents, candidat compris ; annuler rend l’état exact', () => {
  const a = neuf(), { x, paul, jean, marie } = famille(a), avant = photo(a);
  assert.deepEqual(statuts(a, paul, jean, marie), ['a_valider', 'en_cours', 'a_valider']);
  const [l] = V.actesAValider(a); assert.deepEqual(noms(l.place), ['Jean ROUX', 'Marie TAVEL', 'Paul ROUX']); assert.deepEqual([l.ajoutees, l.validees, l.doutes], [[], [], []]);
  const r = juger(a, x, 'valide'); assert.deepEqual(noms(r.validees), ['Jean ROUX', 'Marie TAVEL', 'Paul ROUX']); assert.deepEqual(statuts(a, paul, jean, marie), ['valide', 'valide', 'valide']);
  const t = V.lireIndividus(a); assert.equal(t.filiations.length, 2); assert.equal(t.unions.length, 1);
  assert.deepEqual(t.individus.find((i) => i.id === marie).faits, [], 'une date d’arbre en ligne n’est pas validée par l’acte');
  assert.deepEqual(V.aValider(a), []); assert.deepEqual(V.carnetDe(a, jean).parActes, [x]); assert.deepEqual(noms(V.informations(a, x).portee.validees), ['Jean ROUX', 'Marie TAVEL', 'Paul ROUX']);
  assert.deepEqual(noms(juger(a, x, null).retirees), ['Jean ROUX', 'Marie TAVEL', 'Paul ROUX']); assert.ok(photo(a) === avant, 'état d’avant');
});
test('seul l’utilisateur prouve : statut de chaque donnée, et fiche écrite qui suit', () => {
  const a = neuf(), { x, paul, marie } = famille(a), lire = (id) => readFileSync(join(a.dossier, 'fiches/individus', V.nomFiche(a, id)), 'utf8'), mots = (id) => [...lire(id).matchAll(/\*\*(Naissance|Père|Mère|Enfant|Union)\*\*.*?\((prouvé|candidat|à prouver|contesté)\)/g)].map((m) => `${m[1]} ${m[2]}`).sort();
  const etats = () => { const t = V.lireIndividus(a, ['valide', 'a_valider', 'en_cours']); return [t.individus.find((i) => i.id === paul).faits[0], ...t.filiations, ...t.unions].map((y) => V.etatDonnee(y.sources)); };
  V.ecrireFicheIndividu(a, paul); const avant = [mots(paul), mots(marie)]; assert.deepEqual(avant, [['Mère candidat', 'Naissance candidat', 'Père candidat'], ['Enfant candidat', 'Naissance à prouver', 'Union candidat']]); assert.doesNotMatch(lire(paul) + lire(marie), /prouvé/); assert.deepEqual(etats(), Array(4).fill('candidat'));
  juger(a, x, 'valide', (d) => d.cle.startsWith('fait/')); assert.deepEqual(mots(paul), ['Mère candidat', 'Naissance prouvé', 'Père candidat'], 'une donnée validée ne prouve qu’elle');
  juger(a, x, 'valide'); assert.deepEqual([mots(paul), mots(marie)], [['Mère prouvé', 'Naissance prouvé', 'Père prouvé'], ['Enfant prouvé', 'Naissance à prouver', 'Union prouvé']]); assert.deepEqual(etats(), Array(4).fill('prouve'));
  juger(a, x, null); assert.deepEqual([mots(paul), mots(marie)], avant); assert.equal(V.etatDonnee([]), 'a_prouver'); assert.equal(V.etatDonnee(undefined), 'a_prouver'); assert.equal(V.etatDonnee([{ libelle: 'acte non publié', retire: true, verif: 'valide' }]), 'prouve');
  juger(a, x, 'conteste', (d) => d.cle.startsWith('fait/')); assert.equal(mots(paul)[1], 'Naissance contesté');
  assert.equal(V.etatCouple({ sources: [{ acte: 1 }], faits: [{ sources: [{ acte: 1, verif: 'valide' }] }] }), 'prouve'); assert.equal(V.etatCouple({ sources: [{ acte: 1 }], faits: [{ sources: [{ acte: 1, verif: 'conteste' }] }] }), 'candidat');
});
test('un nom écrit autrement dans l’acte n’est pas « sans acte »', () => {
  const a = neuf(), x = acte(a, 'bapteme', '3 mars 1720', ['enfant', 'Joannes', 'Roux']), id = personne(a, 'Jean', { faits: [{ type: 'BAPTEME', date: '3 mars 1720', ...sur(x.id) }], mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }), lire = () => V.lireIndividus(a, ['valide', 'a_valider']).individus.find((i) => i.id === id).identite;
  assert.deepEqual(lire(), { nom: [{ acte: x.id }], prenoms: [{ acte: x.id, ecrit: 'Joannes' }] }); juger(a, x.id, 'valide'); assert.equal(V.etatDonnee(lire().prenoms), 'prouve');
});
test('confiance dans un acte : trois niveaux, motif écrit, le plus grave l’emporte', () => {
  const x = { type: 'naissance', texte: 'L’an mil', lecture: 'complete', reference: 'Accents rétablis', vues: [{ image: 'a.jpg' }] }, dire = (plus, ...l) => { const c = V.confianceActe({ ...x, ...plus }, l); return [c.niveau, ...c.motifs].join(', '); };
  assert.equal(dire({}, 'prouve', 'prouve'), 'forte'); assert.equal(dire({}), 'forte'); assert.equal(dire({ doutes: 'Une remarque' }), 'forte', 'un doute de lecture s’écrit à part');
  assert.equal(dire({}, 'prouve', 'probable'), 'moyenne, personne probable'); assert.equal(dire({ reference: 'Nature : état civil reconstitué' }), 'moyenne, acte reconstitué'); assert.equal(dire({ type: 'table_deces' }), 'moyenne, table'); assert.equal(dire({ vues: [{ image: 'a.jpg', registre: 'table décennale' }] }), 'moyenne, table', 'le registre tranche'); assert.equal(dire({ vues: [{ image: 'a.jpg', registre: 'mariages (reconstitués)' }] }), 'moyenne, acte reconstitué'); assert.equal(dire({ vues: [{ image: 'a.jpg', registre: 'naissances' }, { registre: 'table décennale' }] }), 'forte'); assert.equal(dire({ type: 'journal' }), 'moyenne, récit, pas un acte'); assert.equal(dire({ type: 'tombe', vues: [] }), 'moyenne, tombe, image absente');
  assert.equal(dire({ type: 'table_naissance' }, 'possible', 'probable'), 'faible, homonyme possible, personne probable, table'); assert.equal(dire({ lecture: 'partielle' }), 'faible, transcription partielle'); assert.equal(dire({ texte: '', sans_transcription: 'Photo' }), 'forte');
});
test('un acte est validé quand tout y est juste ; une personne rattachée ensuite le rouvre', () => {
  const a = neuf(), { x } = famille(a); juger(a, x, 'valide', (d) => d.cle.startsWith('fait/')); assert.deepEqual([...V.actesValides(a)], []); juger(a, x, 'valide'); assert.deepEqual([...V.actesValides(a)], [x]); const etat = () => [V.informations(a, x).valide, V.actesAValider(a).find((y) => y.id === x).valide]; assert.deepEqual(etat(), [true, true]); juger(a, x, null, (d) => d.cle === 'acte/date'); assert.deepEqual([...V.actesValides(a)], []); assert.deepEqual(etat(), [false, false], 'une seule règle, partout la même');
});
test('« ce n’est pas elle » écarte cette personne seule ; un nom ou un lien faux n’écarte que lui-même', () => {
  const a = neuf(), { x, mentions, paul, jean, marie } = famille(a); juger(a, x, 'valide');
  juger(a, x, 'conteste', (d) => d.cle === `mention/${mentions[1]}/identite`); assert.deepEqual(statuts(a, paul, jean, marie), ['valide', 'valide', 'valide'], 'mal lu, mais bien lui');
  assert.deepEqual(noms(juger(a, x, 'conteste', (d) => d.cle === `mention/${mentions[1]}/personne`).retirees), ['Jean ROUX']); assert.deepEqual(statuts(a, paul, jean, marie), ['valide', 'en_cours', 'valide']);
  assert.deepEqual(V.lireIndividus(a).filiations.map((f) => f.parent), [marie]);
  juger(a, x, 'valide', (d) => d.cle === `mention/${mentions[1]}/personne`); assert.equal(statut(a, jean), 'valide'); assert.equal(V.lireIndividus(a).filiations.length, 2, 'le lien revient avec elle');
  assert.deepEqual(juger(a, x, 'conteste', (d) => d.cle === `lien/${paul}/${jean}`).retirees, []); assert.deepEqual(V.lireIndividus(a).filiations.map((f) => f.parent), [marie], 'seul le lien tombe');
});
test('juger un âge ou un métier ne fait entrer personne', () => {
  const a = neuf(), { x, paul } = famille(a); juger(a, x, 'valide', (d) => d.cle.startsWith('acte/') || d.cle.startsWith('fait/')); assert.equal(statut(a, paul), 'a_valider');
});
test('deux actes soutiennent une personne : en annuler un ne la retire pas', () => {
  const a = neuf(), { x, paul, jean } = famille(a), y = acte(a, 'deces', '3 mars 1890', ['defunt', 'Jean', 'Roux']);
  V.proposer(a, { id: jean, enfants: [{ id: paul, ...sur(x) }], faits: [{ type: 'DECES', date: '3 mars 1890', ...sur(y.id) }], mentions: V.dossier(a, jean).mentions.map((m) => ({ id: m.mention_id, confiance: 'prouve' })).concat({ id: y.mentions[0], confiance: 'prouve' }) });
  const avant = photo(a); juger(a, x, 'valide'); juger(a, y.id, 'valide'); assert.deepEqual(V.carnetDe(a, jean).parActes, [x, y.id]);
  juger(a, x, null); assert.deepEqual(statuts(a, paul, jean), ['a_valider', 'valide']); juger(a, y.id, null); assert.ok(photo(a) === avant, 'état d’avant');
});
test('acte et témoignage se superposent, dans les deux sens', () => {
  const temoigner = (a, id) => V.decider(a, id, { decision: 'valide', commentaire: 'Je l’ai connu.', version: V.carnetDe(a, id).version });
  for (const [premier, second] of [['acte', 'temoin'], ['temoin', 'acte']]) for (const retire of ['acte', 'temoin']) {
    const a = neuf(), { x, marie } = famille(a), avant = photo(a), faire = { acte: () => juger(a, x, 'valide'), temoin: () => temoigner(a, marie) }, defaire = { acte: () => juger(a, x, null), temoin: () => V.annulerDecision(a, marie) }, cas = `${premier} puis ${second}, moins ${retire}`;
    faire[premier](); faire[second](); defaire[retire](); assert.equal(statut(a, marie), 'valide', cas);
    defaire[retire === 'acte' ? 'temoin' : 'acte'](); assert.ok(photo(a) === avant, `${cas}, puis plus rien`);
  }
});
test('le lien vers le descendant suit la personne, même sans acte ; avec son couple', () => {
  const a = neuf(), { x, paul, jean, marie } = famille(a), y = acte(a, 'naissance', '2 mai 1880', ['enfant', 'Luc', 'Roux']), z = acte(a, 'naissance', '4 mai 1855', ['enfant', 'Anne', 'Petit']);
  const luc = personne(a, 'Luc', { faits: [{ type: 'NAISSANCE', date: '2 mai 1880', ...sur(y.id) }], mentions: [{ id: y.mentions[0], confiance: 'prouve' }], parents: [{ id: paul, ...indice }] });
  const anne = personne(a, 'Anne', { nom: 'Petit', sexe: 'F', enfants: [{ id: luc, ...indice }], unions: [{ conjoint: paul, ...indice, faits: [{ type: 'MARIAGE', date: 'vers 1878' }] }], mentions: [{ id: z.mentions[0], confiance: 'prouve' }] });
  assert.deepEqual(V.informations(a, z.id).portee.indices, ['Anne PETIT, mère de Luc ROUX']);
  juger(a, y.id, 'valide'); assert.equal(V.lireIndividus(a).filiations.length, 0, 'valider l’enfant n’établit pas ses parents');
  juger(a, z.id, 'valide'); const t = V.lireIndividus(a); assert.deepEqual(t.filiations.map((f) => [f.parent, f.enfant, f.confiance]), [[anne, luc, 'probable']]); assert.deepEqual(t.unions.map((u) => u.faits), [[]], 'le couple, pas la date de l’arbre en ligne');
  juger(a, x, 'valide'); assert.deepEqual(statuts(a, paul, jean, marie), ['valide', 'valide', 'valide']); assert.equal(V.lireIndividus(a).filiations.length, 4);
});
test('une personne rejetée ne revient pas ; une personne rattachée après coup attend un clic', () => {
  const a = neuf(), { x, mentions, paul, jean, marie } = famille(a); V.decider(a, marie, { decision: 'rejete', version: V.carnetDe(a, marie).version }); juger(a, x, 'valide'); assert.deepEqual(statuts(a, paul, jean, marie), ['valide', 'valide', 'rejete']);
  const y = acte(a, 'deces', '3 mars 1890', ['defunt', 'Paul', 'Roux'], ['temoin', 'Louis', 'Roux']); V.proposer(a, { id: paul, avis: 'Sûr.', preuves: 'Acte.', faits: [{ type: 'DECES', date: '3 mars 1890', ...sur(y.id) }], mentions: [{ id: mentions[0], confiance: 'prouve' }, { id: y.mentions[0], confiance: 'prouve' }] });
  juger(a, y.id, 'valide'); const ligne = () => V.actesAValider(a).find((l) => l.id === y.id); assert.deepEqual([ligne().valides === ligne().total, ligne().ajoutees], [true, []]);
  const louis = personne(a, 'Louis', { avis: undefined, mentions: [{ id: y.mentions[1], confiance: 'prouve' }] }); assert.equal(statut(a, louis), 'en_cours', 'rien sans un geste de l’utilisateur'); assert.equal(ligne().valide, false, 'une personne ajoutée rouvre l’acte');
  juger(a, y.id, 'valide', (d) => d.cle === 'acte/date'); assert.equal(statut(a, louis), 'en_cours', 'un clic ne vaut que pour ce qu’il juge');
  juger(a, y.id, 'valide', (d) => d.cle === `mention/${y.mentions[1]}/personne`); assert.equal(statut(a, louis), 'valide'); assert.deepEqual(ligne().ajoutees, []);
});
test('un acte remplace un indice ; deux actes contraires font signaler la personne', () => {
  const a = neuf(), { x, mentions, marie, paul, jean } = famille(a), y = acte(a, 'naissance', '4 juin 1822', ['enfant', 'Marie', 'Tavel']), z = acte(a, 'naissance', '9 août 1825', ['enfant', 'Marie', 'Tavel']);
  const dossier = (...l) => V.proposer(a, { id: marie, avis: 'Sûr.', preuves: 'Acte.', enfants: [{ id: paul, ...sur(x) }], unions: [{ conjoint: jean, ...sur(x) }], faits: [{ type: 'NAISSANCE', date: 'vers 1820', ...indice }, ...l.map((n) => ({ type: 'NAISSANCE', date: n === y ? '4 juin 1822' : '9 août 1825', ...sur(n.id) }))], mentions: [mentions[2], ...l.map((n) => n.mentions[0])].map((id) => ({ id, confiance: 'prouve' })) });
  const dates = () => V.dossier(a, marie).faits.map((f) => f.date);
  dossier(y, z); const avant = photo(a); juger(a, y.id, 'valide'); assert.deepEqual(dates(), ['4 juin 1822', '9 août 1825']); assert.match(V.carnetDe(a, marie).ecartes[0].motif, new RegExp(`Remplacé par l’acte A${y.id}`)); assert.equal(V.dossier(a, marie).individu.signale, null);
  juger(a, z.id, 'valide'); assert.match(V.dossier(a, marie).individu.signale, /se contredisent.*4 juin 1822.*9 août 1825/); assert.equal(statut(a, marie), 'valide'); assert.deepEqual(V.aValider(a).map((p) => [p.id, p.nature]), [[marie, 'contradiction']]);
  juger(a, z.id, null); assert.equal(V.dossier(a, marie).individu.signale, null); assert.deepEqual(V.aValider(a), []);
  juger(a, y.id, null); assert.deepEqual(dates(), ['vers 1820', '4 juin 1822', '9 août 1825']); assert.ok(photo(a) === avant, 'état d’avant');
});
test('enrichir une personne validée : même donnée renforcée, nom complété par un acte', () => {
  const a = neuf(), jean = V.declarer(a, { origine: 'famille:2', nom: 'Roux', prenoms: 'Jean', sexe: 'M', faits: [{ type: 'NAISSANCE', date: '1820', confiance: 'declare', sources: ['Utilisateur'] }] }), x = acte(a, 'naissance', '1820', ['enfant', 'Jean Baptiste', 'Roux']);
  const dossier = { id: jean, avis: 'Sûr.', preuves: 'Acte.', faits: [{ type: 'NAISSANCE', date: '1820', ...sur(x.id) }] };
  assert.throws(() => V.proposer(a, { ...dossier, prenoms: 'Jean Baptiste' }), /sans un acte qui le dit/);
  V.proposer(a, { ...dossier, prenoms: 'Jean Baptiste', mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }); const [i] = V.lireIndividus(a).individus; assert.equal(i.prenoms, 'Jean', 'le nom attend l’acte'); assert.deepEqual(i.faits.map((f) => [f.confiance, f.sources.length]), [['prouve', 2]]);
  juger(a, x.id, 'valide'); assert.equal(V.lireIndividus(a).individus[0].prenoms, 'Jean Baptiste'); juger(a, x.id, null); assert.equal(V.lireIndividus(a).individus[0].prenoms, 'Jean');
});
test('identité douteuse : l’acte reste candidat, le doute est écrit ; le valider le lève', () => {
  const a = neuf(), x = acte(a, 'bapteme', '3 mars 1774', ['enfant', 'Paul', 'Roux']), id = personne(a, 'Paul', { homonymes: 'Un autre Paul Roux est né en 1775.', mentions: [{ id: x.mentions[0], confiance: 'possible' }] }), [l] = V.actesAValider(a);
  assert.equal(l.doutes.length, 1); assert.match(l.doutes[0], /Paul ROUX : peut-être un homonyme\. Un autre Paul Roux est né en 1775/); assert.match(V.commandes['a-valider'].faire(a)[0], /^0 acte\(s\) à valider, 1 encore douteux/);
  juger(a, x.id, 'valide'); assert.equal(statut(a, id), 'valide'); assert.deepEqual(V.actesAValider(a)[0].doutes, []);
});
test('actes déjà validés : liste d’abord, puis applique une seule fois', () => {
  const a = neuf(), { x, paul, jean, marie } = famille(a), avant = photo(a); juger(a, x, 'valide'); const apres = photo(a); juger(a, x, null); assert.ok(photo(a) === avant, 'état d’avant');
  for (const d of new Map(donnees(a, x).map((y) => [y.cle, y])).values()) a.db.prepare("INSERT INTO verifications(acte_id,cle,valeur,decision) VALUES(?,?,?,'valide')").run(x, d.cle, d.valeur);
  const faire = (o) => V.commandes['appliquer-actes'].faire(a, o); assert.match(faire({})[0], /1 acte\(s\) validé\(s\), 3 personne\(s\) à valider/); assert.deepEqual(statuts(a, paul, jean, marie), ['a_valider', 'en_cours', 'a_valider']);
  assert.match(faire({ confirmer: true })[1], /Jean ROUX/); const sansDate = (p) => p.replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, ''); assert.equal(sansDate(photo(a)), sansDate(apres)); assert.match(faire({ confirmer: true })[0], /0 personne/);
});
test('parenté citée sans fiche : parents directs d’abord, puis fratries, jamais les témoins', () => {
  const a = neuf(), x = acte(a, 'mariage', '1880', ['epoux', 'Paul', 'Roux'], ["pere de l'epoux", 'Jean', 'Roux'], ['temoin', 'Luc', 'Noir']), y = acte(a, 'naissance', '1852', ['enfant', 'Louis', 'Roux'], ['pere', 'Jean', 'Roux']);
  const paul = personne(a, 'Paul', { mentions: [{ id: x.mentions[0], confiance: 'prouve' }] }), jean = personne(a, 'Jean', { enfants: [{ id: paul, ...sur(x.id) }], mentions: [{ id: y.mentions[1], confiance: 'prouve' }] });
  const l = V.commandes['parente-citee'].faire(a, {}); assert.match(l[0], /1 parent\(s\) direct\(s\), 1 mention/); assert.match(l[1], /Jean Roux.*parent de Paul/); assert.match(l[2], /Louis Roux.*fratrie de Jean/);
  const louis = personne(a, 'Louis', { parents: [{ id: jean, ...sur(y.id) }], mentions: [{ id: y.mentions[0], confiance: 'prouve' }] }), femme = personne(a, 'Lise', { sexe: 'F', unions: [{ conjoint: louis, ...indice }] }), seconde = personne(a, 'Rose', { sexe: 'F', unions: [{ conjoint: jean, ...indice }] });
  assert.deepEqual([...V.lignee(a).fratrie].sort(), [louis, femme].sort(), 'la femme du frère, pas la seconde femme du père'); assert.ok(!V.lignee(a).fratrie.has(seconde));
  juger(a, y.id, 'valide'); assert.equal(statut(a, louis), 'valide', 'une fratrie se valide comme les autres');
});
