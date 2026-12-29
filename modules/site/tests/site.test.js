import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { statistiques, valides, vies, preparer, generer } from '../contrat.js';
import { distance } from '../interne/statistiques.js';
import { reunir } from '../interne/faits.js';
import { situer } from '../../carte/contrat.js';
import { enVie } from '../../../commun/vie.js';
import { lireDate } from '../../../commun/dates.js';

const S = [{ acte: '1', verif: 'valide' }], f = (type, date, lieu, valeur) => ({ type, date, lieu, valeur, confiance: 'prouve', statut: 'valide', sources: S });
const p = (id, sexe, n, d, x = {}) => ({ id, nom: x.nom ?? 'Essai', prenoms: x.prenoms ?? id, sexe, statut: x.statut ?? 'valide', faits: [n && f('NAISSANCE', n, x.ne), d && f('DECES', d, x.mort), x.metier && f('METIER', null, null, x.metier)].filter(Boolean) });
const l = (enfant, parent, role, sources = S) => ({ enfant, parent, role, nature: 'biologique', confiance: 'prouve', statut: 'valide', sources });
const lot = (individus, unions, filiations) => ({ nom: 'essai', individus, unions, filiations, actes: new Map([['1', { id: '1', type: 'naissance', date: '1850', texte: '</script><b>x', vues: [] }]]), dossiers: new Map(), recits: new Map(), lieux: { lille: [50.63, 3.06], paris: [48.8566, 2.3522] }, comptes: { actes: 1, vues: 2 }, alias: {} });

// moi > pere (1850-1920) + mere (1855-1900), mariés le 01/06/1875 ; grand-père (1820) par un acte pas encore validé ; frère de moi.
const jeu = () => lot([
  p('moi', 'M', '1er janvier 1880'), p('frere', 'M', '1er janvier 1882', null, { statut: 'a_valider' }),
  p('pere', 'M', '1er janvier 1850', '1er janvier 1920', { ne: 'Lille', mort: 'Paris', metier: 'Mineur' }), p('mere', 'F', '1er juin 1855', '1er juin 1900', { nom: 'Autre' }),
  p('aieul', 'M', '1er janvier 1820', '2 janvier 1910', { metier: 'mineur' }),
], [{ id: 'u', a: 'pere', b: 'mere', confiance: 'prouve', statut: 'valide', sources: S, faits: [f('MARIAGE', '1er juin 1875')] }],
[l('moi', 'pere', 'pere'), l('moi', 'mere', 'mere'), l('frere', 'pere', 'pere'), l('frere', 'mere', 'mere'), l('pere', 'aieul', 'pere', [{ acte: '1' }])]);

