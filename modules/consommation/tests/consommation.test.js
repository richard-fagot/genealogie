import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ouvrir } from '../interne/schema.js';
import { relever, verrou } from '../interne/releve.js';
import { restaurer, sauvegarder } from '../interne/sauvegarde.js';
import { donnees } from '../interne/donnees.js';
import { agreger } from '../interne/agreger.js';
import { repartir } from '../interne/repartir.js';
import { classer } from '../interne/classer.js';
import { page } from '../interne/page.js';

const neuf = () => { const d = mkdtempSync(join(tmpdir(), 'conso-')); return { d, journaux: join(d, 'j'), base: ouvrir(join(d, 'm/c.sqlite')) }; };
const L = (x) => `${JSON.stringify(x)}\n`, u = (cache_lu, cache_ecrit, sortie, reflexion = 0) => ({ input_tokens: 0, cache_read_input_tokens: cache_lu, cache_creation_input_tokens: cache_ecrit, output_tokens: sortie, output_tokens_details: { thinking_tokens: reflexion } });
const dit = (id, usage, ...content) => content.map((c) => L({ type: 'assistant', timestamp: '2026-12-24T10:00:00Z', message: { id, model: 'claude-test', usage, content: [c] } })).join('');
const outil = (id, name, input) => ({ type: 'tool_use', id, name, input }), rend = (id, content) => L({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } });
const image = async (w, h) => ({ type: 'image', source: { type: 'base64', data: (await sharp({ create: { width: w, height: h, channels: 3, background: 'white' } }).png().toBuffer()).toString('base64') } });
const DEPOT = '2026-12-24T100000000Z-local-abc123.json';
/** Deux images lues d'un coup, un dépôt, un résumé du contexte. */
const journal = async () => L({ type: 'user', message: { content: 'SECRET bonjour' } })
  + dit('r1', u(0, 1000, 100, 20), { type: 'thinking', thinking: '' }, { type: 'text', text: 'abcd' }, outil('t1', 'Read', { file_path: 'a.jpg' })) + rend('t1', [await image(300, 250)])
  + dit('r2', u(1000, 200, 60), outil('t2', 'Read', { file_path: 'b.jpg' })) + rend('t2', [await image(750, 100)]) + dit('r2', u(1000, 200, 60), outil('t3', 'Bash', { command: './gen collecte deposer SECRET.json' })) + rend('t3', `Déposé : ${DEPOT}`)
  + dit('r3', u(1200, 260, 10), { type: 'text', text: 'fini' }) + L({ type: 'system', subtype: 'compact_boundary' }) + dit('r4', u(0, 500, 5), { type: 'text', text: 'suite' });
const poser = (o, texte, nom = 's/subagents/agent-x.jsonl') => { const f = join(o.journaux, nom); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, texte); return f; };
const connue = { page: () => ({ agent: 'relit-1', commune: 'Fictiflers', cote: 'C', vue: 4, actes: 2 }) }, tout = (o) => JSON.stringify(['requetes', 'actions', 'images', 'pages'].map((t) => o.base.db.prepare(`SELECT * FROM ${t} ORDER BY 1,2`).all()));

