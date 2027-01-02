// Faux agent : dépose n pages d'un site. Lancé en processus séparé par le test.
import { ouvrirArbre } from '../../../commun/base.js';
import { deposer, prendre } from '../contrat.js';
import { OUVERTS } from './sites-essai.js';
const [, , dossier, site, n] = process.argv, a = ouvrirArbre('essai', dossier, { ecriture: false });
prendre(a, site, `agent-${site}`, OUVERTS);
for (let i = 1; i <= +n; i++) await deposer(a, { registre: { site, commune: 'Fictidorp', cote: 'C', type: 'naissances' }, vue: { numero: i, releve: 'complet' }, actes: [{ type: 'naissance', date: '1850', lieu: 'Fictidorp', texte: `Page ${i}`, zone: [0, 0, 100, 50], mentions: [{ role: 'enfant', nom: `Roux${i}`, prenoms: 'Jean', sexe: 'M' }], donnees: [{ de: 0, nature: 'NAISSANCE', date: '1850', passage: 'Page' }], absentes: { 0: ['PERE', 'MERE'] } }] }, `agent-${site}`);
