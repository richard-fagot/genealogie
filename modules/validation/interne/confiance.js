// Confiance de Claude dans un acte, tant que l’utilisateur ne l'a pas validé (décision 022). Règles fixes, calcul pur.
// Les motifs ne citent jamais personne : ils entrent dans la version publiée.
import { manque } from './donnees.js';
import { sansImage } from './fiches.js';

/** Documents qui renvoient à un acte, ou le résument, sans en être un. */
const INDICES = { photographie: 'photographie', journal: 'récit, pas un acte', tombe: 'tombe', registre_page: 'relevé' };

/** Refait après la destruction des registres : recopié ou déclaré longtemps après, donc moins sûr qu'un original. Se lit dans la référence, le registre ou le texte. */
export const estReconstitue = (x) => /reconstitué/i.test(x.reference ?? '') || (x.vues?.length > 0 && x.vues.every((v) => /reconstitué/i.test(v.registre ?? ''))) || /\bactes? (?:de \S+ )?(?:reconstitu|r[ée]tabli)|commission de reconstitution/i.test(x.texte ?? '');
/**
 * Le motif le plus grave l'emporte. Les doutes de lecture restent écrits à part : ce champ contient aussi de simples remarques.
 * @param {object} x acte rendu par lireActe @param {string[]} rattachements confiance dans l'identité de chaque personne de l'arbre citée
 * @returns {{niveau:'forte'|'moyenne'|'faible', motifs:string[]}}
 */
export function confianceActe(x, rattachements = []) {
  const faible = [rattachements.includes('possible') && 'homonyme possible', manque(x)].filter(Boolean);
  // Une ligne de table garde parfois le type de l'acte qu'elle annonce : le registre tranche.
  const registre = (r) => x.vues.length > 0 && x.vues.every((v) => r.test(v.registre ?? ''));
  const moyen = [rattachements.includes('probable') && 'personne probable', estReconstitue(x) && 'acte reconstitué', /^table/.test(x.type) || registre(/^tables? /i) ? 'table' : INDICES[x.type], sansImage(x) && 'image absente'].filter(Boolean);
  return { niveau: faible.length ? 'faible' : moyen.length ? 'moyenne' : 'forte', motifs: [...faible, ...moyen] };
}