test('chiffres calculés à la main', () => {
  const s = statistiques(jeu(), 'moi');
  assert.deepEqual([s.total, s.hommes, s.femmes], [5, 4, 1]);
  assert.deepEqual(s.statuts, { valide: 4, a_valider: 1, en_cours: 0, sans_acte: 0, a_revoir: 0 });
  assert.equal(s.lointain.prouve.date.id, 'pere'); assert.equal(s.lointain.suppose.date.id, 'aieul');
  assert.deepEqual(s.generations, [{ g: 2, trouves: 2, possibles: 2 }, { g: 3, trouves: 1, possibles: 4 }]);
  const xix = s.siecles.find((x) => x.siecle === 19), xx = s.siecles.find((x) => x.siecle === 20);
  assert.deepEqual(xix.mariageH, { moyenne: 25.4, n: 1 }); assert.deepEqual(xix.mariageF, { moyenne: 20, n: 1 });
  // Décès : père 70, aïeul 90 au XXe ; la mère meurt en 1900, encore au XIXe, à 45 ans.
  assert.deepEqual(xx.deces, { moyenne: 80, n: 2 }); assert.deepEqual(xix.deces, { moyenne: 45, n: 1 });
  // Deux couples datés au XIXe : 2 enfants et 1 enfant.
  assert.deepEqual(xix.enfants, { moyenne: 1.5, n: 2 });
  assert.deepEqual(s.metiers, [{ nom: 'Mineur', n: 2 }]);
  assert.equal(s.records.vie.id, 'aieul'); assert.equal(s.records.vie.ans, 90);
  assert.equal(s.records.mariage.ans, 25); assert.equal(s.records.fratrie.n, 2);
  assert.equal(s.distance.n, 1); assert.ok(Math.abs(s.distance.max.km - 204) < 3);
  assert.deepEqual(s.avancement.bloquees.map((x) => x.id).sort(), ['aieul', 'mere']);
});
test('statut des données dans les paquets : l’utilisateur prouve, l’avis de Claude n’y entre pas', () => {
  const j = jeu(), pere = j.individus[2], mere = j.individus[3], temoin = [{ libelle: 'Récit' }, { libelle: 'Récit' }]; pere.identite = { nom: [{ acte: '1' }], prenoms: [{ acte: '1', verif: 'valide' }] };
  pere.faits[1].sources = temoin; pere.faits[2].sources = [{ acte: '1', verif: 'conteste' }]; mere.faits[0].sources = [{ acte: '1' }, { acte: '1', verif: 'valide' }]; j.unions[0].sources = [{ acte: '1' }];
  const { paquets } = preparer(j, { racine: 'moi' }), fiche = (id) => [...paquets].filter(([k]) => k.startsWith('fiches/')).map(([, v]) => v[id]).find(Boolean), x = fiche('pere'), I = paquets.get('index');
  assert.deepEqual(x.faits.map((y) => y.preuve), ['prouve', 'a_prouver', 'conteste']); assert.deepEqual(x.faits[1].sources, [{ libelle: 'Récit' }]); assert.deepEqual(x.identite.map((y) => y.preuve), ['candidat', 'prouve']); assert.deepEqual(fiche('mere').identite.map((y) => y.preuve), ['a_prouver', 'a_prouver']);
  assert.deepEqual(x.parents.map((y) => y.preuve), ['candidat']); assert.equal(x.unions[0].preuve, 'prouve', 'par son mariage'); assert.equal(fiche('mere').faits[0].preuve, 'prouve', 'un acte validé suffit');
  assert.ok(!/"(confiance|statut)":"(prouve|propose)"/.test(JSON.stringify([...paquets]))); const p2 = I.personnes.find((q) => q.id === 'pere'); assert.deepEqual([p2.pr, p2.pere], [3, ['aieul', 2]]);
});
test('validés seuls par défaut', () => {
  const v = valides(jeu()); assert.equal(v.individus.length, 4); assert.equal(v.filiations.length, 3);
  assert.equal(statistiques(v, 'moi').records.fratrie, null);
});
test('ancêtre commun à deux branches', () => {
  const x = lot([p('e', 'M'), p('a', 'M'), p('b', 'F'), p('c', 'M')], [], [l('e', 'a', 'pere'), l('e', 'b', 'mere'), l('a', 'c', 'pere'), l('b', 'c', 'pere')]);
  assert.deepEqual(statistiques(x, 'e').communs, [{ id: 'c', nom: 'c ESSAI', numeros: ['4', '6'] }]);
});
test('vivants à une date : oui, peut-être, non', () => {
  const v = vies(jeu()), j = (t) => lireDate(t).min;
  assert.equal(enVie(v.get('pere'), j('1er janvier 1900')), 'oui'); assert.equal(enVie(v.get('pere'), j('1er janvier 1930')), 'non');
  // moi : aucun décès connu, donc jamais « oui » longtemps après la naissance.
  assert.equal(enVie(v.get('moi'), j('1er janvier 1950')), 'peut-etre'); assert.equal(enVie(v.get('moi'), j('1er janvier 2020')), 'non');
});
test('lieu situé malgré une adresse devant', () => { assert.ok(situer({ lille: [1, 2] }, 'rue Basse, Lille')); assert.equal(distance([0, 0], [0, 0]), 0); });
test('site local : scripts classiques relisibles, rien de superflu, régénération sans effet', () => {
  const d = mkdtempSync(join(tmpdir(), 'site-')), r = generer(jeu(), d, { racine: 'moi' });
  assert.ok(existsSync(r.chemin)); const recus = {};
  for (const x of readdirSync(join(d, 'donnees'), { recursive: true }).filter((n) => n.endsWith('.js'))) vm.runInNewContext(readFileSync(join(d, 'donnees', x), 'utf8'), { GEN_RECEVOIR: (n, v) => { recus[n] = v; } });
  assert.equal(recus.index.racine, 'moi'); assert.equal(recus.index.personnes.length, 5);
  assert.equal(generer(jeu(), d, { racine: 'moi' }).ecrits, 0);
});
test('fiche : une seule source de vérité pour les liens', () => {
  const { paquets } = preparer(jeu(), { racine: 'moi' }), moi = [...paquets].filter(([k]) => k.startsWith('fiches/')).map(([, v]) => v.moi).find(Boolean);
  assert.deepEqual(moi.parents.map((x) => [x.role, x.id]), [['pere', 'pere'], ['mere', 'mere']]);
  const pere = [...paquets].filter(([k]) => k.startsWith('fiches/')).map(([, v]) => v.pere).find(Boolean);
  assert.deepEqual(pere.enfants.map((x) => [x.id, x.ne.date, x.ne.sources]), [['moi', '1er janvier 1880', undefined], ['frere', '1er janvier 1882', undefined]], 'par date de naissance, sans répéter leurs preuves');
});
test('preuves : les siennes dans l’ordre d’une vie, puis celles des proches', () => {
  const j = jeu(), a = (id, type) => j.actes.set(id, { id, type, vues: [] }), s = (acte) => [{ acte }];
  a('n1', 'naissance'); a('n2', 'naissance'); a('t2', 'table_naissance'); a('d2', 'deces'); a('m', 'mariage'); a('nf', 'naissance'); a('r', 'recensement');
  // L'acte de naissance de moi donne aussi l'âge du père : il reste l'acte de moi.
  j.actes.get('n1').date = '1er janvier 1880'; j.individus.find((i) => i.id === 'pere').faits.push(f('NAISSANCE', 'vers 1850')); j.individus.find((i) => i.id === 'pere').faits.at(-1).sources = s('n1');
  const de = (id) => j.individus.find((i) => i.id === id);
  de('moi').faits[0].sources = s('n1'); de('frere').faits[0].sources = s('nf'); de('pere').faits[0].sources = [{ acte: 't2' }, { acte: 'n2' }]; de('pere').faits[1].sources = s('d2'); de('pere').faits[2].sources = s('r'); j.unions[0].sources = []; j.unions[0].faits[0].sources = s('m');
  for (const f of j.filiations) f.sources = f.enfant === 'frere' ? s('nf') : f.enfant === 'moi' ? s('n1') : [];
  const pere = [...preparer(j, { racine: 'moi' }).paquets].filter(([k]) => k.startsWith('fiches/')).map(([, v]) => v.pere).find(Boolean);
  assert.deepEqual(pere.preuves.map((x) => [x.groupe, x.id]), [['naissance', 'n2'], ['naissance', 't2'], ['mariage', 'm'], ['deces', 'd2'], ['habitation', 'r'], ['proche', 'n1'], ['proche', 'nf']]);
  assert.deepEqual(pere.preuves.at(-1).de, ['frere'], 'à qui est l’acte');
});
/** Juste assez de DOM pour dessiner l'éventail hors d'un navigateur. */
function eventail(index, o) {
  const noeud = (t) => ({ t, a: {}, children: [], dataset: {}, get id() { return this.a.id; }, setAttribute(k, v) { this.a[k] = String(v); }, append(...e) { this.children.push(...e); }, addEventListener() {} });
  const window = {}; for (const s of ['outils.js', 'roue.js']) vm.runInNewContext(readFileSync(new URL(`../interne/web/${s}`, import.meta.url), 'utf8'), { window, document: { createElementNS: (_, t) => noeud(t) } });
  const { svg } = window.dessinerRoue({ index: new Map(index.personnes.map((x) => [x.id, x])), racine: 'moi', generations: 10, preuves: false, jour: null, ...o }), tout = (n) => [n, ...(n.children ?? []).flatMap(tout)];
  return { noeuds: tout(svg), cases: tout(svg).filter((n) => n.a?.class?.startsWith('case')) };
}
test('éventail : candidat avec acte hachuré, sans acte à points, à revoir quadrillé, avec le mot ; rien en mode Preuves', () => {
  const j = jeu(), de = (id) => j.individus.find((i) => i.id === id); Object.assign(de('aieul'), { statut: 'en_cours', avecActe: true }); j.individus.push(p('aieule', 'F', null, null, { statut: 'en_cours' })); j.filiations.push(l('pere', 'aieule', 'mere')); Object.assign(de('mere'), { statut: 'en_cours', aRevoir: true }); de('pere').aRevoir = true;
  const { paquets } = preparer(j, { racine: 'moi' }), index = paquets.get('index'), st = (id) => index.personnes.find((x) => x.id === id).st;
  assert.deepEqual(['aieul', 'aieule', 'mere', 'pere'].map(st), ['en_cours', 'sans_acte', 'a_revoir', 'valide'], 'une personne validée reste validée'); assert.deepEqual(index.stats.tout.statuts, { valide: 2, a_valider: 1, en_cours: 1, sans_acte: 1, a_revoir: 1 });
  const { noeuds, cases } = eventail(index), trouver = (mot) => cases.find((c) => c.a['aria-label'].includes(mot)), trame = (c) => c.children.find((n) => n.a?.class === 'hachures')?.a.fill;
  const mots = ['candidat avec acte', 'candidat sans acte', 'à revoir']; for (const mot of mots) assert.ok(noeuds.some((n) => n.t === 'pattern' && `url(#${n.id})` === trame(trouver(mot))), mot);
  assert.equal(new Set(noeuds.filter((n) => n.t === 'pattern').map((n) => n.children[0].a.d)).size, 3, 'trois motifs distincts'); assert.equal(cases.filter(trame).length, 3);
  assert.equal(eventail(index, { preuves: true }).cases.filter(trame).length, 0); assert.equal(eventail(index, { jour: 0 }).cases.filter(trame).length, 3);
});
test('éventail : la pastille suit le prénom, ou le nom s’il est seul écrit, sans rien changer au texte', () => {
  // Huit générations complètes : anneaux larges au centre, cases d'une seule ligne au bord.
  const personnes = Array.from({ length: 255 }, (_, i) => i + 1).map((n) => ({ id: n === 1 ? 'moi' : `x${n}`, p: n % 4 < 2 ? 'Jean' : 'Jean-Baptiste', n: n % 4 < 2 ? 'Roy' : 'Montmorency', a: '1800 – 1850', st: 'valide', pr: 3, v: [], ...(n < 128 ? { pere: [`x${2 * n}`, 3], mere: [`x${2 * n + 1}`, 3] } : {}) }));
  const lire = (neuf) => eventail({ personnes }, { suivi: Object.fromEntries(personnes.map((x) => [x.id, { etat: 'termine', carres: [], ...(neuf ? { neuf: ['acte A1'] } : {}) }])) }).cases, mots = (n) => typeof n === 'string' ? n : n.children.map(mots).join('');
  const texte = (c) => c.children.filter((n) => n.t === 'text').map(mots).join('/'), sans = lire(false).map(texte), avec = lire(true).map(texte);
  assert.ok(sans.every((t) => !t.includes('•'))); assert.deepEqual(avec.map((t) => t.replace('•', '')), sans); assert.ok(avec.every((t) => t.split('•').length === 2), 'une pastille par case');
  for (const t of avec) assert.match(t, /^(Jean(-Bap[a-z]*…?)?( Jean)?•|Montmorency•$)/); for (const forme of [/^Jean• Roy$/, /^Montmorency•$/, /^Jean-Bap[a-z]*…?•.?Montmorency/]) assert.ok(avec.some((t) => forme.test(t)), String(forme));
});
test('éventail : liseré orange ou clair, aucun si terminé, en mode Preuves ou sans avancement (version partagée)', () => {
  const index = preparer(jeu(), { racine: 'moi' }).paquets.get('index'), c = (...l) => l.map((etat, i) => [`Acte ${i}`, etat]), suivi = { moi: { etat: 'termine', carres: c('valide') }, pere: { etat: 'a_valider', carres: c('a_valider', 'cherche') }, mere: { etat: 'a_chercher', carres: c('introuvable', 'attente') } };
  const { cases } = eventail(index, { suivi }), bord = (mot) => cases.find((x) => x.a['aria-label'].startsWith(mot)), lisere = (x) => x.children.find((n) => n.a?.class?.startsWith('lisere'))?.a.class;
  assert.deepEqual(['moi ', 'pere ', 'mere ', 'aieul '].map((m) => lisere(bord(m))), [undefined, 'lisere a_valider', 'lisere a_chercher', undefined]); assert.match(bord('pere ').a['aria-label'], /Avancement : un acte à valider/); assert.match(bord('pere ').children.find((n) => n.t === 'title').children.join(), /À valider : Acte 0\nÀ chercher : Acte 1/);
  for (const o of [{}, { suivi, preuves: true }]) assert.ok(!eventail(index, o).cases.some(lisere));
});
test('2 000 individus préparés en moins de cinq secondes', () => {
  const g = [], fil = []; for (let n = 1; n <= 2000; n++) { g.push(p(`i${n}`, n % 2 ? 'F' : 'M', `${2000 - Math.floor(Math.log2(n)) * 30}`)); if (n > 1) fil.push(l(`i${n >> 1}`, `i${n}`, n % 2 ? 'mere' : 'pere')); }
  const t = performance.now(); preparer(lot(g, [], fil), { racine: 'i1' }); assert.ok(performance.now() - t < 5000);
});
test('double nom : même texte dans les paquets et dans le navigateur, une seule fois dans les statistiques', () => {
  const window = {}; vm.runInNewContext(readFileSync(new URL('../interne/web/outils.js', import.meta.url), 'utf8'), { window });
  for (const [sexe, e] of [['M', ''], ['F', 'e'], [null, '(e)']]) {
    const j = jeu(), pere = j.individus.find((i) => i.id === 'pere'); Object.assign(pere, { nom: 'Bagot', prenoms: 'Louis', sexe }); pere.faits.push(f('NOM_NAISSANCE', null, null, 'Nodel'));
    const { paquets } = preparer(j, { racine: 'moi' }), x = paquets.get('index').personnes.find((p) => p.id === 'pere'), fiche = [...paquets].filter(([k]) => k.startsWith('fiches/')).map(([, v]) => v.pere).find(Boolean);
    assert.equal(fiche.nom, `Louis Bagot (né${e} Nodel)`); assert.equal(window.GEN.nom(x), fiche.nom);
    const noms = paquets.get('index').stats.tout.noms; assert.equal(noms.find((n) => n.nom === 'Bagot')?.n, 1); assert.ok(!noms.some((n) => n.nom === 'Nodel'));
  }
});
test('fiche : « Acte validé » remplace le bouton quand toutes les données de l’acte sont validées, et seulement alors', async () => {
  const h = (t, a, ...e) => ({ t, ...a, mot: e.flat().join('') }), rien = { place: [], ajoutees: [], validees: [], doutes: [], indices: [] }, etats = [{ id: 1, total: 3, valides: 3, valide: true }, { id: 2, total: 3, valides: 2, valide: false }].map((x) => ({ ...rien, ...x }));
  const window = { GEN: { h }, GEN_SOURCE: { file: async () => [], signatures: async () => [], actes: async () => etats } };
  vm.runInNewContext(readFileSync(new URL('../interne/web/validation.js', import.meta.url), 'utf8'), { window, document: { querySelector: () => null } });
  const L = window.GEN.local, mot = (n) => L.lienActe(n).mot; await L.actualiser(); assert.deepEqual(['avant 2026', '2026-12-25', ''].map(L.jour), ['avant 2026', '25 décembre 2026', '']);
  assert.deepEqual(['1', '2', '99'].map(mot), ['Acte validé', 'Vérifier cet acte', 'Vérifier cet acte']); assert.equal(L.lienActe('1').href, '#/acte/1', 'on peut revenir sur une décision');
  L.remplacer({ valide: true, portee: rien, acte: { id: 2 }, total: 3, valides: 3, contestees: 0 }); assert.equal(mot('2'), 'Acte validé'); L.remplacer({ valide: false, portee: rien, acte: { id: 1 }, total: 3, valides: 2, contestees: 0 }); assert.equal(mot('1'), 'Vérifier cet acte');
});
test('listes locales : seulement celles que la page montre, une seule fois ; une réponse périmée n’écrase pas la nouvelle', async () => {
  const h = () => ({}), appels = [], attente = [], rendre = (nom, x) => () => { appels.push(nom); return Promise.resolve(x); }, un = { id: 1, total: 1, valides: 0, valide: false, place: [], ajoutees: [], doutes: [], personnes: ['x'] };
  const src = { file: rendre('file', []), signatures: rendre('signatures', []), actes: () => { appels.push('actes'); return new Promise((ok) => attente.push(ok)); } }, window = { GEN: { h, branche: h, jauge: h, duMur: () => null }, GEN_SOURCE: src };
  vm.runInNewContext(readFileSync(new URL('../interne/web/validation.js', import.meta.url), 'utf8'), { window, document: { querySelector: () => null } }); const L = window.GEN.local, ids = () => L.actes().map((x) => x.id).join();
  const p = L.charger('actes'), q = L.charger('file', 'actes'); assert.deepEqual(appels, ['actes', 'file'], 'déjà demandée, pas redemandée');
  L.perimer(); const r = L.charger('actes'); attente[1]([{ ...un, id: 2 }]); await r; attente[0]([un]); await Promise.all([p, q]); assert.equal(ids(), '2');
  await L.charger('actes', 'file'); assert.deepEqual(appels.slice(2), ['actes', 'file'], 'gardée tant que rien ne change');
  src.actes = async () => { appels.push('actes'); return [un]; }; appels.length = 0; await L.page('actes'); assert.deepEqual(appels.sort(), ['actes', 'file'], 'les signatures ne servent qu’à l’onglet Personnes');
  appels.length = 0; await L.page('personnes'); assert.deepEqual(appels.sort(), ['actes', 'file', 'signatures']); assert.equal(ids(), '1');
  L.perimer(); src.file = async () => { throw new Error('arrêté'); }; await assert.rejects(L.charger('file'), /arrêté/); src.file = async () => []; await L.charger('file');
});
test('éventail : le nom de naissance est écrit dans la case', () => {
  const j = jeu(), pere = j.individus.find((i) => i.id === 'pere'); Object.assign(pere, { nom: 'Bagot', prenoms: 'Louis', sexe: 'M' }); pere.faits.push(f('NOM_NAISSANCE', null, null, 'Nodel'));
  assert.ok(eventail(preparer(j, { racine: 'moi' }).paquets.get('index')).noeuds.includes('(né Nodel)'));
});

