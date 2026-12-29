// Ce que la machine doit avoir. requis : rien ne marche sans lui.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const essayer = async (f) => { try { return await f(); } catch { return null; } }, lancer = promisify(execFile);
/** La commande existe-t-elle ? Sa version suffit : ni compte ni identifiant ne sont regardés. */
const version = (commande, ...args) => essayer(async () => { const { stdout, stderr } = await lancer(commande, args, { timeout: 20000 }); return (stdout || stderr).trim().split('\n')[0]; });

/** @returns {Promise<{nom:string, present:boolean, requis:boolean, dit:string}[]>} */
export async function verifier() {
  const node = +process.versions.node.split('.')[0], [sharp, pdf, claude] = await Promise.all([essayer(() => import('sharp')), version('pdftoppm', '-v'), version('claude', '--version')]);
  return [
    { nom: 'Node', present: node >= 26, requis: true, dit: node >= 26 ? process.versions.node : `version ${process.versions.node}, il faut 26 ou plus` },
    { nom: 'sharp', present: !!sharp, requis: true, dit: sharp ? 'installé' : 'lance npm install' },
    { nom: 'pdftoppm', present: !!pdf, requis: false, dit: pdf ?? 'Installe poppler-utils pour déposer des PDF.' },
    { nom: 'claude', present: !!claude, requis: false, dit: claude ?? 'Installe Claude Code et connecte-toi avec ton compte : sans lui, le site marche, mais ni la recherche ni la lecture des actes.' },
  ];
}
