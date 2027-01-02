// « ./gen seance » : ce qui attend, tous modules et tous arbres, sans les bilans vides.
/** Modules dont le bilan se lit en début de séance, dans l'ordre où l'on s'en occupe. */
export const SEANCE = ['actions', 'relecture', 'televersement', 'indices', 'report', 'avis', 'reperage', 'entourage'];
const VIDE = /^(Aucune? .*|Rien .*|Report : rien ne manque|Entourage : tout est relevé et exploité)\.?$/;

/** @param {string[]} noms arbres de la machine @param {{arbre:string, module:string, lignes:string[]}[]} blocs @param {number} max lignes montrées par bilan @returns {string} */
export function resumer(noms, blocs, max = 5) {
  if (!noms.length) return 'Aucun arbre ici. Fil du projet : travail sur le code seulement (docs/conversations.md). Sur ta machine : ./gen demarrer';
  return noms.flatMap((n) => {
    const pleins = blocs.filter((b) => b.arbre === n && !(b.lignes.length === 1 && VIDE.test(b.lignes[0])));
    return [`== ${n} : ${pleins.length ? '' : 'rien en attente'}`.trimEnd(), ...pleins.flatMap((b) => [`[${b.module}]`, ...b.lignes.slice(0, max), ...(b.lignes.length > max ? [`… ${b.lignes.length - max} de plus : ./gen --arbre ${n} ${b.module} bilan`] : [])])];
  }).join('\n');
}
