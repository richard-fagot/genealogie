// Ce que le site montre : les avis d'un acte ou d'une personne, leur fil, et ce qui attend l'utilisateur.
import { changees, lire } from './dossier.js';
import { listerInitiatives } from './initiatives.js';

const tous = (a, sql, ...p) => a.db.prepare(sql).all(...p);
/** @param {{acte?:number, individu?:string}} quoi rien : tout l'arbre @returns {{avis:object[], initiatives:object[], attente:number, encours:number}} du plus récent au plus ancien */
export function lister(a, { acte, individu } = {}) {
  const ici = (x) => acte ? x.acte_id === acte : individu ? x.individu_id === individu || lire(x.individus, []).includes(individu) : true, l = tous(a, "SELECT * FROM avis WHERE etat<>'annule' ORDER BY id DESC"), suites = Map.groupBy(tous(a, 'SELECT * FROM avis_suites ORDER BY id'), (s) => s.avis_id), derniers = new Map(), caducs = new Map();
  for (const x of l) if (!x.sur_avis && !x.sur_initiative && !derniers.has(`${x.sorte}|${x.objet}`)) derniers.set(`${x.sorte}|${x.objet}`, x.id);
  const caduc = (x) => { if (!caducs.has(x.id)) caducs.set(x.id, x.etat === 'fait' && !!x.pieces && changees(a, lire(x.pieces, []))); return caducs.get(x.id); };
  const reponses = (cle, id) => l.filter((y) => y[cle] === id).reverse().map((y) => ({ id: y.id, etat: y.etat, erreur: y.erreur, question: lire(y.decision)?.texte, le: y.le, final: lire(y.final), final_le: y.final_le }));
  const avis = l.filter((x) => !x.sur_avis && !x.sur_initiative && ici(x)).map((x) => {
    const s = (suites.get(x.id) ?? []).filter((y) => y.nature !== 'fait'), fil = reponses('sur_avis', x.id), final = lire(x.final), verdict = fil.findLast((y) => y.final)?.final.verdict ?? final?.verdict ?? null, clos = s.some((y) => ['maintenu', 'suivi'].includes(y.nature)), remplace = derniers.get(`${x.sorte}|${x.objet}`) !== x.id, perime = caduc(x);
    return { id: x.id, sorte: x.sorte, acte: x.acte_id, individu: x.individu_id, cle: x.cle, valeur: x.valeur, titre: x.titre, etat: x.etat, erreur: x.erreur, decision: lire(x.decision), aveugle: x.final ? lire(x.aveugle) : null, aveugle_le: x.aveugle_le, final, final_le: x.final_le, verdict, consequences: lire(x.consequences, []), suites: s.map(({ nature, auteur, texte, le }) => ({ nature, auteur, texte, le })), reponses: fil, caduc: perime, remplace, clos, suspens: s.at(-1)?.nature === 'suspens', aTrancher: x.etat === 'fait' && verdict === 'doute' && !clos && !remplace && !perime && s.at(-1)?.nature !== 'suspens', le: x.le };
  });
  const initiatives = listerInitiatives(a).filter((x) => acte ? x.acte_id === acte : individu ? x.individus.includes(individu) : true).map(({ pieces: _, avis_id: __, ...x }) => ({ ...x, reponses: reponses('sur_initiative', x.id) }));
  return { avis, initiatives, attente: avis.filter((x) => x.etat === 'attente').length, encours: [...avis, ...avis.flatMap((x) => x.reponses), ...initiatives.flatMap((x) => x.reponses)].filter((x) => ['pret', 'en_cours'].includes(x.etat)).length };
}
/** Avis à trancher, par acte. @returns {Object<string, number>} */
export const compterDoutes = (a) => lister(a).avis.filter((x) => x.aTrancher && x.acte).reduce((n, x) => ({ ...n, [x.acte]: (n[x.acte] ?? 0) + 1 }), {});
