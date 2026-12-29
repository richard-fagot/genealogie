// Contrat public du module arbreacte. Seul fichier importable par les autres modules.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export { arbreActe } from './interne/lecture.js';
const lire = (f) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'interne', f), 'utf8');
/** Pour le navigateur : pose GEN.placerActe (calcul) et GEN.arbreActe (dessin). À charger après outils.js. */
export const scriptArbreActe = () => ['placement.web.js', 'dessin.web.js'].map(lire).join('\n');
export const styleArbreActe = () => lire('arbreacte.css');
