// Les contrôles que Git lance seul avant un commit et avant un envoi (.githooks/).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chercher, fichiersDuDepot, verifierDepot } from './depot.js';

/** Dossiers et fichiers qui ne quittent jamais la machine, même ajoutés de force. */
const PERSONNEL = /^(arbres|sauvegardes|recherche|fusions|mesures|sorties|\.secrets|\.obsidian|evolution-site|docs\/maquettes)\/|^depot\/(?!LISEZMOI\.md$)|^(CLAUDE\.local\.md|Backlog\.md|PROMPT-CREATION\.md)$|(^|\/)\.env|\.sqlite(-\w+)?$|\.tar$/;
const git = (racine, ...args) => execFileSync('git', args, { cwd: racine, encoding: 'utf8', maxBuffer: 1e8 });
const interdits = (l) => l.filter((f) => PERSONNEL.test(f)).map((fichier) => ({ fichier, ligne: 0, quoi: 'fichier personnel', trouve: fichier }));
const adresse = (mail, ou, ignorer = []) => !mail || /noreply/i.test(mail) || ignorer.includes(mail) ? [] : [{ fichier: ou, ligne: 0, quoi: 'adresse de l’auteur, visible de tous', trouve: mail }];

/** Ce que le commit contiendra : l'index, pas le dossier de travail. @returns {{signalements:object[], fichiers:string[]}} */
export function controlerCommit({ racine, noms, ignorer }) {
  const touches = git(racine, 'diff', '--cached', '--name-only', '--no-renames', '-z').split('\0').filter(Boolean), fichiers = git(racine, 'diff', '--cached', '--name-only', '--no-renames', '--diff-filter=d', '-z').split('\0').filter(Boolean);
  const mail = git(racine, 'var', 'GIT_AUTHOR_IDENT').match(/<(.*)>/)?.[1];
  return { fichiers: touches, signalements: [...interdits(fichiers), ...adresse(mail, 'git config user.email', ignorer), ...verifierDepot({ racine, fichiers, noms, ignorer, lire: (f) => git(racine, 'show', `:${f}`) })] };
}
/** Les lignes que Git retire (« # … ») ne comptent pas. */
export const controlerMessage = (texte, { noms, ignorer }) => chercher(texte.split('\n').map((l) => l.startsWith('#') ? '' : l).join('\n'), 'message du commit', { noms, ignorer });
/** Tout le dépôt, et les commits que personne n'a encore reçus : un nom retiré ensuite resterait dans l'historique. `tout` : chaque commit, déjà envoyé ou non. */
export function controlerEnvoi({ racine, noms, ignorer, tout }) {
  const commits = git(racine, 'log', ...(tout ? ['--all'] : ['--branches', '--not', '--remotes']), '--format=%H%x1f%ae%x1f%ce%x1f%B%x1e').split('\x1e').map((x) => x.trim()).filter(Boolean).map((x) => x.split('\x1f')), suivis = git(racine, 'ls-files', '-z').split('\0').filter((f) => f && existsSync(join(racine, f)));
  return [...interdits(suivis), ...verifierDepot({ racine, fichiers: fichiersDuDepot(racine), noms, ignorer }), ...commits.flatMap(([h, auteur, valideur, message]) => {
    const ou = `commit ${h.slice(0, 7)}`, fichiers = git(racine, 'diff-tree', '--root', '--no-commit-id', '--name-only', '--no-renames', '--diff-filter=d', '-r', '-z', h).split('\0').filter(Boolean);
    return [...interdits(fichiers), ...[...new Set([auteur, valideur])].flatMap((m) => adresse(m, ou, ignorer)), ...chercher(message, ou, { noms, ignorer }), ...verifierDepot({ racine, fichiers, noms, ignorer, lire: (f) => git(racine, 'show', `${h}:${f}`) }).map((x) => ({ ...x, fichier: `${ou}, ${x.fichier}` }))];
  })];
}
/** Tests des modules touchés ; tous si le code commun change. @returns {string[]} vide : rien à essayer */
export function testsDe(fichiers, racine) {
  if (fichiers.some((f) => /^(commun\/|gen$|package(-lock)?\.json$)/.test(f))) return ['modules', 'commun'];
  const m = [...new Set(fichiers.map((f) => f.match(/^modules\/[^/]+(?=\/)/)?.[0]).filter((d) => d && existsSync(join(racine, d))))];
  return m.length ? [...m, 'commun'] : [];
}
/** @returns {string|null} les échecs, ou null. Les variables que Git donne à ses crochets ne doivent pas atteindre les tests. */
export function essayer(dossiers, racine) {
  if (!dossiers.length) return null;
  const env = Object.fromEntries(Object.entries(process.env).filter(([c]) => !/^(GIT_|NODE_TEST_CONTEXT)/.test(c))), r = spawnSync(process.execPath, ['--test', '--test-reporter=dot', ...dossiers.map((d) => `${d}/**/*.test.js`)], { cwd: racine, env, encoding: 'utf8', maxBuffer: 1e8 });
  return r.status === 0 ? null : `${r.stdout}${r.stderr}`.split('\n').filter((l) => l.trim() && !/^\.+$/.test(l)).slice(0, 40).join('\n') || 'Les tests ont échoué';
}
export const lireMessage = (f) => readFileSync(f, 'utf8');
