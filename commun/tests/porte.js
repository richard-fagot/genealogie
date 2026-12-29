// Aide de test : poser un acte tel quel, sans les réponses que la porte exige de Claude. Jamais hors d'une base jetable.
import { parLaPorte } from '../porte.js';
export const sansPorte = (faire) => (a, ...r) => parLaPorte(a, () => faire(a, ...r));
