// docs/cartographie.md suit le dépôt : rien n'y manque, rien n'y mène nulle part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET } from '../base.js';
import { eprouver } from './eprouver.js';

const WEB = 'modules/site/interne/web', lire = (...f) => readFileSync(join(PROJET, ...f), 'utf8'), numeros = (d) => readdirSync(join(PROJET, d)).filter((f) => /^\d+-.*\.md$/.test(f)).map((f) => f.match(/^\d+/)[0]);
const rangees = (t, titre) => (t.split(`## ${titre}\n`)[1] ?? '').split('\n## ')[0].split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
const liste = (c) => c.split(',').map((x) => x.trim()).filter((x) => x && x !== '–');

function controler({ texte, routes, fiches, modules, decisions, scripts, existe }) {
  const r = [], dire = (regle, quoi) => r.push({ regle, quoi }), ecrans = rangees(texte, 'Écrans'), fonctions = rangees(texte, 'Fonctionnalités');
  const adresses = ecrans.map((e) => e[1].match(/#\/([\w-]+)/)?.[1]), connues = fonctions.map((f) => f[0].match(/\d+/)?.[0]), code = ecrans.flatMap((e) => liste(e[3]));
  for (const x of routes) if (!adresses.includes(x)) dire('écran absent', x);
  for (const x of adresses) if (!routes.includes(x)) dire('écran inconnu', x);
  for (const x of fiches) if (!connues.includes(x)) dire('fiche absente', x);
  for (const x of ecrans.flatMap((e) => liste(e[2]))) if (!fiches.includes(x)) dire('fiche inconnue', x);
  for (const x of modules) if (!fonctions.some((f) => liste(f[3]).includes(x))) dire('module absent', x);
  for (const x of fonctions.flatMap((f) => liste(f[3]))) if (!modules.includes(x) && x !== 'à créer') dire('module inconnu', x);
  for (const x of decisions) if (!new RegExp(`\\b${x}\\b`).test(texte)) dire('décision absente', x);
  for (const x of fonctions.flatMap((f) => liste(f[4]))) if (!decisions.includes(x)) dire('décision inconnue', x);
  for (const x of code) if (!existe(x)) dire('code introuvable', x);
  for (const x of scripts) if (!code.includes(x)) dire('script absent', x);
  for (const e of ecrans) if (!/^(–|(\[[^\]]+\]\(https:\/\/[^)\s]+\)(, )?)+)$/.test(e[4] ?? '')) dire('maquette sans lien', e[0]);
  return r;
}
/** Outils de toutes les pages : aucun écran à eux. */
const PARTOUT = ['outils.js', 'source.js', 'source.locale.js', 'arbres.js'];
const reel = () => ({
  texte: lire('docs/cartographie.md'), routes: ['arbre', ...new Set([...lire(WEB, 'app.js').matchAll(/page === '([\w-]+)'/g)].map((m) => m[1]))], fiches: numeros('docs/fonctionnel'), decisions: numeros('docs/decisions'), modules: readdirSync(join(PROJET, 'modules')),
  scripts: readdirSync(join(PROJET, WEB)).filter((f) => f.endsWith('.js') && !PARTOUT.includes(f)), existe: (f) => existsSync(join(PROJET, f.startsWith('modules/') ? '' : WEB, f)),
});
test('la cartographie suit le dépôt', () => assert.deepEqual(controler(reel()), []));
test('chaque contrôle réagit à son erreur', () => {
  const change = (a, b) => (x) => { assert.ok(x.texte.includes(a), a); x.texte = x.texte.replace(a, b); };
  eprouver({ controler, sain: reel, limites: { 'maquette reliée': change('| a-faire.js | –', '| a-faire.js | [À faire](https://claude.ai/x)'), 'maquette remplacée': (x) => { x.texte = x.texte.replace(/\| a-faire\.js \| .* \|/, '| a-faire.js | – |'); } }, erreurs: {
    'page ajoutée': { abimer: (x) => x.routes.push('neuve'), attendues: ['écran absent'] },
    'page retirée': { abimer: (x) => { x.routes = x.routes.filter((r) => r !== 'audit'); }, attendues: ['écran inconnu'] },
    'fiche ajoutée': { abimer: (x) => x.fiches.push('99'), attendues: ['fiche absente'] },
    'fiche fausse': { abimer: change('`#/a-faire` | 12', '`#/a-faire` | 98'), attendues: ['fiche inconnue'] },
    'module ajouté': { abimer: (x) => x.modules.push('neuf'), attendues: ['module absent'] },
    'module faux': { abimer: change('| lecture, report |', '| lecture, report, rien |'), attendues: ['module inconnu'] },
    'décision ajoutée': { abimer: (x) => x.decisions.push('999'), attendues: ['décision absente'] },
    'décision fausse': { abimer: change('| avis | 035 |', '| avis | 035, 998 |'), attendues: ['décision inconnue'] },
    'fichier déplacé': { abimer: change('| a-faire.js |', '| a-faire.js, parti.js |'), attendues: ['code introuvable'] },
    'script ajouté': { abimer: (x) => x.scripts.push('neuf.js'), attendues: ['script absent'] },
    'maquette en fichier': { abimer: (x) => { x.texte = x.texte.replace(/(\| a-faire\.js \|) .* \|/, '$1 docs/maquettes/a.html |'); }, attendues: ['maquette sans lien'] },
  } });
});