test('une requête sur plusieurs lignes compte une fois, et un second relevé ne change rien', async () => {
  const o = neuf(); poser(o, await journal()); assert.equal((await relever(o.base, o.journaux, connue)).requetes, 4); const avant = tout(o), t = agreger(donnees(o.base)).total;
  assert.deepEqual([t.requetes, t.cache_ecrit, t.cache_lu, t.sortie, t.reflexion], [4, 1960, 2200, 175, 20]);
  await relever(o.base, o.journaux, connue); await relever(o.base, o.journaux, { ...connue, tout: true }); assert.equal(tout(o), avant);
});
test('relevé coupé à n’importe quel endroit, puis repris : même base qu’en une fois', async () => {
  const texte = await journal(), un = neuf(); poser(un, texte); await relever(un.base, un.journaux, connue);
  for (let i = 1; i < 12; i++) { const o = neuf(), n = Math.floor(texte.length * i / 12), f = poser(o, texte.slice(0, n)); await relever(o.base, o.journaux, connue); appendFileSync(f, texte.slice(n, n + 900)); await relever(o.base, o.journaux, connue); appendFileSync(f, texte.slice(n + 900)); await relever(o.base, o.journaux, connue); assert.equal(tout(o), tout(un), `coupe ${i}`); }
});
test('la somme des parts redonne le mesuré ; actions simultanées estimées, action seule mesurée', async () => {
  const o = neuf(); poser(o, await journal()); await relever(o.base, o.journaux, connue); const r = agreger(donnees(o.base)), de = (t) => r.types.find((x) => x.cle === t);
  // r2 : 1200 − 1000 − 100 = 100, l'image seule. r3 : 1460 − 1200 − 60 = 200 pour deux actions ; 75 000 pixels = 100 tokens d'image.
  assert.equal(de('image').ajout, 200); assert.equal(de('projet').ajout, 100); assert.equal(de('contexte').ajout, 1500, 'départ, puis après le résumé'); assert.equal(de('reflexion').sortie, 20);
  assert.equal(r.types.reduce((s, x) => s + x.sortie, 0), 175); assert.equal(r.images.reduce((s, x) => s + x.mesure, 0), 100); assert.equal(de('contexte').portage, 2000, 'relu deux fois, puis résumé');
  assert.equal(r.total.reecrit, 1960 + 175 - 1500 - 300 - 175);
});
test('coût d’une page : de la première image au dépôt ; le reste hors page', async () => {
  const o = neuf(); poser(o, await journal()); await relever(o.base, o.journaux, connue); const r = agreger(donnees(o.base));
  assert.deepEqual(r.pages.map((p) => [p.nom, p.vue, p.actes, p.nature, p.neufs]), [['relit-1', '4', 2, 'relecture', 1360]]); assert.equal(r.hors, 270 + 505);
  const s = neuf(); poser(s, dit('m1', u(0, 9, 1), outil('g', 'Bash', { command: 'grep "collecte deposer" x' })) + rend('g', `Déposé : ${DEPOT}`) + dit('m2', u(9, 9, 1), { type: 'text', text: 'x' }), 'session.jsonl'); await relever(s.base, s.journaux, connue); assert.equal(agreger(donnees(s.base)).pages.length, 0, 'citer un dépôt n’est pas déposer');
});
test('journal disparu : ses chiffres restent. Aucun texte dans la base ni dans la page', async () => {
  const o = neuf(), f = poser(o, await journal()); await relever(o.base, o.journaux, connue); rmSync(f); const avant = tout(o); await relever(o.base, o.journaux, connue); assert.equal(tout(o), avant);
  assert.doesNotMatch(avant + page(donnees(o.base)), /SECRET/);
});
test('un seul relevé à la fois', () => { const o = neuf(), lacher = verrou(o.base); assert.equal(verrou(o.base), null); lacher(); assert.ok(verrou(o.base)); });
test('copie du jour, restauration, copie abîmée refusée, archives de l’arbre laissées', async () => {
  const o = neuf(), s = join(o.d, 's'); poser(o, await journal()); await relever(o.base, o.journaux, connue); mkdirSync(s); writeFileSync(join(s, 'dupont-2026-12-24.tar'), 'x'); const avant = tout(o);
  const jours = ['2026-10-30', '2026-11-02', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((j) => `2026-12-0${j}`)]; for (const j of jours) assert.ok(sauvegarder(o.base, s, j)); assert.equal(sauvegarder(o.base, s, '2026-12-09'), null);
  assert.deepEqual(readdirSync(s).sort(), [...['2026-10-30', '2026-11-02', '2026-12-01', ...[3, 4, 5, 6, 7, 8, 9].map((j) => `2026-12-0${j}`)].map((j) => `consommation-${j}.sqlite`), 'dupont-2026-12-24.tar']);
  o.base.db.exec('DELETE FROM requetes'); o.base.db.close(); const r = restaurer(join(s, 'consommation-2026-12-09.sqlite'), o.base.fichier); assert.equal(r.n, 4); assert.ok(existsSync(r.ancienne)); o.base = ouvrir(o.base.fichier); assert.equal(tout(o), avant);
  writeFileSync(join(s, 'abime.sqlite'), 'x'.repeat(5000)); assert.throws(() => restaurer(join(s, 'abime.sqlite'), o.base.fichier), /inutilisable/); assert.equal(tout(o), avant);
});
test('classement des actions', () => {
  assert.deepEqual([['Bash', { command: 'node --test modules/x' }], ['Bash', { command: './gen arbre controler' }], ['Bash', { command: 'node img.mjs 3' }], ['Bash', { command: 'sleep 2' }], ['Read', { file_path: 'a.JPG' }], ['Read', { file_path: 'a.js' }], ['mcp__claude-in-chrome__computer', { action: 'screenshot' }], ['mcp__claude-in-chrome__navigate', {}]].map((x) => classer(...x)), ['tests', 'projet', 'preparation', 'autre', 'image', 'code', 'capture', 'page_texte']);
  assert.equal(repartir([]).parts.length, 0);
});
