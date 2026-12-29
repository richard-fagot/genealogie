// Un module n'utilise des autres que leur contrat : ni import interne, ni accès à leurs tables.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PROJET } from '../base.js';

const racine = join(PROJET, 'modules'), modules = readdirSync(racine);
const js = (m) => readdirSync(join(racine, m), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => [join(m, f), readFileSync(join(racine, m, f), 'utf8')]);
const tables = Object.fromEntries(modules.map((m) => [m, js(m).flatMap(([, t]) => [...t.matchAll(/CREATE (?:VIRTUAL )?TABLE IF NOT EXISTS (\w+)/g)].map((x) => x[1]))]));

test('frontières des modules', () => {
  const fautes = [];
  for (const m of modules) for (const [f, t] of js(m)) for (const autre of modules) {
    if (autre === m) continue;
    for (const [, i] of t.matchAll(/from '([^']+)'/g)) if (i.includes(`/${autre}/`) && !i.endsWith(`/${autre}/contrat.js`)) fautes.push(`${f} importe ${i}`);
    for (const x of tables[autre]) if (!tables[m].includes(x) && new RegExp(`\\b(FROM|JOIN|INTO|UPDATE)\\s+${x}\\b`).test(t)) fautes.push(`${f} lit la table ${x} de ${autre}`);
  }
  assert.deepEqual(fautes, []);
});
test('une seule porte : hors des tests, seul lecture ouvre la base aux actes', () => {
  const fautes = modules.flatMap((m) => js(m).filter(([f, t]) => m !== 'lecture' && !f.includes('/tests/') && (/\bparLaPorte\b/.test(t) || (m !== 'memoire' && /\benregistrerActe\b/.test(t)))).map(([f]) => f)); assert.deepEqual(fautes, []);
});
test('CLAUDE.md de module : présent, 40 lignes au plus', () => {
  for (const m of modules) { const f = join(racine, m, 'CLAUDE.md'); assert.ok(existsSync(f), f); assert.ok(readFileSync(f, 'utf8').trim().split('\n').length <= 40, f); }
});
