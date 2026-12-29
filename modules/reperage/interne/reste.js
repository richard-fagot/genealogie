// Une source perdue, un acte muet : par quel autre acte passer ? Calcul pur sur ce qui est déjà noté.
import { AN } from '../../../commun/dates.js';
import { plat } from '../../../commun/noms.js';
import { bornesVie, enVie } from '../../../commun/vie.js';
import { donneesLues } from '../../lecture/contrat.js';
import { lireActe } from '../../memoire/contrat.js';
import { dossier, recherchesDe } from '../../validation/contrat.js';
import { preparer } from './calcul.js';

const MOTS = { naissance: 'sa naissance', bapteme: 'son baptême', mariage: 'son mariage', mariage_religieux: 'son mariage religieux', deces: 'son décès', sepulture: 'sa sépulture', militaire: 'son dossier militaire', habitation: 'un recensement', notaire: 'un acte de notaire', parents: 'ses parents' };
const PARENTS = 'nomme ses parents', AGE = 'donne son âge et ses parents';
/** Pour chaque chose manquante, les autres actes qui la disent, du plus sûr au moins sûr. */
export const AUTRES = {
  naissance: [['bapteme', 'date sa naissance'], ['mariage', AGE], ['militaire', 'donne sa date de naissance'], ['deces', AGE], ['habitation', 'donne son âge et son foyer']],
  bapteme: [['mariage_religieux', PARENTS], ['mariage', AGE], ['sepulture', 'donne son âge'], ['deces', AGE], ['notaire', 'son contrat de mariage nomme ses parents']],
  mariage: [['mariage_religieux', 'dit la même union'], ['notaire', 'le contrat précède le mariage de peu'], ['deces', 'nomme son conjoint'], ['habitation', 'montre le couple et ses enfants']],
  mariage_religieux: [['notaire', 'le contrat précède le mariage de peu'], ['mariage', 'dit la même union'], ['sepulture', 'nomme son conjoint']],
  deces: [['sepulture', 'suit le décès d’un jour ou deux'], ['notaire', 'l’inventaire ou la succession le date'], ['habitation', 'son absence resserre la date']],
  sepulture: [['deces', 'date la mort'], ['notaire', 'l’inventaire ou la succession la date']],
  parents: [['mariage', PARENTS], ['bapteme', PARENTS], ['naissance', PARENTS], ['deces', PARENTS], ['notaire', 'son contrat de mariage nomme ses parents']],
};
const ACTE = { NAISSANCE: 'naissance', BAPTEME: 'bapteme', MARIAGE: 'mariage', DECES: 'deces', INHUMATION: 'sepulture', PERE: 'parents', MERE: 'parents' }, STATUT = { lacune: 'page incomplète', illisible: 'illisible', absente: 'l’acte n’en dit rien' }, ISSUE = { absent: 'cherché, pas trouvé', lacune: 'source perdue ou pas en ligne', incomplet: 'recherche pas finie' };
const GENRES = [[/^recensement/, 'habitation'], [/^(matricule|militaire)/, 'militaire'], [/^(notaire|succession|contrat|testament)/, 'notaire']], genreDe = (t) => GENRES.find(([e]) => e.test(t))?.[1] ?? t, REVOLUTION = Date.UTC(1792, 8, 20) / 864e5;
const SUJET = /^(enfant|epou[xs]|defunt)/;

/**
 * Ce qu'on n'a pas trouvé pour une personne, et les actes qui peuvent encore le dire.
 * @param {object} [pret] rendu par `preparer`
 * @returns {{quoi:string, dit:string, echecs:{acte?:number, recherche?:number, issue:string}[], tenter:{element:string, dit:string, pourquoi:string, reprendre:boolean}[]}[]} reprendre : recherche commencée, pas finie ; tenter vide : tout a été essayé
 */
export function reste(a, id, pret = preparer(a), jour = Math.floor(Date.now() / 864e5)) {
  const d = dossier(a, id), moi = pret.index.get(id); if (!moi) return [];
  const actes = d.mentions.filter((m) => m.mention).map((m) => ({ m: m.mention, x: lireActe(a, m.mention.acte_id) })), tenus = new Set(actes.filter(({ m, x }) => SUJET.test(plat(m.role)) || ['habitation', 'militaire', 'notaire'].includes(genreDe(x.type))).map(({ x }) => genreDe(x.type))), faites = recherchesDe(a, id);
  const v = bornesVie(moi), vivant = !v.decede && enVie(v, jour) !== 'non', parents = new Set(pret.filiations.filter((f) => f.enfant === id).map((f) => f.role)), echecs = new Map(), noter = (q, e) => echecs.set(q, [...echecs.get(q) ?? [], e]);
  for (const r of faites) if (r.issue !== 'trouve') for (const e of r.elements) if (AUTRES[e] && !tenus.has(e)) noter(e, { recherche: r.id, issue: ISSUE[r.issue], code: r.issue });
  for (const { m, x } of actes) for (const l of donneesLues(a, x)) { const q = l.mention === m.id && STATUT[l.statut] && ACTE[l.nature]; if (q && !(q === 'parents' ? parents.has(l.nature === 'PERE' ? 'pere' : 'mere') : moi.faits.some((f) => f.type === l.nature && f.date))) noter(q, { acte: x.id, issue: STATUT[l.statut] }); }
  const possible = (e) => !(e === 'militaire' && moi.sexe !== 'M') && !(['deces', 'sepulture'].includes(e) && vivant) && !(['naissance'].includes(e) && v.n.max < REVOLUTION) && !(['mariage', 'deces'].includes(e) && v.d.max < REVOLUTION) && !(['habitation', 'militaire'].includes(e) && v.d.max < REVOLUTION + 8 * AN);
  return [...echecs].map(([quoi, l]) => ({ quoi, dit: MOTS[quoi], echecs: l.map(({ code, ...e }) => e), tenter: [...l.some((e) => e.code === 'incomplet') ? [[quoi, 'la recherche n’est pas finie']] : [], ...AUTRES[quoi]].flatMap(([e, pourquoi]) => {
    if (tenus.has(e) || !possible(e)) return []; const r = faites.filter((y) => y.elements.includes(e)), incomplet = r.some((y) => y.issue === 'incomplet'); return r.length && !incomplet ? [] : [{ element: e, dit: MOTS[e], pourquoi, reprendre: incomplet }];
  }) }));
}