/** Le calcul du fil et les phrases, hors d'un navigateur. */
const outils = () => { const window = {}; for (const s of ['outils.js', 'fiche/entete.js', 'fiche/fil.js']) vm.runInNewContext(readFileSync(new URL(`../interne/web/${s}`, import.meta.url), 'utf8'), { window }); return window.GEN; };
/** Un arbre où seules existent les cases données, chacune nommée par son numéro Sosa. */
const cases = (...n) => { const l = new Set(n.flatMap((k) => { const r = []; for (; k >= 1; k = Math.floor(k / 2)) r.push(k); return r; })); return new Map([...l].map((k) => [`s${k}`, { id: `s${k}`, pere: l.has(2 * k) ? [`s${2 * k}`, 3] : null, mere: l.has(2 * k + 1) ? [`s${2 * k + 1}`, 3] : null }])); };
const simple = (x) => JSON.parse(JSON.stringify(x));
test('fil : place, chemin, conjoint et côté, de la racine à la douzième génération', () => {
  const G = outils(), index = cases(48, 49, 25, 65, 64, 768, 769, 385, 6000, 6001), fil = (n) => simple(G.situer(index, 's1', `s${n}`)), chemin = (n) => fil(n).chemin.map((c) => c.n);
  assert.deepEqual([fil(1).g, fil(1).conjoint, fil(1).chemin, G.parente(fil(1), 'Rémi')], [0, null, [], 'Personne de départ de l’arbre']);
  assert.deepEqual([fil(3).g, fil(3).cote, fil(3).conjoint, G.parente(fil(3), 'Rémi')], [1, null, { n: 2, id: 's2' }, 'Mère de Rémi']);
  assert.deepEqual([chemin(24), fil(24).cote, fil(24).parents, fil(24).conjoint.id, G.parente(fil(24), 'Rémi')], [[12, 6, 3, 1], 'maternel', ['s48', 's49'], 's25', 'Arrière-arrière-grand-père de Rémi']);
  assert.deepEqual([chemin(32), fil(32).cote, G.parente(fil(32), 'Rémi')], [[16, 8, 4, 2, 1], 'paternel', 'Ancêtre de Rémi à la 5e génération']);
  assert.deepEqual([chemin(384), fil(384).parents, fil(384).conjoint.id], [[192, 96, 48, 24, 12, 6, 3, 1], ['s768', 's769'], 's385']);
  assert.deepEqual([fil(6000).g, fil(6000).conjoint.id, G.parente(fil(6000), null)], [12, 's6001', 'Ancêtre à la 12e génération'], 'racine non publiée : personne n’est nommé');
});
test('fil : parent ou conjoint inconnu, plusieurs branches, hors lignée, boucle dans les données', () => {
  const G = outils(), index = cases(8), f = G.situer(index, 's1', 's8'); assert.deepEqual(simple([f.parents, f.conjoint]), [[null, null], { n: 9, id: null }]);
  index.get('s1').mere = ['s3', 3]; index.set('s3', { id: 's3', pere: ['s8', 3], mere: null }); const g = G.situer(index, 's1', 's8'); assert.deepEqual(simple([g.n, g.autres, g.chemin.map((c) => c.n)]), [6, [8], [3, 1]], 'le plus petit numéro, les autres cités');
  assert.equal(G.situer(index, 's1', 'ailleurs'), null); index.get('s8').pere = ['s1', 3]; assert.equal(G.situer(index, 's1', 's8').n, 6);
});
test('dates dans une phrase, années d’une case, âge seulement s’il est sûr', () => {
  const G = outils(), j = (t) => { const d = lireDate(t); return { min: d.min, max: d.max }; };
  assert.deepEqual(['5 juin 1884', '1er mai 1850', 'mars 1852', '1880', 'vers 1850', 'avant mars 1900', null].map(G.quand), ['le 5 juin 1884', 'le 1er mai 1850', 'en mars 1852', 'en 1880', 'vers 1850', 'avant mars 1900', null]);
  assert.deepEqual([['1852 – 1921', 'M'], ['1852 – ?', 'F'], ['v. 1850 – ?', 'M'], ['? – av. 1871', 'M'], ['? – ?', 'M'], ['', null]].map(([a, s]) => G.annees({ a, s })), ['1852–1921', 'née en 1852', 'né v. 1850', 'mort av. 1871', '', '']);
  assert.deepEqual([['14 mars 1852', '23 novembre 1878'], ['1852', '23 novembre 1878'], ['14 mars 1852', '15 mars 1852'], ['vers 1800', 'vers 1870'], ['avant 1850', '1900']].map(([a, b]) => G.age(j(a), j(b))), ['à 26 ans', 'vers 26 ans', 'à moins d’un an', null, null]);
});
test('un métier ou un domicile répété est un seul fait : période, sources réunies, preuve la plus forte', () => {
  const m = (date, valeur, sources, lieu = null) => ({ type: 'METIER', date, valeur, lieu, sources }), r = (date, lieu, acte) => ({ type: 'RESIDENCE', date, lieu, valeur: null, sources: [{ acte }] });
  const l = reunir([f('NAISSANCE', '1850', 'Lille'), m('1881', 'Cordonnier', [{ acte: '2', verif: 'valide' }]), m('1872', 'cordonnier', [{ acte: '1' }, { libelle: 'Récit' }]), m('1876', 'Cultivateur', [{ acte: '3' }]), r('1881', 'Lille', '4'), r('1891', 'Paris', '5'), r('1901', 'Lille', '6'), r('1906', 'Lille', '7')]);
  assert.deepEqual(l.map((x) => [x.type, x.valeur ?? x.lieu, x.periode?.texte ?? x.date]), [['NAISSANCE', 'Lille', '1850'], ['METIER', 'cordonnier', 'de 1872 à 1881'], ['METIER', 'Cultivateur', '1876'], ['RESIDENCE', 'Lille', '1881'], ['RESIDENCE', 'Paris', '1891'], ['RESIDENCE', 'Lille', 'de 1901 à 1906']], 'revenir après un départ fait deux périodes');
  assert.deepEqual(l[1].sources, [{ acte: '1' }, { libelle: 'Récit' }, { acte: '2', verif: 'valide' }]);
});
test('pages communes : toutes les rubriques et les polices, sans rien de la version locale', () => {
  const { statiques } = preparer(jeu(), { racine: 'moi' }), fiche = statiques.get('fiche.js'), style = statiques.get('style.css');
  for (const r of ['entete', 'fil', 'etatCivil', 'signatures', 'documents', 'recit', 'frise']) assert.match(fiche, new RegExp(`rubriques\\.${r} = `)); assert.doesNotThrow(() => new vm.Script(fiche));
  assert.equal(statiques.get('polices.css').match(/@font-face/g).length, 6); assert.match(style, /\.fil-bande/); assert.match(style, /\.etat-civil/);
  assert.doesNotMatch([...statiques.values()].join(), /Avis de Claude|Je la connais|Reste à transcrire|Aucun témoignage noté|Aucun dossier ne cite/);
});
