// Lance un Claude séparé, sans fenêtre et en lecture seule. Il ne rend que des données, selon un schéma : c'est le module appelant qui contrôle et écrit.
import { spawn } from 'node:child_process';
import { relative } from 'node:path';
import { PROJET } from './base.js';

/**
 * @param {{nom:string, dossier:string}} a l'arbre que Claude peut consulter
 * @param {{titre:string, consigne:string, forme:object, demande:string, lire?:string[], ferme?:string, modele?:string, delai?:number, commande?:string}} o
 *   lire : commandes de ./gen permises, de lecture seulement ; forme : schéma JSON de la réponse
 *   ferme : dossier hors du projet. Claude n'y lit que ce qui s'y trouve : ni commande, ni base, ni fiche, ni consigne du projet, ni mémoire
 * @returns {{fin:Promise<{resultat:object, tokens:number}>, arreter:()=>void}}
 */
export function lancer(a, { titre, consigne, forme, demande, lire = [], ferme, modele = 'opus', delai = 360000, commande = 'claude' }) {
  if (ferme && !relative(PROJET, ferme).startsWith('..')) throw new Error('Un dossier fermé est hors du projet');
  // Ni la session en cours ni ses réglages ne doivent déteindre sur celle-ci.
  const env = Object.fromEntries(Object.entries(process.env).filter(([c]) => c === 'CLAUDE_CONFIG_DIR' || !/^(CLAUDE|AI_AGENT)/.test(c)));
  const droits = ferme ? ['--safe-mode', '--no-session-persistence', '--tools', 'Read', '--system-prompt', consigne]
    : ['--tools', 'Read,Bash,Grep', '--allowedTools', ['Read', 'Grep', ...lire.map((c) => `Bash(./gen ${c} *)`)].join(','), '--disallowedTools', 'Read(./.secrets/**),Grep(./.secrets/**)', '--append-system-prompt', consigne];
  const p = spawn(commande, ['-p', '--model', modele, '--output-format', 'json', '--json-schema', JSON.stringify(forme), '--permission-mode', 'dontAsk', '--strict-mcp-config', '--name', titre, ...droits],
    { cwd: ferme ?? PROJET, env: ferme ? env : { ...env, GEN_LECTURE: '1', GEN_ARBRE: a.nom }, stdio: ['pipe', 'pipe', 'pipe'] });
  const fin = new Promise((ok, non) => {
    let sortie = '', erreurs = ''; const minuteur = setTimeout(() => { p.kill(); non(new Error('Claude a mis trop de temps')); }, delai);
    p.stdout.on('data', (t) => { sortie += t; }); p.stderr.on('data', (t) => { erreurs += t; });
    p.on('error', (e) => { clearTimeout(minuteur); non(new Error(e.code === 'ENOENT' ? 'La commande « claude » est introuvable' : e.message)); });
    p.on('close', () => { clearTimeout(minuteur); let r; try { r = JSON.parse(sortie); } catch { return non(new Error(`Claude n’a pas répondu : ${(erreurs || sortie || 'arrêté').trim().slice(0, 200)}`)); }
      if (r.is_error || !r.structured_output) return non(new Error(String(r.result || 'Claude n’a pas rendu de réponse utilisable').slice(0, 200)));
      const u = r.usage ?? {}; ok({ resultat: r.structured_output, tokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0) }); });
  });
  p.stdin.on('error', () => {}); p.stdin.end(demande);
  return { fin, arreter: () => p.kill() };
}
