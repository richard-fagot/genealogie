import { suivre, enMots, compter } from '../../audit/contrat.js';

suivre('donnees_ecartees', {
  rang: 6, cibles: (x) => ({ actes: [x.acte_id], individus: [x.individu_id] }), cle: (x) => [x.acte_id, x.individu_id, x.nature, x.valeur],
  champs: { nature: ['Donnée', enMots], valeur: 'Valeur', motif: 'Motif' }, titre: (x, o) => `${enMots(x.nature)} de ${o.nom('individu', x.individu_id)}`,
  dire: (l) => [compter(l.filter((x) => !x.avant).length, 'donnée d’un acte écartée de la fiche', 'données d’un acte écartées de la fiche'), compter(l.filter((x) => !x.apres).length, 'donnée écartée remise à reprendre', 'données écartées remises à reprendre')],
});
suivre('a_reverifier', {
  rang: 8, surActe: true, cibles: (x) => ({ actes: [x.acte_id] }), cle: (x) => [x.acte_id, x.cle], champs: { avant: 'Passage avant', apres: 'Passage corrigé' }, titre: (x) => `À revérifier : ${x.quoi}`,
  dire: (l) => [compter(l.filter((x) => !x.avant).length, 'donnée à revérifier', 'données à revérifier'), compter(l.filter((x) => !x.apres).length, 'donnée revérifiée', 'données revérifiées')],
});
