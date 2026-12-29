// Les petits mots communs aux récits des modules.
import { afficherDate } from '../../../commun/dates.js';
const ACCENTS = { deces: 'décès', bapteme: 'baptême', sepulture: 'sépulture', table_naissance: 'table des naissances', table_naissances: 'table des naissances', table_mariage: 'table des mariages', table_mariages: 'table des mariages', table_deces: 'table des décès', DECES: 'décès', BAPTEME: 'baptême', METIER: 'métier', RESIDENCE: 'résidence', NOM_NAISSANCE: 'nom de naissance', IDENTITE: 'identité', pere: 'père', mere: 'mère' };
/** Un code de la base en français : « table_deces » → « table des décès ». */
export const enMots = (code) => ACCENTS[code] ?? String(code ?? '').toLowerCase().replace(/_/g, ' ');
/** compter(1, 'acte créé') → « acte créé » ; compter(3, 'acte créé') → « 3 actes créés ». Tous les mots s'accordent, sauf avec un pluriel donné. */
export const compter = (n, un, des = un.replace(/([^\s])(?=\s|$)/g, '$1s')) => !n ? null : n === 1 ? un : `${n} ${des}`;
/** Même chose avec le nombre toujours dit : « 1 personne placée ». */
export const nombrer = (n, un, des) => n === 1 ? `1 ${un}` : compter(n, un, des);
/** Une date de la base, à lire. Illisible, elle est montrée telle quelle : un récit ne doit jamais faire échouer un geste. */
export const enDate = (d) => { try { return afficherDate(d); } catch { return String(d); } };
