// Fichiers du navigateur : une rubrique de la fiche = un script et un style, réunis ici pour ne servir que fiche.js et style.css.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scriptArbreActe, styleArbreActe } from '../../arbreacte/contrat.js';

export const WEB = join(dirname(fileURLToPath(import.meta.url)), 'web');
const lire = (...f) => readFileSync(join(WEB, ...f), 'utf8');
/** Dans l'ordre de la page. Les rubriques locales (décision, indices, carnet) n'y sont pas : elles ne quittent pas le site local. */
const RUBRIQUES = ['entete', 'fil', 'etat-civil', 'signatures', 'documents', 'recit', 'frise'];

export const script = () => [scriptArbreActe(), ...RUBRIQUES.map((r) => lire('fiche', `${r}.js`)), lire('fiche.js')].join('\n');
export const style = () => [lire('style.css'), ...RUBRIQUES.filter((r) => existsSync(join(WEB, 'fiche', `${r}.css`))).map((r) => lire('fiche', `${r}.css`)), styleArbreActe()].join('\n');
/** Polices dans la feuille même : le site marche hors ligne et par double-clic. */
export function polices() {
  const portees = JSON.parse(lire('polices', 'portees.json')), FAMILLE = [[/^libre-franklin/, 'Libre Franklin'], [/^source-serif/, 'Source Serif 4']];
  return readdirSync(join(WEB, 'polices')).filter((f) => f.endsWith('.woff2')).sort().map((f) => `@font-face { font-family: '${FAMILLE.find(([r]) => r.test(f))[1]}'; font-weight: 100 900; font-display: swap; src: url(data:font/woff2;base64,${readFileSync(join(WEB, 'polices', f)).toString('base64')}) format('woff2'); unicode-range: ${portees[f]}; }`).join('\n');
}
