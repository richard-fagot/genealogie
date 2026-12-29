import { accorder } from '../contrat.js';
// Les tests ne dépendent pas du mode réel d'un site : l’utilisateur peut le changer dans sa liste.
export const OUVERTS = ['(AD59), archivesdepartementales.lenord.fr', '(AD80), archives.somme.fr', '(Agatha), agatha.arch.be'].map((s) => `| Essai ${s} | ASSISTÉ |`).join('\n');
/** Les sites des tests, ouverts comme l'utilisateur le ferait. */
export const ouvrirSites = (a, ...sources) => { for (const [s, l] of sources) for (const x of l) accorder(a, x, true, s); return a; };
