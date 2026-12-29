// Une personne lue par Claude, avec un rôle que les autres modules reconnaissent.
import { plat } from '../../../commun/noms.js';

export const pleins = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
const ROLES = ['enfant', 'pere', 'mere', 'epoux', 'epouse', 'pere_epoux', 'mere_epoux', 'pere_epouse', 'mere_epouse', 'defunt', 'defunte', 'conjoint', 'temoin', 'declarant', 'declarante'];
/** « Père de l’époux » → pere_epoux : les autres modules reconnaissent ces codes. */
export const role = (r) => { const c = plat(r).replace(/ de l /, ' ').replace(/ /g, '_'); return ROLES.includes(c) ? c : r.trim().replace(/^é(?=pou)/i, 'e').replace(/^d[ée](?=funt)/i, 'de').replace(/^conjoint(e?) précédent/i, 'conjoint$1 precedent'); };
export const mentionDe = ({ role: r, nom, prenoms, sexe, age, metier, lieu, note }) => pleins({ role: role(r), nom, prenoms, sexe, age, metier, lieu, note });
