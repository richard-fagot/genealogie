// Avant de créer une fiche : quelqu'un de l'arbre est-il déjà cette personne ? Calcul seul ; Claude répond, l'utilisateur valide.
import { AN, afficherDate } from '../../../commun/dates.js';
import { nomAffiche } from '../../../commun/noms.js';
import { memeNom, prenomCommun, prenomsInclus } from '../../../commun/ressemblance.js';
import { bornesVie } from '../../../commun/vie.js';
import { lireIndividus } from './donnees.js';

/** Un âge déclaré se trompe de quelques années ; deux dates de naissance exactes, non. */
const JEU = 4 * AN, exacte = (p) => p.max - p.min <= 31;
const compatibles = (p, q) => { const jeu = exacte(p) && exacte(q) ? 0 : JEU; return p.min <= q.max + jeu && q.min <= p.max + jeu; };

/**
 * @param {object} d un dossier à créer (voir `proposer`) ; distincte_de : fiches déjà regardées, dont ce n'est pas la personne
 * @returns {{id:string, texte:string}[]} texte : de quoi la reconnaître, « 1a2b3c4d Jean Nodel, 4 mai 1840, enfant de Luc Nodel »
 */
export function ressemblants(a, d) {
  const { individus, filiations, unions } = lireIndividus(a, ['valide', 'a_valider', 'en_cours']), index = new Map(individus.map((i) => [i.id, i])), non = d.distincte_de ?? [], ne = bornesVie({ faits: d.faits ?? [] }).n;
  const autour = new Map(individus.map((i) => [i.id, []])), poser = (de, sens, vers) => autour.get(de)?.push({ sens, vers });
  for (const f of filiations) { poser(f.enfant, 'parent', f.parent); poser(f.parent, 'enfant', f.enfant); } for (const u of unions) { poser(u.a, 'conjoint', u.b); poser(u.b, 'conjoint', u.a); }
  const siens = new Set([...(d.parents ?? []).map((x) => `parent/${x.id}`), ...(d.enfants ?? []).map((x) => `enfant/${x.id}`), ...(d.unions ?? []).map((x) => `conjoint/${x.conjoint}`)]);
  // L'enfant a déjà ce père ou cette mère : c'est sans doute la même personne, même sous un prénom que sa fiche ignore.
  const enPlace = new Set((d.enfants ?? []).flatMap((x) => filiations.filter((f) => f.enfant === x.id && f.role === x.role && f.nature === (x.nature ?? 'biologique')).map((f) => f.parent)));
  const nommer = (i) => nomAffiche(i), proches = (i, sens, mot) => { const l = autour.get(i.id).filter((p) => p.sens === sens && index.has(p.vers)).map((p) => nommer(index.get(p.vers))); return l.length ? `${mot} ${l.join(' et ')}` : null; };
  return individus.filter((i) => {
    if (non.some((x) => x && i.id.startsWith(x))) return false; if (enPlace.has(i.id)) return true;
    if ((d.sexe && i.sexe && d.sexe !== i.sexe) || !d.prenoms || !i.prenoms || !memeNom(d, i) || !compatibles(ne, bornesVie(i).n)) return false;
    return prenomsInclus(d.prenoms, i.prenoms) || (prenomCommun(d.prenoms, i.prenoms) && autour.get(i.id).some((p) => siens.has(`${p.sens}/${p.vers}`)));
  }).map((i) => { const n = i.faits.find((f) => ['NAISSANCE', 'BAPTEME'].includes(f.type) && f.date); return { id: i.id, texte: [`${i.id.slice(0, 8)} ${nommer(i)}`, n && afficherDate(n.date), proches(i, 'parent', 'enfant de'), proches(i, 'conjoint', 'conjoint'), proches(i, 'enfant', 'parent de')].filter(Boolean).join(', ') }; });
}
