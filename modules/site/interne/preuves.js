// Preuves d'un individu, dans l'ordre où l’utilisateur les lit : les siennes, puis celles de ses proches.
import { genre } from '../../validation/contrat.js';
export const GROUPES = { naissance: 'Naissance', mariage: 'Mariage', deces: 'Décès', bapteme: 'Baptême', mariage_religieux: 'Mariage religieux', sepulture: 'Sépulture',
  militaire: 'Militaire', habitation: 'Habitation', notaire: 'Notaire et succession', cadastre: 'Cadastre', justice: 'Justice', autre: 'Autres documents', proche: 'Actes de ses proches' };
const ORDRE = Object.keys(GROUPES);
const VITAUX = new Set(['naissance', 'mariage', 'deces', 'bapteme', 'mariage_religieux', 'sepulture']);

/**
 * @param {string[]} ids actes qui citent l'individu ou le relient
 * @returns {{id:string, groupe:string, de:string[]}[]} de : à qui est l'acte
 */
export function classer(lot, sujetsDe, individu, ids) {
  const rang = (x) => ORDRE.indexOf(x.groupe), table = (x) => /^table_/.test(lot.actes.get(x.id).type) ? 1 : 0;
  return ids.map((id) => {
    const g = genre(lot.actes.get(id).type), de = sujetsDe.get(id) ?? [];
    return { id, de, groupe: de.includes(individu) || (!de.length && !VITAUX.has(g)) ? g : 'proche' };
  }).sort((x, y) => rang(x) - rang(y) || table(x) - table(y));
}
