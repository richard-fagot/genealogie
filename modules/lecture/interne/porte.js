// La porte : un acte entre avec une réponse pour chaque donnée attendue, ou n'entre pas. Elle arrête Claude, jamais l'utilisateur.
import { lireDate } from '../../../commun/dates.js';
import { jouer } from '../../../commun/regles.js';
import { parLaPorte } from '../../../commun/porte.js';
import { plat } from '../../../commun/noms.js';
import { dejaCitees } from '../../../commun/ressemblance.js';
import { geste } from '../../audit/contrat.js';
import { enregistrerActe, lireActe } from '../../memoire/contrat.js';
import { GRILLE, donneesLues, ecrire, effacer, portees, refus, reunir, verifierDonnee } from './donnees.js';
import { REGLES } from './regles.js';

const P = GRILLE.porte, SANS_GRILLE = /^(table|registre|recensement page|document)/, debut = (d) => lireDate(d)?.min ?? -Infinity;
export const etranger = (x) => !!x.langue && plat(x.langue) !== 'francais';
const MOTS = { PERE: 'père', MERE: 'mère', DECES: 'décès', BAPTEME: 'baptême', METIER: 'métier', LIEU: 'domicile', AGE: 'âge', LIEU_NAISSANCE: 'lieu de naissance', MARGE: 'mentions marginales', CONTRAT: 'contrat de mariage' }, dire = (n) => MOTS[n] ?? n.toLowerCase();
const nommer = (x, id) => { const m = x.mentions.find((y) => y.id === id); return [m?.prenoms, m?.nom].filter(Boolean).join(' ') || m?.role || `M${id}`; };

/** Ce que Claude doit répondre pour cet acte. @returns {{mention:number, natures:string[]}[]} */
export function exigees(x, { famille = false } = {}) {
  const g = Object.hasOwn(P.actes, x.type) ? P.actes[x.type] : null; if (!g) return []; const quand = x.date ? debut(x.date) : -Infinity;
  return g.blocs.filter((b) => (!b.depuis || quand >= debut(b.depuis)) && (!b.avant || quand < debut(b.avant))).flatMap((b) => x.mentions.filter((m) => new RegExp(b.de).test(plat(m.role))).flatMap((m) => Object.entries(b.donnees)
    .filter(([n, niveau], i) => (famille || niveau === 'E') && (!etranger(x) || i === 0 || ['PERE', 'MERE'].includes(n))).map(([n]) => ({ mention: m.id, natures: n.split('|') }))));
}
/** Une réponse que la liste des personnes donne déjà : un parrain cité, le conjoint d'un défunt, le sexe. */
function parRole(x, { mention, natures }) {
  const autre = (r) => x.mentions.some((m) => m.id !== mention && r.test(plat(m.role)));
  return natures.some((n) => n === 'SEXE' ? !!x.mentions.find((m) => m.id === mention).sexe : n === 'PARRAIN' ? autre(/^parr?ain/) : n === 'MARRAINE' ? autre(/^marr?aine/) : n === 'CONJOINT' && autre(/^(conjoint|epou|veu[fv]|mari\b|femme)/));
}
/** Ce qui manque à la lecture d'un acte, en français, prêt à renvoyer à Claude. donnees : toutes ses réponses connues. @returns {string[]} */
export function manques(x, donnees, o) {
  if (x.sans_transcription) return [];
  const l = jouer(REGLES.filter((r) => r.id !== 'L1'), { acte: x, attendues: [], donnees }).map((y) => y.regle === 'L3' ? `${nommer(x, y.mention)}, ${dire(y.natures[0])} : dit absent, mais le texte écrit « ${y.indice} ». Lis-le, ou donne un motif` : `${nommer(x, y.mention)}, ${dire(y.natures[0])} : passage absent du texte`);
  if (SANS_GRILLE.test(plat(x.type))) return l;
  if (!x.doutes?.trim()) for (const [c, t] of [['date', 'date'], ['lieu', 'lieu']]) if (!x[c]) l.push(`${t} de l’acte, ou la raison dans « doutes »`);
  const g = Object.hasOwn(P.actes, x.type) ? P.actes[x.type] : null; if (!g && !x.mentions.some((m) => m.nom || m.prenoms) && !x.doutes?.trim()) l.push('aucune personne nommée, sans raison dans « doutes »');
  for (const r of g?.roles ?? []) if (!x.mentions.some((m) => new RegExp(r).test(plat(m.role))) && !(x.lecture === 'partielle' && x.doutes?.trim())) l.push(`aucune personne de rôle « ${r.replace(/[\^$?]/g, '')} »`);
  const repond = (y) => donnees.some((d) => d.mention === y.mention && (y.natures.includes(d.nature) || (y.natures.includes('LIEU_NAISSANCE') && d.nature === 'NAISSANCE' && d.lieu)));
  return [...l, ...exigees(x, o).filter((y) => !repond(y) && !parRole(x, y)).map((y) => `${nommer(x, y.mention)} : ${y.natures.map(dire).join(' ou ')}`)];
}

