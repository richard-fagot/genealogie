// Contrat public du module reperage. Seul fichier importable par les autres modules.
import { lecture } from '../../commun/base.js';
import { dossier, lignee, nomComplet, trouverId } from '../validation/contrat.js';
import { ecarter, mesurer, preparer, rapprochements, retablir } from './interne/calcul.js';
import { compterOublis, ecarterOubli, oublis, retablirOubli } from './interne/balayage.js';
import { reste } from './interne/reste.js';

export { compterOublis, ecarter, ecarterOubli, oublis, preparer, rapprochements, reste, retablir, retablirOubli };
const FORCE = { forte: '●', moyenne: '◐', faible: '○' }, ou = (r) => `A${r.acte} M${r.mention} ${r.type}${r.date ? `, ${r.date}` : ''} : ${r.nom}${r.age ? `, ${r.age}` : ''}, ${r.role}`, pourquoi = (r) => r.raisons.join(' ; ') || 'même nom seulement';
const direReste = (x) => `${x.dit} (${x.echecs.map((e) => `${e.acte ? `A${e.acte}` : `recherche ${e.recherche}`} : ${e.issue}`).join(' ; ')}) → ${x.tenter.map((t) => `${t.dit}${t.reprendre ? ' (à finir)' : ''}, ${t.pourquoi}`).join(' ; ') || 'tout a été essayé'}`;
const direOubli = (x) => `A${x.acte} ${x.type} : ${x.nom} — « ${x.passage} »`;
export const commandes = {
  bilan: { aide: 'à lire en début de séance : personnes nommées dans un acte et oubliées de sa liste, personnes de l’arbre sans doute citées dans un acte déjà lu, ascendants dont une source manque', long: true, faire: (a) => {
    const c = preparer(a), l = c.trouves.filter((r) => !r.ecarte), f = l.filter((r) => r.force === 'forte'), { directs } = lignee(a), dire = (r) => `  ${ou(r)} = ${nomComplet(c.index.get(r.individu))} (${r.individu.slice(0, 8)}) : ${pourquoi(r)}`;
    const restes = lecture(a, () => [...directs.keys()].flatMap((id) => reste(a, id, c).map((x) => ({ id, ...x })))), ouverts = restes.filter((x) => x.tenter.length), prets = f.filter((r) => r.transcrit), nus = f.filter((r) => !r.transcrit);
    return [...oublis(a, {}, c).filter((x) => !x.ecarte).map((x) => `À COMPLÉTER ${direOubli(x)}`), `${prets.length} rapprochement(s) fort(s) que l’utilisateur peut trancher sur la fiche, ${l.filter((r) => r.force === 'moyenne').length} moyen(s) : voir <personne>`, ...prets.map(dire), ...(nus.length ? ['À TRANSCRIRE avant de les proposer :', ...nus.map(dire)] : []), `${ouverts.length} source(s) manquante(s) d’un ascendant avec une autre voie, ${restes.length - ouverts.length} sans : voir <personne>`];
  } },
  voir: { aide: '<personne> actes déjà lus où elle est peut-être citée, et par quel autre acte passer quand une source manque ; --tout : même nom seulement', long: true, faire: (a, o, [q]) => {
    const id = trouverId(a, q), c = preparer(a), { propositions, ecartes, memeNom } = rapprochements(a, id, c), l = o.tout ? c.trouves.filter((r) => r.individu === id && !r.ecarte) : propositions;
    return [nomComplet(dossier(a, id).individu), ...l.map((r) => `  ${FORCE[r.force]} ${ou(r)} : ${pourquoi(r)}${r.aussi.length ? ` ; ou ${r.aussi.map((y) => y.nom).join(', ')}` : ''}${r.transcrit ? '' : ' [pas transcrit en entier]'}`), ...reste(a, id, c).map((x) => `  MANQUE ${direReste(x)}`), `  ${memeNom} mention(s) du même nom seulement, ${ecartes.length} écartée(s)`];
  } },
  balayer: { aide: '[--tout] noms de l’arbre écrits dans le texte d’un acte et absents de sa liste de personnes ; --tout : actes hors de la famille compris', long: true, faire: (a, o) => { const l = oublis(a, { tout: !!o.tout }).filter((x) => !x.ecarte); return [`${l.length} nom(s) à regarder`, ...l.map((x) => `  ${direOubli(x)}`)]; } },
  mesurer: { aide: 'sur les rattachements déjà connus : combien seraient retrouvés, combien de fausses propositions fortes', long: true, faire: (a) => { const r = mesurer(a); return [`${r.connus} rattachements connus, cachés un par un : ${r.forte} retrouvés en fort, ${r.moyenne} en moyen, ${r.faible} par le nom seul, ${r.perdu} pas vus`, `${r.trompes.length} proposition(s) forte(s) pour une autre personne que la bonne`, ...r.trompes.map((x) => `  A${x.acte} ${x.nom} → ${x.propose}, au lieu de ${x.bon} : ${x.raisons.join(' ; ')}`)]; } },
};
