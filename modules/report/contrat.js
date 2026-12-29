// Contrat public du module report. Seul fichier importable par les autres modules.
import { dossier, nomComplet, trouverId } from '../validation/contrat.js';
import { aResoudre, anomalies, ecarter, reprendre, retablir, trancher } from './interne/report.js';

import { affecter, ajouter, aReverifier, corriger, corrigerTexte, confirmer, lecturesDe, retirer, verifier } from './interne/correction.js';

export { affecter, ajouter, aReverifier, corriger, corrigerTexte, confirmer, lecturesDe, retirer, verifier, aResoudre, anomalies, ecarter, reprendre, retablir, trancher };
const NATURE = { PERE: 'père', MERE: 'mère' }, mot = (n) => NATURE[n] ?? n.toLowerCase().replace(/_/g, ' ');
const dire = (a, x) => x.regle === 'L7' ? `L7 A${x.acte} ${x.quoi} : passage corrigé, à revérifier` : `${x.regle} A${x.acte} M${x.mention} ${x.individu ? `${nomComplet(dossier(a, x.individu).individu)} (${x.individu.slice(0, 8)}), ` : ''}${mot(x.nature)} ${x.regle === 'L9' ? ` : l’acte écrit le ${x.dates[0].date}, sa page affiche` : ''} : ${x.date ?? x.valeur ?? (x.vers ? nomComplet(dossier(a, x.vers).individu) : null) ?? (x.dates?.length ? `dates lues : ${x.dates.map((d) => d.date).join(' ; ')}` : 'pas de réponse')}`;
export const commandes = {
  bilan: { aide: '[personne] données d’actes absentes des fiches, à lire en début de séance ; lecture seule', long: true, faire: (a, o, [d]) => {
    const l = anomalies(a, d ? { individu: trouverId(a, d) } : {}), n = Map.groupBy(l, (x) => x.regle); if (!l.length) return 'Report : rien ne manque.';
    const metiers = l.filter((x) => x.nature === 'METIER'), reste = l.filter((x) => x.nature !== 'METIER');
    return [[...n].sort().map(([r, x]) => `${r} : ${x.length}`).join(', '), ...reste.map((x) => dire(a, x)), metiers.length && `${metiers.length} métier(s) à reprendre, ${new Set(metiers.map((x) => x.individu)).size} personne(s)`, ...(d ? metiers.map((x) => dire(a, x)) : [])];
  } },
  'corriger-texte': { aide: '<json> {acte, texte?, traduction?, langue?, doutes?, lecture?} corrige une transcription ou une traduction, et dit les données déjà jugées à revérifier', json: true, faire: (a, { acte, ...o }) => { const n = corrigerTexte(a, acte, o); return `Corrigé. ${n ? `${n} donnée(s) à revérifier par l’utilisateur.` : 'Rien à revérifier.'}`; } },
  reprendre: { aide: '<json> {individu,acte,mention,nature,date?} porte sur la fiche ce que l’acte dit ; l’utilisateur le juge ensuite', json: true, faire: (a, o) => { reprendre(a, { ...o, individu: trouverId(a, o.individu) }); return 'Repris, à valider par l’utilisateur.'; } },
};
