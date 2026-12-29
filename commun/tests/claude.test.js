// Ce qu'un Claude séparé a le droit de voir, d'après la commande lancée. Un faux programme rend ce qu'il a reçu : aucun token.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROJET } from '../base.js';
import { lancer } from '../claude.js';

const ou = mkdtempSync(join(tmpdir(), 'claude-')), commande = join(ou, 'faux');
writeFileSync(commande, `#!/usr/bin/env node\nprocess.stdin.resume();process.stdin.on('end',()=>console.log(JSON.stringify({structured_output:{args:process.argv.slice(2),ici:process.cwd(),arbre:process.env.GEN_ARBRE??null}})));`); chmodSync(commande, 0o755);
const essayer = async (o) => (await lancer({ nom: 'essai' }, { titre: 't', consigne: 'c', forme: {}, demande: 'd', commande, ...o }).fin).resultat, apres = (l, c) => l[l.indexOf(c) + 1];

test('dossier fermé : hors du projet, lecture de ce dossier seulement, ni commande, ni consigne, ni mémoire', async () => {
  const r = await essayer({ ferme: ou, lire: ['memoire voir-acte'] }); assert.equal(r.ici, ou); assert.equal(r.arbre, null); assert.equal(apres(r.args, '--tools'), 'Read'); assert.ok(r.args.includes('--safe-mode') && !r.args.includes('--allowedTools')); assert.doesNotMatch(r.args.join(' '), /gen|Bash|genealogie/);
  assert.throws(() => lancer({ nom: 'essai' }, { ferme: join(PROJET, 'arbres'), commande }), /hors du projet/);
});
test('dossier ouvert : le projet en lecture seule, comme avant', async () => {
  const r = await essayer({ lire: ['memoire voir-acte'] }); assert.equal(r.ici, PROJET); assert.equal(r.arbre, 'essai'); assert.match(apres(r.args, '--allowedTools'), /Bash\(\.\/gen memoire voir-acte \*\)/); assert.ok(!r.args.includes('--safe-mode'));
});
