import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { arbreActe, scriptArbreActe } from '../contrat.js';

const fenetre = { GEN: { h() {} } }; vm.runInNewContext(scriptArbreActe(), { window: fenetre });
const m = (role, nom, metier, note) => { const l = nom.split(' '); return { role, prenoms: l.slice(0, -1).join(' ') || nom, nom: l.length > 1 ? l.at(-1) : null, metier, note }; };
const acte = (type, ...mentions) => arbreActe({ type, texte: 'Texte', mentions });
const nom = (r, id) => r.personnes.find((p) => p.id === id).nom ?? '?';
const liens = (r) => r.liens.map((l) => `${nom(r, l.de)} ${{ parent: '>', conjoint: '=', fratrie: '~' }[l.type]} ${nom(r, l.vers)}${l.deduit ? ' (déduit)' : ''}`);
/** Placement, avec ce qui doit toujours tenir : tout le monde une fois, rien ne se touche, aucun trait dans une case. */
function placer(r, hauteur) {
  const p = fenetre.GEN.placerActe(r, hauteur), par = Object.fromEntries(p.cases.map((c) => [nom(r, c.id), c]));
  assert.deepEqual([...p.cases].map((c) => c.id).sort(), r.personnes.map((x) => x.id).sort());
  for (const c of p.cases) {
    assert.ok(c.x >= 0 && c.x + 138 <= p.largeur && c.y + c.h <= p.hauteur);
    for (const d of p.cases) assert.ok(c === d || Math.abs(c.x - d.x) >= 138 || Math.abs(c.y - d.y) >= c.h, 'deux cases se touchent');
    for (const t of p.traits) assert.ok(t.x + (t.sens === 'h' ? t.l : 0) <= c.x + 2 || t.x >= c.x + 136 || t.y + (t.sens === 'v' ? t.l : 0) <= c.y + 2 || t.y >= c.y + c.h - 2, 'un trait traverse une case');
  }
  return { ...p, par };
}
const EPOUX = [m('epoux', 'Bertrand Castéran', 'cordonnier'), m('pere de l’epoux', 'Jean Castéran', 'tisserand'), m('mere_epoux', 'Marie Dedieu', 'fileuse')];
const EPOUSE = [m('epouse', 'Jeanne Soulé', 'couturière'), m("pere de l'epouse", 'Antoine Soulé', 'tonnelier', 'défunt'), m("mere de l'epouse", 'Catherine Faur')];

test('mariage : tante, frère, cousin par un parent non nommé', () => {
  const r = acte('mariage', ...EPOUX, ...EPOUSE, m('cite', 'Rose Faur', null, 'tante maternelle de l’épouse'), m('temoin', 'Jean Dedieu', 'charpentier', 'cousin germain de l’époux'), m('temoin', 'Bernard Abadie', 'forgeron', 'témoin de l’époux'), m('temoin', 'Louis Soulé', 'tonnelier', 'frère de l’épouse ; signe'), m('temoin', 'Paul Lafforgue', 'instituteur', 'témoin de l’épouse'), m('officier', 'Jacques Sarrat', 'maire'));
  assert.ok(liens(r).includes('? ~ Marie Dedieu (déduit)') && liens(r).includes('? > Jean Dedieu') && liens(r).includes('Rose Faur ~ Catherine Faur') && liens(r).includes('Antoine Soulé > Louis Soulé'));
  assert.deepEqual(r.personnes.filter((p) => p.sujet).map((p) => p.nom), ['Bertrand Castéran', 'Jeanne Soulé']);
  assert.equal(r.personnes.find((p) => p.nom === 'Antoine Soulé').detail, 'tonnelier, décédé');
  assert.equal(r.personnes.find((p) => p.nom === 'Louis Soulé').detail, 'tonnelier, témoin');
  assert.deepEqual(r.groupes, [{ titre: 'Témoins du marié', personnes: ['Bernard Abadie, forgeron'] }, { titre: 'Témoins de la mariée', personnes: ['Paul Lafforgue, instituteur'] }, { titre: 'Autres personnes', personnes: ['Jacques Sarrat, maire'] }]);
  // Mêmes positions que la maquette.
  const { par, largeur, hauteur } = placer(r); assert.deepEqual([largeur, hauteur], [924, 126]);
  assert.deepEqual(Object.fromEntries(Object.entries(par).map(([k, c]) => [k, [c.x, c.y]])), { '?': [0, 10], 'Jean Dedieu': [0, 82], 'Marie Dedieu': [152, 10], 'Jean Castéran': [304, 10], 'Bertrand Castéran': [228, 82], 'Antoine Soulé': [482, 10], 'Catherine Faur': [634, 10], 'Rose Faur': [786, 10], 'Jeanne Soulé': [482, 82], 'Louis Soulé': [634, 82] });
});

test('baptême : trois générations, parrain et marraine de la famille', () => {
  const r = acte('bapteme', m('enfant', 'Louis'), m('pere', 'Bertrand Castéran', 'cordonnier'), m('mere', 'Jeanne Soulé'), m('parrain', 'Jean Castéran', null, 'grand-père paternel'), m('marraine', 'Anne Soulé', null, 'tante maternelle'));
  assert.deepEqual(r.groupes, []); const { par, largeur, hauteur } = placer(r); assert.deepEqual([largeur, hauteur], [442, 188]);
  assert.deepEqual([par['Jean Castéran'], par.Louis, par['Anne Soulé']].map((c) => [c.x, c.y]), [[0, 0], [76, 144], [304, 72]]);
});

