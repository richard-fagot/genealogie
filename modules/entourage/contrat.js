// Contrat public du module entourage. Seul fichier importable par les autres modules.
import { aExploiter, aRelier, entourage, oublis, pistes, preparer } from './interne/calcul.js';
import { omissions } from './interne/parente.js';
import { dossier, nomComplet, trouverId } from '../validation/contrat.js';

export { entourage, omissions, pistes, preparer };
const FORCE = { forte: '●', moyenne: '◐', faible: '○' };
const qui = (t) => [t.nom, t.metier, t.naissance && `né(e) vers ${t.naissance}`, t.lieu].filter(Boolean).join(', ');
const dire = (p) => `  ${FORCE[p.force]} ${qui(p)}${p.individu ? ` [fiche ${p.individu.slice(0, 8)}]` : ''}${p.acte ? ` (A${p.acte}${p.dit ? `, « ${p.dit} »` : ''})` : ''} : ${p.qui} ; ${p.chercher}`;
/** Le lien dit fait entrer le témoin dans l'arbre : frère, sœur ou enfant de quelqu'un dont un parent est connu. */
const reliable = (t) => t.de && ((t.parente.lien === 'frere' && t.de.parents) || t.parente.lien === 'enfant');
export const commandes = {
  bilan: { aide: 'à lire en début et en fin de séance : témoins ou parentés oubliés, témoins à relier, pistes fortes jamais cherchées', long: true, faire: (a) => {
    const l = oublis(a).filter((x) => x.famille || x.lecture === 'complete'), f = l.filter((x) => x.famille), r = aRelier(a).filter(reliable), p = aExploiter(a);
    if (!l.length && !r.length && !p.length) return 'Entourage : tout est relevé et exploité.';
    return [...f.map((x) => `À COMPLÉTER A${x.acte} ${x.type} ${x.date} : ${x.manque.join(' ; ')}`), l.length > f.length && `${l.length - f.length} acte(s) hors de la famille à compléter : entourage controle`, ...r.map((t) => `À RELIER A${t.acte} M${t.mention} ${qui(t)} : ${t.parente.bref} = ${t.de.nom} (${t.de.id.slice(0, 8)})`), ...p.map((x) => `À CHERCHER pour ${x.nom} (${x.id.slice(0, 8)}), ${x.manque} : ${x.pistes.map((q) => `${q.nom} (${q.qui})`).join(', ')}`)].filter(Boolean);
  } },
  pistes: { aide: '[personne] ascendants bloqués, et les proches dont les actes peuvent donner leurs parents : ● forte, ◐ moyenne, ○ faible', long: true, faire: (a, o, [d]) => {
    const id = d && trouverId(a, d), l = pistes(a).filter((x) => !id || x.id === id); if (!l.length) return 'Aucune piste par l’entourage.';
    return id || o.tout ? l.flatMap((x) => [`${x.nom} (${x.id.slice(0, 8)}), ${x.manque}`, ...x.pistes.map(dire)]) : [`${l.length} ascendant(s) bloqué(s) ont une piste. Détail : pistes <personne>, ou --tout`, ...l.map((x) => `${FORCE[x.pistes[0].force]} ${x.nom} (${x.id.slice(0, 8)}), ${x.manque} : ${x.pistes.slice(0, 3).map((p) => p.nom).join(', ')}${x.pistes.length > 3 ? `… (${x.pistes.length})` : ''}`)];
  } },
  voir: { aide: '<personne> témoins, parrains et déclarants de ses actes, et actes où elle a été témoin', long: true, faire: (a, o, [d]) => {
    const id = trouverId(a, d), r = entourage(a, id);
    return [nomComplet(dossier(a, id).individu), ...r.autour.map((t) => `  A${t.acte} ${t.type} ${t.date} : ${t.role}, ${qui(t)}${t.note ? ` [${t.note}]` : ''}${t.aussi.length ? ` ; même nom : ${t.aussi.map((y) => `A${y.acte}`).join(', ')}` : ''}`), ...r.temoinDe.map((t) => `  ${t.role} dans A${t.acte} ${t.type} ${t.date} : ${t.pour.map((p) => p.nom).join(' et ')}`)];
  } },
  controle: { aide: 'tous les actes dont les témoins ou les parentés manquent, et témoins dont l’acte dit la parenté mais sans fiche', long: true, faire: (a) => {
    const l = oublis(a), r = aRelier(a);
    return [`${l.length} acte(s) dont le texte en dit plus que la liste des personnes`, ...l.map((x) => `  A${x.acte}${x.famille ? ' (famille)' : ''} : ${x.manque.join(' ; ')}`), `${r.length} témoin(s) à parenté écrite, sans fiche`, ...r.map((t) => `  A${t.acte} M${t.mention} ${qui(t)} : ${t.parente.texte}${t.de ? ` = ${t.de.nom} (${t.de.id.slice(0, 8)})${t.de.parents ? '' : ', parents inconnus'}` : ''}`)];
  } },
};