/** Les réponses reçues, mises à plat. de et vers : rang dans « mentions », à partir de 0 ; mention : son numéro, pour un acte déjà en base. absentes : {"rang": ["NATURE"]}. */
const aplatir = (donnees = [], absentes = {}, ids) => {
  const placer = ({ de, vers, mention, ...d }) => { const perdu = [mention == null ? de : null, vers].find((n) => n != null && ids[n] === undefined) ?? (mention == null && de == null ? '?' : null); return { ...d, mention: mention ?? ids[de], ...(vers != null && { vers: ids[vers] }), ...(perdu !== null && { perdu }) }; };
  return [...donnees, ...Object.entries(absentes).flatMap(([n, l]) => l.map((nature) => ({ de: +n, nature, statut: 'absente' })))].map(placer);
};
const EXIGE_MOTIF = { incertaine: 'dis quelle autre lecture est possible', illisible: 'dis où, dans l’acte', lacune: 'dis ce qui manque à la page', sans_objet: 'dis pourquoi' };
/** Chaque réponse, vérifiée ; celles qui clochent sont dites, jamais corrigées en silence. */
function trier(x, l, auteur) {
  const bonnes = [], fautes = [];
  for (const d of l) try { if (d.perdu !== undefined) throw refus(`pas de personne de rang ${d.perdu}`); const y = verifierDonnee(x, d); if (auteur === 'Claude' && EXIGE_MOTIF[y.statut] && !y.motif) throw refus(`« motif » : ${EXIGE_MOTIF[y.statut]}`); bonnes.push(y); } catch (e) { fautes.push(`${d.mention ? nommer(x, d.mention) : 'Personne inconnue'}, ${dire(d.nature ?? '?')} : ${e.message}`); }
  return { bonnes, fautes };
}
/** Contrôle d'un acte pas encore écrit. @returns {string[]} ce qui manque ou cloche */
export function controlerEntree({ donnees, absentes, ...acte }, o = {}) {
  const x = { ...acte, mentions: (acte.mentions ?? []).map((m, i) => ({ ...m, id: i + 1 })) }, { bonnes, fautes } = trier(x, aplatir(donnees, absentes, x.mentions.map((m) => m.id)), 'Claude'), liens = bonnes.filter((d) => d.vers != null).map((d) => ({ ...d, parent: d.vers }));
  return [...fautes, ...manques(x, [...reunir(portees(x), liens), ...bonnes.filter((d) => d.vers == null).map((d, i) => ({ ...d, id: i + 1 }))], o)];
}

/** Acte complété : les personnes envoyées sans numéro qui ressemblent à une personne de l'acte que l'envoi ne cite pas. @returns {string[]} */
function citeesDeuxFois(x, mentions = []) {
  const cites = new Set(mentions.map((m) => m.id)), libres = x?.mentions.filter((y) => !cites.has(y.id)) ?? [], dire = (m) => [[m.prenoms, m.nom].filter(Boolean).join(' '), m.role].filter(Boolean).join(', ');
  return mentions.filter((m) => !m.id).flatMap((m) => { const [y] = dejaCitees(m, libres); return y ? [`${dire(m)} : déjà M${y.id} (${dire(y)})`] : []; });
}
/**
 * Seule entrée d'un acte : l'acte, ses personnes et ce qu'il dit d'elles, ensemble ou pas du tout. Avec « id », complète un acte connu.
 * @param {object} acte celui de memoire.enregistrerActe, plus donnees et absentes
 * @param {{famille?:boolean, auteur?:string, tolerer?:boolean}} o famille : l'acte concerne l'arbre, les données habituelles sont demandées aussi ; tolerer : après deux renvois, ce qui manque est rendu et non refusé
 * Refusé à Claude : une réponse qui manque (acte neuf), une personne déjà citée et renvoyée sans son numéro (acte complété).
 * @returns {{id:number, mentions:number[], manques:string[]}}
 */
export function enregistrer(a, { donnees, absentes, ...acte }, { famille = false, auteur = 'Claude', tolerer = false } = {}) {
  const souple = tolerer || auteur !== 'Claude';
  if (!acte.id && !souple) { const l = controlerEntree({ donnees, absentes, ...acte }, { famille }); if (l.length) throw Object.assign(new Error(`Lecture incomplète : ${l.join(' ; ')}. Réponds dans « donnees » ou « absentes » (./gen lecture)`), { code: 'incomplet', manques: l }); }
  if (acte.id && !souple) { const l = citeesDeuxFois(lireActe(a, acte.id), acte.mentions); if (l.length) throw Object.assign(new Error(`Personne déjà citée dans A${acte.id} : ${l.join(' ; ')}. Rien n’est écrit. Donne son « id » pour la compléter ; si c’est quelqu’un d’autre, cite aussi la première par son « id » dans le même envoi`), { code: 'deja_citee' }); }
  return geste(a, () => parLaPorte(a, () => {
    const r = enregistrerActe(a, acte), x = lireActe(a, r.id), { bonnes, fautes } = trier(x, aplatir(donnees, absentes, r.mentions.length ? r.mentions : x.mentions.map((m) => m.id)), auteur);
    if (fautes.length && !souple) throw Object.assign(new Error(fautes.join(' ; ')), { code: 'incomplet', manques: fautes });
    // Un acte qui se contredit garde ses deux lectures : seules les réponses d'avant sont remplacées.
    for (const d of new Map(bonnes.map((y) => [`${y.mention}|${y.nature}`, y])).values()) effacer(a, r.id, d); for (const d of bonnes) ecrire(a, r.id, d, auteur);
    return { ...r, manques: [...fautes, ...manques(x, donneesLues(a, x), { famille })] };
  }));
}