test('décès : le fils du défunt descend de sa case, pas du couple', () => {
  const r = acte('deces', m('defunt', 'Bertrand Castéran', 'cultivateur'), m('pere', 'Jean Castéran', null, 'défunt'), m('mere', 'Marie Dedieu', null, 'feue'), m('conjoint', 'Jeanne Soulé'), m('declarant', 'Louis Castéran', 'menuisier', 'fils du défunt'), m('declarant', 'Paul Lafforgue', null, 'voisin'));
  assert.ok(!liens(r).includes('Jeanne Soulé > Louis Castéran')); assert.equal(r.personnes.find((p) => p.nom === 'Marie Dedieu').detail, 'décédée');
  assert.deepEqual(r.groupes, [{ titre: 'Déclarants', personnes: ['Paul Lafforgue, voisin'] }]);
  const { par } = placer(r); assert.deepEqual([par['Bertrand Castéran'].x, par['Jeanne Soulé'].x, par['Louis Castéran'].x], [76, 228, 76]);
});

test('côté inconnu : pointillés vers les deux parents ; témoins en un seul groupe', () => {
  const r = acte('mariage', ...EPOUX, m('epouse', 'Jeanne Soulé'), m('temoin', 'Pierre Barrau', null, 'cousin de l’époux'), m('temoin', 'Bernard Abadie', 'forgeron'), m('temoin', 'Paul Lafforgue', 'instituteur', 'témoin de l’épouse'));
  assert.ok(liens(r).includes('? ~ Jean Castéran (déduit)') && liens(r).includes('? ~ Marie Dedieu (déduit)'));
  assert.deepEqual(r.groupes.map((g) => [g.titre, g.personnes.length]), [['Témoins', 2]]);
  const { par, traits } = placer(r); assert.equal(par['?'].x, 0); assert.ok(par['Jean Castéran'].x < par['Marie Dedieu'].x); assert.equal(traits.filter((t) => t.deduit).length, 4);
});

test('oncle et tante des deux côtés : l’union passe sous la case qui gêne', () => {
  const r = acte('mariage', ...EPOUX, ...EPOUSE, m('temoin', 'Pierre Castéran', null, 'oncle paternel de l’époux'), m('temoin', 'Anne Dedieu', null, 'tante maternelle de l’époux'), m('temoin', 'Simon Dedieu', null, 'cousin de l’époux'));
  const { par, hauteur, traits } = placer(r); assert.ok(par['Jean Castéran'].x < par['Marie Dedieu'].x); assert.equal(hauteur, 137); assert.ok(traits.some((t) => t.sens === 'h' && t.y === 136));
});

test('un lien trop vague ou venu d’ailleurs n’est pas dessiné', () => {
  const r = acte('mariage', ...EPOUX, m('epouse', 'Jeanne Soulé'), m('temoin', 'Jean Lestrade', 'maçon', 'beau-frère de l’époux'), m('temoin', 'Luc Castéran', null, 'Frère de l’époux (témoignage de l’utilisateur)'), m('temoin', 'Paul Roux', null, 'sans parenté'));
  assert.deepEqual(r.groupes, [{ titre: 'Témoins', personnes: ['Jean Lestrade, maçon, beau-frère de l’époux', 'Luc Castéran', 'Paul Roux'] }]);
});

test('les noms sont ceux de l’acte ; un nom long agrandit son rang', () => {
  const r = acte('naissance', m('enfant', 'Louis Roux'), m('pere', 'Anselme Ulysse Roux', null, 'Appelé « Ulisse » dans l’acte : prénom d’usage'), m('mere', 'Anne Fabre'));
  assert.equal(r.personnes.find((p) => p.nom.includes('Ulisse')).nom, 'Ulisse Roux');
  const { cases } = placer(r, (ids) => ids.length === 2 ? 78 : 44); assert.deepEqual([...cases].map((c) => c.h).sort(), [44, 78, 78]);
});

test('recensement : la femme et le fils du second ménage ne vont pas au premier chef', () => {
  const r = acte('recensement', m('chef', 'Luc Roux', 'tisseur'), m('fils', 'Paul Roux'), m('chef', 'Jean Roux', 'maçon'), m('femme', 'Anne Roux'), m('fils', 'Louis Roux'), m('chef de ménage', 'Zoé Fabre'));
  assert.deepEqual(liens(r), ['Luc Roux > Paul Roux']); assert.deepEqual(r.groupes, [{ titre: 'Ménage de Jean Roux', personnes: ['Jean Roux, maçon', 'Anne Roux, femme', 'Louis Roux, fils'] }, { titre: 'Ménage de Zoé Fabre', personnes: ['Zoé Fabre'] }]); placer(r);
  const s = acte('recensement', m('femme', 'Rose Blin'), m('chef', 'Luc Roux'), m('fils', 'Paul Roux')); assert.deepEqual([liens(s), s.groupes], [['Luc Roux > Paul Roux'], [{ titre: 'Ménage commencé plus haut', personnes: ['Rose Blin, femme'] }]]);
});
test('rien à montrer : acte non transcrit, page à plusieurs familles, sujet seul ; sans lien, du texte', () => {
  assert.equal(arbreActe({ type: 'naissance', texte: ' ', mentions: EPOUX }), null); assert.equal(acte('registre_page', ...EPOUX), null); assert.equal(acte('deces', m('defunt', 'Louis Roux')), null);
  const r = acte('bapteme', m('enfant', 'Louis Roux'), m('parrain', 'Jean Fabre', 'maçon')); assert.deepEqual([r.personnes, r.groupes], [[], [{ titre: 'Parrain et marraine', personnes: ['Jean Fabre, maçon'] }]]);
});
